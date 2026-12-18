-- Shopier yeni API (PAT): her siparişe özel tek kullanımlık ürün, webhook imza anahtarı
alter table public.odemeler add column if not exists shopier_urun_id text unique;
create table if not exists public.gizli_ayarlar (anahtar text primary key, deger text not null, guncellendi timestamptz not null default now());
alter table public.gizli_ayarlar enable row level security; -- politika yok: yalnızca servis rolü okur/yazar
revoke all on public.gizli_ayarlar from anon, authenticated;
