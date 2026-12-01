-- SkyWin Demo Day requests (Raja, 1 Dec 2026): coupon codes, product sizes grouped into one
-- card, and "Request a callback" from the Field app. New tables only; safe to run twice.

create table if not exists field_coupons (
  id serial primary key,
  code text not null,
  label text not null,
  kind text not null default 'percent', -- percent | flat
  value numeric(12, 2) not null default 0,
  min_cart numeric(12, 2) not null default 0,
  max_discount numeric(12, 2),
  category_slugs text[] not null default '{}'::text[],
  starts_at timestamp,
  ends_at timestamp,
  max_uses integer,
  once_per_customer boolean not null default false,
  active boolean not null default true,
  created_by text,
  created_at timestamp not null default now(),
  updated_at timestamp not null default now()
);
create unique index if not exists field_coupons_code_idx on field_coupons (upper(code));

create table if not exists field_coupon_redemptions (
  id serial primary key,
  coupon_id integer not null references field_coupons(id) on delete cascade,
  order_id text not null,
  phone text,
  discount numeric(12, 2) not null default 0,
  created_at timestamp not null default now()
);
create unique index if not exists field_coupon_redemptions_order_idx on field_coupon_redemptions (order_id);
create index if not exists field_coupon_redemptions_coupon_idx on field_coupon_redemptions (coupon_id, phone);

create table if not exists field_variant_groups (
  id serial primary key,
  title text not null,
  option1_name text not null default 'Pack size',
  option2_name text,
  created_by text,
  created_at timestamp not null default now()
);

create table if not exists field_variant_members (
  id serial primary key,
  group_id integer not null references field_variant_groups(id) on delete cascade,
  product_id integer not null references products(id) on delete cascade,
  value1 text not null default '',
  value2 text,
  sort_order integer not null default 0
);
create unique index if not exists field_variant_members_product_idx on field_variant_members (product_id);
create index if not exists field_variant_members_group_idx on field_variant_members (group_id);

create table if not exists field_callback_requests (
  id serial primary key,
  phone text not null,
  name text,
  role text not null default 'farmer',
  customer_id integer references customers(id) on delete set null,
  message text,
  status text not null default 'new', -- new | contacted | later | not_reachable | resolved
  created_at timestamp not null default now(),
  updated_at timestamp not null default now()
);
create index if not exists field_callback_requests_status_idx on field_callback_requests (status);
create index if not exists field_callback_requests_phone_idx on field_callback_requests (phone);

create table if not exists field_callback_notes (
  id serial primary key,
  request_id integer not null references field_callback_requests(id) on delete cascade,
  author_id integer,
  author_name text,
  note text,
  status_after text,
  created_at timestamp not null default now()
);
create index if not exists field_callback_notes_request_idx on field_callback_notes (request_id);
