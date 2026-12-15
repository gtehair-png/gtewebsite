begin;
create extension if not exists pgcrypto;
create table public.newsletter_tokens(hash text primary key,subscriber_id uuid not null references newsletter_subscribers(id) on delete cascade,created_at timestamptz not null default now());
alter table public.newsletter_tokens enable row level security;revoke all on public.newsletter_tokens from anon,authenticated;grant all on public.newsletter_tokens to service_role;
create function public.queue_campaign(p_subject text,p_text text,p_campaign uuid) returns integer language plpgsql set search_path=public,extensions as $$declare s newsletter_subscribers;token text;n integer:=0;begin
 if length(p_subject) not between 1 and 150 or length(p_text) not between 1 and 10000 then raise exception 'Invalid campaign';end if;
 for s in select * from newsletter_subscribers where status='verified' for update loop
 if exists(select 1 from email_logs where dedupe_key=p_campaign||':'||s.id) then continue;end if;
 token=encode(gen_random_bytes(32),'hex');insert into newsletter_tokens(hash,subscriber_id) values(encode(digest(token,'sha256'),'hex'),s.id);
 insert into email_logs(dedupe_key,recipient,kind,subject,payload) values(p_campaign||':'||s.id,s.email,'marketing',p_subject,jsonb_build_object('text',p_text,'token',token,'subscriber_id',s.id));n=n+1;
 end loop;return n;end $$;
create function public.record_balance(p_id uuid,p_cents integer) returns void language plpgsql set search_path=public as $$declare a appointments;r appointment_reservations;begin select * into a from appointments where id=p_id for update;select * into r from appointment_reservations where id=a.reservation_id;if p_cents<0 or p_cents>r.total_cents-r.deposit_cents then raise exception 'Invalid balance payment';end if;update appointments set balance_paid_cents=p_cents where id=a.id;end $$;
create function public.customer_data(p_email text) returns jsonb language sql set search_path=public as $$select jsonb_build_object('customer',(select to_jsonb(c) from customers c where email=p_email),'orders',(select jsonb_agg(to_jsonb(o)) from orders o where customer->>'email'=p_email),'appointments',(select jsonb_agg(to_jsonb(r)) from appointment_reservations r where customer->>'email'=p_email),'subscription',(select to_jsonb(s)-'verify_hash'-'unsubscribe_hash' from newsletter_subscribers s where email=p_email));$$;
-- Retention is owner-configured. No automatic purge is enabled by the seed.
create function public.anonymise_customer(p_email text) returns void language plpgsql set search_path=public as $$declare days integer;begin
 select (value->>'retention_days')::integer into days from business_settings where key='privacy';if days is null or days<1 then raise exception 'Approve the retention period before deletion';end if;
 if exists(select 1 from orders where customer->>'email'=p_email and (created_at>now()-make_interval(days=>days) or status in ('pending','paid','dispatched'))) or exists(select 1 from appointment_reservations where customer->>'email'=p_email and (starts_at>now()-make_interval(days=>days) or status in ('held','confirmed'))) then raise exception 'Records are still required for service or approved retention';end if;
 update orders set customer='{"name":"Deleted customer"}',address=null where customer->>'email'=p_email;update appointment_reservations set customer='{"name":"Deleted customer"}' where customer->>'email'=p_email;delete from email_logs where recipient=p_email;delete from customers where email=p_email;delete from consent_records where subject in(select id::text from newsletter_subscribers where email=p_email);delete from newsletter_subscribers where email=p_email;
 end $$;
do $$declare f record;begin for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('queue_campaign','record_balance','customer_data','anonymise_customer') loop execute format('revoke all on function %s from public, anon, authenticated',f.signature);execute format('grant execute on function %s to service_role',f.signature);end loop;end $$;
commit;
