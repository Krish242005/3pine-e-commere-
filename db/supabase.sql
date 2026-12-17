-- Run after schema.sql and seed.sql in the Supabase SQL editor.
-- The API connects as the database owner over TLS. All shopper mutations use that API.
do $$ declare t text; begin foreach t in array array['categories','products','product_variants','customers','sessions','carts','cart_items','wishlists','orders','order_items','reviews','newsletter_subscribers','discounts','banners'] loop execute format('revoke all on table public.%I from public, anon, authenticated',t); end loop; end $$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values ('product-images','product-images',true,8388608,array['image/jpeg','image/png','image/webp']) on conflict(id) do nothing;
drop policy if exists "3pine admin image insert" on storage.objects;
create policy "3pine admin image insert" on storage.objects for insert to authenticated with check(bucket_id='product-images' and auth.jwt()->'app_metadata'->>'role'='admin');
