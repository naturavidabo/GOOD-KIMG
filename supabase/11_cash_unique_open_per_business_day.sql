-- Applied to GOOD KING: one open cash session per business and business date.
-- Historical open sessions and their monetary values remain unchanged.
create unique index if not exists one_open_cash_per_business_day
on public.cash_sessions (business_id, business_date)
where status = 'open' and deleted_at is null;
drop index if exists public.one_open_cash_per_business;
