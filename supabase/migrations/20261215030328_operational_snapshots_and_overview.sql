begin;
create function public.enrich_booking_email() returns trigger language plpgsql set search_path=public as $$declare policy jsonb;begin if new.kind='booking' and new.payload->>'id' is not null then select to_jsonb(v) into policy from booking_policy_acceptances a join booking_policy_versions v on v.version=a.version where a.reservation_id=(new.payload->>'id')::uuid;new.payload=new.payload||jsonb_build_object('policy',policy);end if;return new;end $$;
create trigger enrich_booking_email before insert on email_logs for each row execute function enrich_booking_email();
create function public.admin_overview() returns jsonb language sql stable set search_path=public as $$select jsonb_build_object(
 'today',(select count(*) from appointment_reservations where status='confirmed' and (starts_at at time zone 'Europe/Dublin')::date=(now() at time zone 'Europe/Dublin')::date),
 'upcoming',(select count(*) from appointment_reservations where status='confirmed' and starts_at>now()),
 'new_orders',(select count(*) from orders where status='paid'),
 'sales',(select coalesce(sum(amount_cents),0) from payments where status='paid' and order_id is not null),
 'deposits',(select coalesce(sum(amount_cents),0) from payments where status='paid' and reservation_id is not null),
 'balances',(select coalesce(sum(greatest(0,r.total_cents-r.deposit_cents-a.balance_paid_cents)),0) from appointments a join appointment_reservations r on r.id=a.reservation_id where a.status='confirmed'),
 'inventory',(select coalesce(sum(stock),0) from product_variants where active),
 'low_stock',(select count(*) from product_variants where active and stock<=coalesce((select (value->>'low_stock_threshold')::int from business_settings where key='inventory'),-1)),
 'subscribers',(select count(*) from newsletter_subscribers where status='verified')
 );$$;
revoke all on function enrich_booking_email(),admin_overview() from public,anon,authenticated;grant execute on function enrich_booking_email(),admin_overview() to service_role;
commit;
