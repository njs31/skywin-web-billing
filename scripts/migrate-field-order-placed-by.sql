-- Field app orders remember who placed them, by phone (officer, or the farmer themself),
-- so an officer's Orders page keeps every order they placed. Safe to run more than once.
alter table sales add column if not exists placed_by_phone text;
create index if not exists sales_placed_by_phone_idx on sales (placed_by_phone) where placed_by_phone is not null;

-- Older field orders: the officer is only known by name ("Field · <name>"). Fill the phone
-- when exactly one field-app user has that name.
update sales s
set placed_by_phone = right(regexp_replace(u.phone, '\D', '', 'g'), 10)
from users u
where s.placed_by_phone is null
  and s.operator_name like 'Field · %'
  and lower(trim(u.name)) = lower(trim(substr(s.operator_name, length('Field · ') + 1)))
  and length(right(regexp_replace(coalesce(u.phone, ''), '\D', '', 'g'), 10)) = 10
  and (select count(*) from users v where lower(trim(v.name)) = lower(trim(u.name))) = 1;
