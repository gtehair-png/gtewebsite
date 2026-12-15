begin;
-- Credentials and retry state are server-only. Never expose these through admin/data.
create table public.calendar_connections (
 id boolean primary key default true check(id),
 refresh_token text not null,
 connected_by uuid not null references auth.users(id),
 connected_at timestamptz not null default now()
);
create table public.calendar_sync_jobs (
 appointment_id uuid primary key references public.appointments(id) on delete cascade,
 revision bigint not null default 1,
 synced_revision bigint not null default 0,
 attempts integer not null default 0,
 next_attempt_at timestamptz not null default now(),
 lease_token uuid,
 leased_until timestamptz,
 synced_at timestamptz,
 last_error text
);
create index calendar_sync_pending on public.calendar_sync_jobs(next_attempt_at) where revision>synced_revision;
alter table public.calendar_connections enable row level security;
alter table public.calendar_sync_jobs enable row level security;
revoke all on public.calendar_connections, public.calendar_sync_jobs from public, anon, authenticated;
grant all on public.calendar_connections, public.calendar_sync_jobs to service_role;
create function public.enqueue_calendar_appointment() returns trigger language plpgsql set search_path=public as $$
declare aid uuid;
begin
 if TG_TABLE_NAME='appointments' then aid=new.id;
 else select id into aid from appointments where reservation_id=new.id; end if;
 if aid is not null then
 insert into calendar_sync_jobs(appointment_id) values(aid)
 on conflict(appointment_id) do update set revision=calendar_sync_jobs.revision+1, attempts=0,next_attempt_at=now(),last_error=null;
 end if;
 return new;
end $$;
create trigger calendar_appointment_change after insert or update of status on public.appointments for each row execute function public.enqueue_calendar_appointment();
create trigger calendar_reservation_change after update of starts_at,ends_at,status on public.appointment_reservations for each row execute function public.enqueue_calendar_appointment();
create function public.claim_calendar_jobs() returns setof public.calendar_sync_jobs language sql set search_path=public as $$
 with jobs as (select appointment_id from calendar_sync_jobs where revision>synced_revision and next_attempt_at<=now() and (leased_until is null or leased_until<now()) order by next_attempt_at for update skip locked limit 3)
 update calendar_sync_jobs j set lease_token=gen_random_uuid(),leased_until=now()+interval '5 minutes',attempts=j.attempts+1 from jobs where jobs.appointment_id=j.appointment_id returning j.*;
$$;
create function public.finish_calendar_job(p_id uuid,p_token uuid,p_revision bigint,p_error text default null) returns void language sql set search_path=public as $$
 update calendar_sync_jobs set
 synced_revision=case when p_error is null then greatest(synced_revision,p_revision) else synced_revision end,
 synced_at=case when p_error is null then now() else synced_at end,
 last_error=p_error,lease_token=null,leased_until=null,
 next_attempt_at=case when revision>p_revision then now() when p_error is null then now() else now()+make_interval(secs=>least(3600,30*power(2,least(attempts,7))::int)) end
 where appointment_id=p_id and lease_token=p_token;
$$;
create function public.requeue_calendar_jobs() returns void language sql set search_path=public as $$
 insert into calendar_sync_jobs(appointment_id) select id from appointments
 on conflict(appointment_id) do update set revision=calendar_sync_jobs.revision+1,attempts=0,next_attempt_at=now(),last_error=null;
$$;
insert into public.calendar_sync_jobs(appointment_id) select id from public.appointments;
do $$ declare f record; begin
 for f in select p.oid::regprocedure as signature from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('enqueue_calendar_appointment','claim_calendar_jobs','finish_calendar_job','requeue_calendar_jobs') loop
 execute format('revoke all on function %s from public,anon,authenticated',f.signature);
 execute format('grant execute on function %s to service_role',f.signature);
 end loop;
end $$;
-- Terminal bookings cannot be silently resurrected after their Google event was removed.
create function public.guard_terminal_booking() returns trigger language plpgsql set search_path=public as $$
declare status_now text;
begin
 if TG_TABLE_NAME='appointments' then
  if old.status in ('cancelled','completed') and new.status<>old.status then raise exception 'This appointment is closed. Create a new booking.';end if;
 else
  select status into status_now from appointments where reservation_id=old.id;
  if status_now in ('cancelled','completed') and (new.starts_at<>old.starts_at or new.ends_at<>old.ends_at or (new.status<>old.status and new.status<>status_now)) then raise exception 'This appointment is closed. Create a new booking.';end if;
 end if;
 return new;
end $$;
create trigger guard_terminal_appointment before update of status on public.appointments for each row execute function public.guard_terminal_booking();
create trigger guard_terminal_reservation before update of status,starts_at,ends_at on public.appointment_reservations for each row execute function public.guard_terminal_booking();
revoke all on function public.guard_terminal_booking() from public,anon,authenticated;
grant execute on function public.guard_terminal_booking() to service_role;
commit;
