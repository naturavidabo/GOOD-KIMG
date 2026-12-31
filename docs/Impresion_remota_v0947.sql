-- Good King: remote-only additive endpoints, non-destructive; original 0.9.46 RPCs retained.
-- Previously registered receiver can be offline. Fresh means never claimed, not recent.
CREATE OR REPLACE FUNCTION public.gk_print_status_v0947(p_business uuid, p_sale uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or not public.is_business_member(p_business) then raise exception 'Negocio no autorizado' using errcode='42501'; end if;
 select jsonb_build_object('online',r.enabled and r.last_seen_at>clock_timestamp()-interval '30 seconds','enabled',r.enabled,'device_id',r.device_id,'name',d.device_name,'pending_count',(select count(*) from public.gk_print_jobs q where q.business_id=p_business and q.target_device_id=r.device_id and q.status in ('queued','printing'))) into result from public.gk_print_receivers r join public.devices d on d.id=r.device_id where r.business_id=p_business;
 return jsonb_build_object('receiver',coalesce(result,'{"online":false,"enabled":false}'::jsonb),'jobs',coalesce((select jsonb_agg(jsonb_build_object('id',j.id,'copy',j.copy,'status',j.status) order by j.position) from public.gk_print_jobs j where j.business_id=p_business and j.sale_id=p_sale),'[]'::jsonb));
end $function$
;
CREATE OR REPLACE FUNCTION public.gk_print_enqueue_v0947(p_business uuid, p_sale uuid, p_device uuid, p_name text DEFAULT ''::text, p_received numeric DEFAULT NULL::numeric, p_change numeric DEFAULT NULL::numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.gk_print_receivers%rowtype;s public.sales%rowtype; items jsonb; snapshot jsonb; total numeric; enqueued_at timestamptz;
begin
 if not public.gk_print_device_allowed_v0937(p_business,p_device) then raise exception 'Dispositivo emisor no autorizado' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('gk-print:'||p_business::text,0));
 -- Idempotent even when the first HTTP response was lost or the receiver is now offline.
 if exists(select 1 from public.gk_print_jobs j where j.business_id=p_business and j.sale_id=p_sale) then return public.gk_print_status_v0947(p_business,p_sale); end if;
 select * into s from public.sales where id=p_sale and business_id=p_business and status='confirmed' and deleted_at is null for share;
 if not found then raise exception 'El pedido no está confirmado en la nube';end if;
 select * into r from public.gk_print_receivers where business_id=p_business and exists(select 1 from public.devices d where d.id=gk_print_receivers.device_id and d.business_id=p_business and d.active);
 if not found then raise exception 'No hay receptor registrado. Activa GK Receptor en el SUNMI una vez.';end if;
 if r.device_id=p_device then raise exception 'Este dispositivo es el receptor. Imprime directamente.';end if;
 select jsonb_agg(jsonb_build_object('id',i.id,'name',i.product_name,'qty',i.quantity,'price',i.unit_price) order by i.created_at,i.id),sum(i.line_total) into items,total from public.sale_items i where i.sale_id=s.id and i.business_id=p_business and i.deleted_at is null;
 if items is null or total<>s.total then raise exception 'El pedido no tiene todas sus líneas confirmadas';end if;
 if s.payment_method<>'cash' or p_received is null or p_change is null or p_received::text in ('NaN','Infinity','-Infinity') or p_change::text in ('NaN','Infinity','-Infinity') or p_received<s.total or p_change<>p_received-s.total then p_received:=null;p_change:=null;end if;
 snapshot:=jsonb_build_object('id',s.id,'orderNumber',s.order_number,'createdAt',s.created_at,'orderType',case s.order_type when 'takeaway' then 'Para llevar' else 'Para la mesa' end,'payment',case s.payment_method when 'qr' then 'QR' when 'credit' then 'Fiado' else 'Efectivo' end,'total',s.total,'note',s.notes,'status',s.status,'items',items,'receivedAmount',p_received,'changeAmount',p_change,'customerName','');
 enqueued_at:=clock_timestamp();
 insert into public.gk_print_jobs(business_id,sale_id,target_device_id,sender_device_id,sender_user_id,copy,position,snapshot,created_at) values
 (p_business,p_sale,r.device_id,p_device,auth.uid(),'client',1,snapshot,enqueued_at),(p_business,p_sale,r.device_id,p_device,auth.uid(),'kitchen',2,snapshot,enqueued_at) on conflict(sale_id,copy) do nothing;
 return public.gk_print_status_v0947(p_business,p_sale);
end $function$
;
CREATE OR REPLACE FUNCTION public.gk_print_poll_v0947(p_business uuid, p_device uuid, p_instance uuid, p_claim boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare j public.gk_print_jobs%rowtype; fresh boolean:=false;
begin
 if not public.gk_print_device_allowed_v0937(p_business,p_device) then raise exception 'Receptor no autorizado' using errcode='42501';end if;
 update public.gk_print_receivers set last_seen_at=clock_timestamp() where business_id=p_business and device_id=p_device and instance_id=p_instance and enabled;
 if not found then return jsonb_build_object('enabled',false,'job',null);end if;
 if not p_claim then return jsonb_build_object('enabled',true,'job',null);end if;
 -- Old/annulled queued copies are not printed. A dispatched copy requires operator review.
 update public.gk_print_jobs j2 set status='cancelled' where j2.business_id=p_business and j2.target_device_id=p_device and j2.status='queued' and exists(select 1 from public.sales s where s.id=j2.sale_id and (s.status<>'confirmed' or s.deleted_at is not null));
 select j1.* into j from public.gk_print_jobs j1 where j1.business_id=p_business and j1.target_device_id=p_device and j1.status in('queued','printing')
 order by case when j1.status='printing' then 0 when j1.copy='kitchen' and exists(select 1 from public.gk_print_jobs c where c.sale_id=j1.sale_id and c.copy='client' and c.status='confirmed') then 1 else 2 end,j1.created_at,j1.sale_id,j1.position limit 1 for update;
 if not found then return jsonb_build_object('enabled',true,'job',null);end if;
 if j.status='queued' then
   if j.copy='kitchen' and not exists(select 1 from public.gk_print_jobs c where c.sale_id=j.sale_id and c.copy='client' and c.status='confirmed') then return jsonb_build_object('enabled',true,'job',null);end if;
   update public.gk_print_jobs set status='printing',claimed_instance_id=p_instance,claimed_at=clock_timestamp() where id=j.id returning * into j;fresh:=true;
 else
   -- A recovered dispatch is uncertain: no automatic retry across reloads or timeouts.
   if j.claimed_instance_id is distinct from p_instance then update public.gk_print_jobs set claimed_instance_id=p_instance where id=j.id returning * into j;end if;
 end if;
 return jsonb_build_object('enabled',true,'fresh',fresh,'job',to_jsonb(j));
end $function$
;
revoke execute on function public.gk_print_status_v0947(uuid,uuid),public.gk_print_enqueue_v0947(uuid,uuid,uuid,text,numeric,numeric),public.gk_print_poll_v0947(uuid,uuid,uuid,boolean) from public,anon;
grant execute on function public.gk_print_status_v0947(uuid,uuid),public.gk_print_enqueue_v0947(uuid,uuid,uuid,text,numeric,numeric),public.gk_print_poll_v0947(uuid,uuid,uuid,boolean) to authenticated;
-- Protect immutable identities/payload under existing RLS; legacy clients are compatible.
create or replace function public.gk_print_job_immutable_v0947() returns trigger language plpgsql set search_path='' as $guard$
begin
 if new.id is distinct from old.id or new.business_id is distinct from old.business_id or new.sale_id is distinct from old.sale_id or new.target_device_id is distinct from old.target_device_id or new.sender_device_id is distinct from old.sender_device_id or new.sender_user_id is distinct from old.sender_user_id or new.copy is distinct from old.copy or new.position is distinct from old.position or new.snapshot is distinct from old.snapshot or new.created_at is distinct from old.created_at then raise exception 'Identidad y contenido del ticket inmutables' using errcode='22023'; end if;
 return new;
end $guard$;
drop trigger if exists gk_print_job_immutable_v0947 on public.gk_print_jobs;
create trigger gk_print_job_immutable_v0947 before update on public.gk_print_jobs for each row execute function public.gk_print_job_immutable_v0947();
