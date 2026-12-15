-- Transactional tests run only against a disposable local database.
begin;
insert into business_hours(weekday,opens,closes) select x,'09:00','18:00' from generate_series(0,6) x;
update business_settings set value=jsonb_set(value,'{approved}','true') where key='policies';
update business_settings set value='{"collection_enabled":true,"delivery_enabled":true,"delivery_cents":500}' where key='fulfilment';
update services set duration_minutes=60 where id='with-braids-medium-braids';
do $$begin
 begin update business_settings set value=jsonb_set(value,'{content}','[["Changed without a new version","Not allowed"]]') where key='policies';raise exception 'Policy wording was overwritten';exception when others then if sqlerrm='Policy wording was overwritten' then raise;end if;end;
 end $$;
create temporary table test_state(k text,v text);
insert into test_state select 'start',starts_at::text from available_slots('with-braids-medium-braids',(now() at time zone 'Europe/Dublin')::date+14) limit 1;
do $$declare r jsonb;r2 jsonb;begin
 r=reserve_appointment(gen_random_uuid(),'with-braids-medium-braids',(select v::timestamptz from test_state where k='start'),true,'{"name":"Test Customer","email":"test@example.invalid","phone":"0123456789"}');
 if (r->>'total_cents')::int<>7500 then raise exception 'Length surcharge is wrong';end if;
 insert into test_state values('reservation',r->>'id');
 update appointment_reservations set expires_at=now()-interval '1 minute' where id=(r->>'id')::uuid;
 if not exists(select 1 from booking_policy_acceptances where reservation_id=(r->>'id')::uuid and version='1') then raise exception 'Policy acceptance missing';end if;
 begin r2=reserve_appointment(gen_random_uuid(),'with-braids-medium-braids',(select v::timestamptz from test_state where k='start'),false,'{}');raise exception 'Double booking allowed';exception when others then if sqlerrm='Double booking allowed' then raise;end if;end;
 begin perform reserve_appointment(gen_random_uuid(),'without-additional-cornrows',now()+interval '20 days',false,'{}');raise exception 'Unpriced service bookable';exception when others then if sqlerrm='Unpriced service bookable' then raise;end if;end;
end $$;
update appointment_reservations set stripe_session='cs_test_booking' where id=(select v::uuid from test_state where k='reservation');
select settle_checkout('evt_booking','checkout.session.completed','cs_test_booking','pi_booking','booking',(select v::uuid from test_state where k='reservation'),500);
select settle_checkout('evt_booking','checkout.session.completed','cs_test_booking','pi_booking','booking',(select v::uuid from test_state where k='reservation'),500);
select settle_checkout('evt_booking_other','checkout.session.completed','cs_test_booking','pi_booking','booking',(select v::uuid from test_state where k='reservation'),500);
do $$begin if (select count(*) from appointments)<>1 or (select count(*) from payments)<>1 or (select count(*) from email_logs)<>3 then raise exception 'Webhook deduplication failed';end if;end $$;
insert into product_variants(id,product_id,stock,active) values('11111111-1111-4111-8111-111111111111','premium-x-pression',2,true);
insert into test_state select 'order',reserve_order(gen_random_uuid(),'[{"variant_id":"11111111-1111-4111-8111-111111111111","quantity":2}]','{"name":"Test Customer","email":"test@example.invalid"}','collection',null)->>'id';
do $$declare n integer;begin select stock into n from product_variants where id='11111111-1111-4111-8111-111111111111';if n<>0 then raise exception 'Inventory not held';end if;begin perform reserve_order(gen_random_uuid(),'[{"variant_id":"11111111-1111-4111-8111-111111111111","quantity":1}]','{}','collection',null);raise exception 'Overselling allowed';exception when others then if sqlerrm='Overselling allowed' then raise;end if;end;end $$;
update orders set stripe_session='cs_test_order' where id=(select v::uuid from test_state where k='order');
do $$begin begin perform settle_checkout('evt_wrong','checkout.session.completed','cs_test_order','pi_wrong','order',(select v::uuid from test_state where k='order'),1);raise exception 'Wrong price accepted';exception when others then if sqlerrm='Wrong price accepted' then raise;end if;end;end $$;
select expire_checkout('order',(select v::uuid from test_state where k='order'));
select expire_checkout('order',(select v::uuid from test_state where k='order'));
do $$begin if (select stock from product_variants where id='11111111-1111-4111-8111-111111111111')<>2 then raise exception 'Repeated expiry changed inventory twice';end if;end $$;
set local role anon;
do $$begin begin perform * from customers;raise exception 'Anonymous customer access allowed';exception when insufficient_privilege then null;end;begin perform reserve_order(gen_random_uuid(),'[]','{}','collection',null);raise exception 'Anonymous RPC allowed';exception when insufficient_privilege then null;end;end $$;
reset role;
rollback;
select 'PASS: booking overlap, unpriced services, length pricing, inventory holds, overselling, mismatched payments, duplicate webhooks, repeated expiry and RLS isolation' as tests;
