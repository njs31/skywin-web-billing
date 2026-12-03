-- Raja 3 Dec 2026: Crop Calendar managed on the Field dashboard (crops, stages with their pests
-- and diseases, and each crop's Spray guide). Additive only (two new tables); safe to run twice.
-- Fill it with today's app content once with 2026-12-04-field-crop-calendar-seed.sql.

create table if not exists field_crops (
  id serial primary key,
  slug text not null unique,
  name_en text not null,
  name_ta text not null default '',
  image_url text,
  spray_guide jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  active boolean not null default true,
  updated_at timestamp not null default now(),
  spray_updated_at timestamp not null default now(),
  updated_by text
);

create table if not exists field_crop_stages (
  id serial primary key,
  crop_id integer not null references field_crops(id) on delete cascade,
  key text not null,
  name_en text not null,
  name_ta text not null default '',
  window_en text not null default '',
  window_ta text not null default '',
  body_en jsonb not null default '[]'::jsonb,
  body_ta jsonb not null default '[]'::jsonb,
  image_url text,
  pests_title_en text not null default '',
  pests_title_ta text not null default '',
  pests jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  active boolean not null default true,
  updated_at timestamp not null default now(),
  updated_by text
);

create unique index if not exists field_crop_stages_crop_key_unique on field_crop_stages (crop_id, key);
