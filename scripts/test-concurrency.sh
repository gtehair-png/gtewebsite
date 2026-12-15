#!/bin/bash
set -euo pipefail
: "${GTE_TEST_DATABASE_URL:?An isolated local database is required}"
if [[ "$GTE_TEST_DATABASE_URL" != *127.0.0.1* && "$GTE_TEST_DATABASE_URL" != *localhost* ]];then exit 1;fi
GTE_TEST_LOGDIR="$(mktemp -d)"
psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -f tests/concurrency-fixture.sql > /dev/null
GTE_TEST_START=$(psql "$GTE_TEST_DATABASE_URL" -Atc "select starts_at from available_slots('with-braids-medium-braids',(now() at time zone 'Europe/Dublin')::date+15) limit 1")
for attempt in 1 2;do
 (psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "select reserve_appointment(gen_random_uuid(),'with-braids-medium-braids','$GTE_TEST_START',false,'{\"name\":\"Race Test\",\"email\":\"race@example.invalid\"}');" > "$GTE_TEST_LOGDIR/booking-$attempt.log" 2>&1 || true) &
done
wait
for attempt in 1 2;do
 (psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 -c "select reserve_order(gen_random_uuid(),'[{\"variant_id\":\"22222222-2222-4222-8222-222222222222\",\"quantity\":1}]','{\"name\":\"Race Test\",\"email\":\"race@example.invalid\"}','collection',null);" > "$GTE_TEST_LOGDIR/stock-$attempt.log" 2>&1 || true) &
done
wait
psql "$GTE_TEST_DATABASE_URL" -v ON_ERROR_STOP=1 <<'SQL'
do $$begin
if (select count(*) from appointment_reservations where customer->>'email'='race@example.invalid')<>1 then raise exception 'Concurrent booking collision failed';end if;
if (select count(*) from orders where customer->>'email'='race@example.invalid')<>1 then raise exception 'Concurrent inventory collision failed';end if;
if (select stock from product_variants where id='22222222-2222-4222-8222-222222222222')<>0 then raise exception 'Concurrent inventory stock incorrect';end if;
end $$;
select 'PASS: two concurrent bookings and two concurrent inventory checkouts produced exactly one winner each';
SQL
