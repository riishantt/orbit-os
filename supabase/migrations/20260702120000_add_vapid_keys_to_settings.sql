alter table settings
  add column if not exists vapid_public_key text,
  add column if not exists vapid_private_key text;
