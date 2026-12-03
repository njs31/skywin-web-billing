-- SkyWin requests (3 Dec 2026): a Field app price kept apart from billing's, hiding whole
-- categories/subcategories from the app, and "Notify me" back-in-stock alerts. Safe to run twice.

-- App price, ex-GST like products.sale_rate. Copied once from billing; after that the two never
-- follow each other (the Field dashboard edits this, billing edits products.sale_rate).
alter table field_listed_products add column if not exists field_price numeric(12, 2);

update field_listed_products l
set field_price = coalesce(
  nullif(p.sale_rate, 0),
  (select max(b.sale_rate) from product_batches b where b.product_id = p.id and b.sale_rate > 0),
  0
)
from products p
where p.id = l.product_id
  and l.field_price is null;

alter table field_categories add column if not exists hidden boolean not null default false;
alter table field_subcategories add column if not exists hidden boolean not null default false;

create table if not exists field_stock_alerts (
  id serial primary key,
  product_id integer not null
    constraint field_stock_alerts_product_id_products_id_fk references products(id) on delete cascade,
  phone text not null,
  language text,
  created_at timestamp not null default now(),
  notified_at timestamp
);
create unique index if not exists field_stock_alerts_waiting_idx
  on field_stock_alerts (product_id, phone) where notified_at is null;
create index if not exists field_stock_alerts_pending_idx
  on field_stock_alerts (product_id) where notified_at is null;
