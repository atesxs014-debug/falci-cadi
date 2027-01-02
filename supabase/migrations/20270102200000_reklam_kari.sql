-- Reklamla ve bedava verilen fallar zarar ettirmesin: kaliteli (pahalı) model yalnızca gerçek parayla karşılanan fallarda
-- kullanılır; her yapay zekâ çağrısının gerçek gideri kaydedilir ve panelde reklam geliriyle karşılaştırılır.

create table if not exists public.yapay_zeka_giderleri (
  id bigserial primary key,
  user_id uuid references public.profiller(id) on delete set null,
  kaynak text not null check (kaynak in ('reklam', 'hak', 'sirdas', 'sohbet')),
  kaliteli boolean not null default false,
  model text not null,
  girdi_token int not null default 0,
  cikti_token int not null default 0,
  usd numeric(12,6) not null default 0,
  olusturuldu timestamptz not null default now()
);
create index if not exists yapay_zeka_giderleri_zaman on public.yapay_zeka_giderleri (olusturuldu);
create index if not exists yapay_zeka_giderleri_kullanici on public.yapay_zeka_giderleri (user_id) where kaliteli;
alter table public.yapay_zeka_giderleri enable row level security; -- politika yok: yalnızca servis rolü ve panel fonksiyonu okur
revoke all on public.yapay_zeka_giderleri from anon, authenticated;

-- Kullanıcının kartla ödediği para bir kaliteli falı daha karşılıyor mu? Kaliteli fal yaklaşık 2-4 sent tutar;
-- güvenli pay bırakmak için fal başına 5 ₺ ödeme aranır (100 ₺ yükleyen 20 kaliteli fal alabilir).
-- Reklam, davet, görev, seri ya da hediye ile gelen haklar para getirmediği için ucuz modele gider.
create or replace function public.fal_kaliteli_mi(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select sum(tutar) from odemeler where user_id = uid and durum = 'odendi'
                     and (altin > 0 or fal > 0 or mesaj > 0 or gun > 0)), 0)
         >= 5 * (1 + (select count(*) from yapay_zeka_giderleri where user_id = uid and kaliteli))
$$;
revoke all on function public.fal_kaliteli_mi(uuid) from public, anon, authenticated;
grant execute on function public.fal_kaliteli_mi(uuid) to service_role;

update public.ayarlar set deger = '{"reklam_bin_gelir_usd": 2.5}'::jsonb || deger where anahtar = 'panel';

create or replace function public.yonetim_reklam_kar(gun int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare bas date; bin_gelir numeric; sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  gun := greatest(1, least(coalesce(gun, 30), 365));
  bas := (now() at time zone 'Europe/Istanbul')::date - (gun - 1);
  bin_gelir := coalesce((select (deger->>'reklam_bin_gelir_usd')::numeric from ayarlar where anahtar = 'panel'), 2.5);
  with g as (select * from yapay_zeka_giderleri where (olusturuldu at time zone 'Europe/Istanbul')::date >= bas)
  select json_build_object(
    'bin_gelir', bin_gelir,
    'gelir', round(bin_gelir * (select count(*) from reklam_izlemeleri where (olusturuldu at time zone 'Europe/Istanbul')::date >= bas) / 1000, 4),
    'bedava_gider', coalesce((select sum(usd) from g where not kaliteli), 0),
    'sohbet_gider', coalesce((select sum(usd) from g where kaynak = 'sohbet'), 0),
    'parali_gider', coalesce((select sum(usd) from g where kaliteli), 0),
    'reklam_fali', (select count(*) from g where kaynak = 'reklam'),
    'reklam_fali_ort', (select avg(usd) from g where kaynak = 'reklam'),
    'test_reklam', coalesce((select deger->>'test_reklam' from ayarlar where anahtar = 'reklam'), '0') = '1',
    'baslangic', (select min(olusturuldu) from yapay_zeka_giderleri)
  ) into sonuc;
  return sonuc;
end $$;
revoke all on function public.yonetim_reklam_kar(int) from public, anon;
grant execute on function public.yonetim_reklam_kar(int) to authenticated;
