begin;
create or replace function public.snapshot_policies() returns trigger language plpgsql set search_path=public as $$declare prior jsonb;content jsonb;begin
 if new.key='policies' then
 content=coalesce(new.value->'content','[]'::jsonb);
 if jsonb_typeof(content)<>'array' then raise exception 'Booking policy content must be a list';end if;
 if coalesce((new.value->>'approved')::boolean,false) and jsonb_array_length(content)=0 then raise exception 'Add booking policy wording before approval';end if;
 select v.content into prior from booking_policy_versions v where version=new.value->>'version';
 if prior is not null and prior<>'[]'::jsonb and prior<>content then raise exception 'Create a new policy version when changing its wording';end if;
 insert into booking_policy_versions(version,content,approved) values(new.value->>'version',content,coalesce((new.value->>'approved')::boolean,false)) on conflict(version) do update set content=excluded.content,approved=excluded.approved;
 end if;return new;end $$;
revoke all on function public.snapshot_policies() from public,anon,authenticated;grant execute on function public.snapshot_policies() to service_role;
commit;
