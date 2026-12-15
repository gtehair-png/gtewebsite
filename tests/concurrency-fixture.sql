update business_settings set value=jsonb_set(value,'{approved}','true') where key='policies';
update business_settings set value='{"collection_enabled":true,"delivery_enabled":false}' where key='fulfilment';
insert into business_hours(weekday,opens,closes) select x,'09:00','18:00' from generate_series(0,6) x;
update services set duration_minutes=60 where id='with-braids-medium-braids';
insert into product_variants(id,product_id,stock,active) values('22222222-2222-4222-8222-222222222222','premium-x-pression',1,true);
