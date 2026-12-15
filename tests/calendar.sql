begin;
do $$ declare rid uuid;aid uuid;j calendar_sync_jobs;rev bigint;
begin
 insert into appointment_reservations(request_key,service_id,starts_at,ends_at,occupied_until,total_cents,deposit_cents,customer,options,status)
 values(gen_random_uuid(),'without-braids-large-braids',now()+interval '20 days',now()+interval '20 days 1 hour',now()+interval '20 days 1 hour',3000,500,'{"name":"Test","email":"test@example.invalid","phone":"1234567"}','{}','confirmed') returning id into rid;
 insert into appointments(reservation_id) values(rid) returning id into aid;
 if not exists(select 1 from calendar_sync_jobs where appointment_id=aid) then raise exception 'Missing transactional Calendar job';end if;
 select * into j from claim_calendar_jobs() where appointment_id=aid;
 if j.lease_token is null then raise exception 'Job not leased';end if;
 if exists(select 1 from claim_calendar_jobs() where appointment_id=aid) then raise exception 'Active lease claimed twice';end if;
 update appointment_reservations set starts_at=starts_at+interval '1 day',ends_at=ends_at+interval '1 day',occupied_until=occupied_until+interval '1 day' where id=rid;
 perform finish_calendar_job(aid,j.lease_token,j.revision,null);
 if not exists(select 1 from calendar_sync_jobs where appointment_id=aid and revision>synced_revision) then raise exception 'Stale worker swallowed a newer change';end if;
 select * into j from claim_calendar_jobs() where appointment_id=aid;
 perform finish_calendar_job(aid,j.lease_token,j.revision,'Transient failure');
 if not exists(select 1 from calendar_sync_jobs where appointment_id=aid and next_attempt_at>now() and revision>synced_revision) then raise exception 'Failed sync was not scheduled for retry';end if;
 update appointments set status='cancelled' where id=aid;
 select * into j from claim_calendar_jobs() where appointment_id=aid;
 perform finish_calendar_job(aid,j.lease_token,j.revision,null);
 if not exists(select 1 from calendar_sync_jobs where appointment_id=aid and revision=synced_revision) then raise exception 'Cancellation not marked synced';end if;
 begin
  update appointments set status='completed' where id=aid;
  raise exception 'Cancelled appointment was resurrected';
 exception when raise_exception then
  if sqlerrm='Cancelled appointment was resurrected' then raise;end if;
 end;
 if has_table_privilege('anon','calendar_connections','SELECT') or has_table_privilege('authenticated','calendar_sync_jobs','SELECT') or has_function_privilege('anon','claim_calendar_jobs()','EXECUTE') then raise exception 'Calendar credentials/jobs are exposed';end if;
end $$;
rollback;
-- This file runs separately after the existing workflow suite and rolls back fixtures.
