create or replace function public.gk_open_cash_v0936(p_business_id uuid,p_request_id uuid,p_amount numeric,p_expected_date date)
returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_tz text;
  v_now timestamptz;
  v_date date;
  v_cash public.cash_sessions%rowtype;
begin
  if v_user is null or not public.is_business_member(p_business_id) then
    raise exception 'Usuario no autorizado para este negocio' using errcode='42501';
  end if;
  if p_request_id is null or p_amount is null or p_amount::text in ('NaN','Infinity','-Infinity') or p_amount < 0 or p_amount <> round(p_amount,2) then
    raise exception 'Ingresa un fondo inicial válido' using errcode='22023';
  end if;
  select b.timezone into v_tz from public.businesses b where b.id=p_business_id and b.active;
  if not found then raise exception 'Negocio no disponible' using errcode='42501'; end if;
  v_now := clock_timestamp(); v_date := (v_now at time zone coalesce(v_tz,'America/La_Paz'))::date;
  if p_expected_date is distinct from v_date then
    raise exception 'Cambió la fecha de la jornada. Abre nuevamente el formulario de caja.' using errcode='22023';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_business_id::text||':'||v_date::text,0));
  select c.* into v_cash from public.cash_sessions c where c.business_id=p_business_id and c.business_date=v_date and c.status='open' and c.closed_at is null and c.deleted_at is null;
  if found then return jsonb_build_object('cash',to_jsonb(v_cash),'created',false); end if;
  if exists(select 1 from public.cash_sessions c where c.business_id=p_business_id and c.business_date=v_date and c.deleted_at is null and c.status='closed') then
    raise exception 'La caja de esta jornada ya fue cerrada' using errcode='22023';
  end if;
  insert into public.cash_sessions(id,business_id,business_date,opening_amount,status,opened_by,opened_at,payload)
  values(p_request_id,p_business_id,v_date,p_amount,'open',v_user,v_now,jsonb_build_object('app_version','0.9.36','source','confirmed_rpc'))
  on conflict (business_id,business_date) where status='open' and deleted_at is null do nothing returning * into v_cash;
  if not found then
    select c.* into v_cash from public.cash_sessions c where c.business_id=p_business_id and c.business_date=v_date and c.status='open' and c.closed_at is null and c.deleted_at is null;
    if not found then raise exception 'La caja cambió durante la apertura. Vuelve a comprobar.' using errcode='40001'; end if;
    return jsonb_build_object('cash',to_jsonb(v_cash),'created',false);
  end if;
  insert into public.audit_logs(id,business_id,user_id,action,entity,entity_id,details,created_at)
  values(pg_catalog.gen_random_uuid(),p_business_id,v_user,'cash_opened','cashSessions',v_cash.id::text,jsonb_build_object('openingAmount',p_amount,'confirmed',true,'appVersion','0.9.36'),v_now);
  return jsonb_build_object('cash',to_jsonb(v_cash),'created',true);
end; $$;
revoke all on function public.gk_open_cash_v0936(uuid,uuid,numeric,date) from public,anon;
grant execute on function public.gk_open_cash_v0936(uuid,uuid,numeric,date) to authenticated;
notify pgrst,'reload schema';
