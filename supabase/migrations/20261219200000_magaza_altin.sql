-- Uygulama içi mağaza: kullanıcı kartla Altın yükler (Shopier), fal / mesaj / Sırdaş'ı Altınla alır.
-- 1 Altın ≈ 1 ₺. "urunler" ayarında altin_* paketleri kartla satılan yüklemelerdir; diğer paketlerin
-- (fal_*, mesaj_*, sirdas_*) "fiyat" alanı artık Altın cinsinden harcama bedelidir.

alter table public.profiller add column if not exists altin int not null default 0 check (altin >= 0);
alter table public.odemeler add column if not exists altin int not null default 0;

-- Bakiye hareketleri: yükleme, harcama, yönetici düzeltmesi. Kullanıcı kendi hareketlerini görür.
create table if not exists public.altin_hareketleri (
  id bigserial primary key,
  user_id uuid not null references public.profiller(id) on delete cascade,
  miktar int not null,
  bakiye int not null,
  tur text not null check (tur in ('yukleme', 'harcama', 'yonetici', 'iade')),
  urun text,
  aciklama text,
  olusturuldu timestamptz not null default now()
);
create index if not exists altin_hareketleri_kisi on public.altin_hareketleri (user_id, olusturuldu desc);
alter table public.altin_hareketleri enable row level security;
drop policy if exists "altin hareketi sahibi" on public.altin_hareketleri;
create policy "altin hareketi sahibi" on public.altin_hareketleri for select using (user_id = auth.uid() or public.yonetici_mi());

-- Altın yükleme paketleri (panelden değişir). Bonuslu: 250 → 275, 500 → 575, 1000 → 1200.
update public.ayarlar set deger = deger || '{
  "altin_100":  {"ad":"100 Altın",  "altin":100,  "fiyat":100},
  "altin_250":  {"ad":"275 Altın",  "altin":275,  "fiyat":250},
  "altin_500":  {"ad":"575 Altın",  "altin":575,  "fiyat":500},
  "altin_1000": {"ad":"1200 Altın", "altin":1200, "fiyat":1000}
}'::jsonb where anahtar = 'urunler';

-- Ödeme onayı: fal / mesaj / Sırdaş / Altın tanımlar, indirim kodu kullanımını sayar.
create or replace function public.odeme_tamamla(siparis text, odeme_no text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o odemeler; yeni int;
begin
  update odemeler set durum = 'odendi', odendi = now(), shopier_odeme_no = odeme_no
    where siparis_no = siparis and durum in ('bekliyor', 'iptal') returning * into o;
  if not found then return false; end if;
  if o.user_id is not null then
    update profiller set
      fal_hakki = fal_hakki + o.fal,
      mesaj_hakki = mesaj_hakki + o.mesaj,
      altin = altin + o.altin,
      sirdas_bitis = case when o.gun > 0 then greatest(coalesce(sirdas_bitis, now()), now()) + make_interval(days => o.gun) else sirdas_bitis end
    where id = o.user_id returning altin into yeni;
    if o.altin > 0 and yeni is not null then
      insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama)
        values (o.user_id, o.altin, yeni, 'yukleme', o.urun, 'Kartla yükleme · ' || o.siparis_no);
    end if;
  end if;
  if o.kod is not null then
    insert into kod_kullanimlari (kod, user_id, siparis_no) values (o.kod, o.user_id, o.siparis_no) on conflict do nothing;
    if found then update kodlar set kullanim = kullanim + 1 where kod = o.kod; end if;
  end if;
  return true;
end $$;
revoke all on function public.odeme_tamamla(text, text) from public, anon, authenticated;

-- Mağazadan Altınla satın alma. Fiyat sunucudaki ayardan okunur; Altın yetmezse hiçbir şey değişmez.
create or replace function public.magaza_al(p_urun text) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  u jsonb := (select deger -> p_urun from ayarlar where anahtar = 'urunler');
  bedel int; yeni int; p profiller;
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  if u is null or p_urun like 'altin\_%' then
    return json_build_object('basarili', false, 'mesaj', 'Ürün bulunamadı');
  end if;
  bedel := ceil((u->>'fiyat')::numeric)::int;
  if bedel is null or bedel <= 0 then return json_build_object('basarili', false, 'mesaj', 'Ürün bulunamadı'); end if;

  update profiller set altin = altin - bedel where id = uid and altin >= bedel and not engelli returning altin into yeni;
  if yeni is null then
    return json_build_object('basarili', false, 'yetersiz', true, 'mesaj', 'Altının yetmiyor',
      'altin', (select altin from profiller where id = uid), 'bedel', bedel);
  end if;

  update profiller set
    fal_hakki = fal_hakki + coalesce((u->>'fal')::int, 0),
    mesaj_hakki = mesaj_hakki + coalesce((u->>'mesaj')::int, 0),
    sirdas_bitis = case when coalesce((u->>'gun')::int, 0) > 0
      then greatest(coalesce(sirdas_bitis, now()), now()) + make_interval(days => (u->>'gun')::int) else sirdas_bitis end
  where id = uid returning * into p;

  insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama)
    values (uid, -bedel, yeni, 'harcama', p_urun, u->>'ad');

  return json_build_object('basarili', true, 'mesaj', (u->>'ad') || ' hesabına eklendi', 'altin', yeni,
    'fal_hakki', p.fal_hakki, 'mesaj_hakki', p.mesaj_hakki, 'sirdas_bitis', p.sirdas_bitis);
end $$;
revoke all on function public.magaza_al(text) from public, anon;
grant execute on function public.magaza_al(text) to authenticated;

-- Panelden Altın ekleme / düşme.
create or replace function public.yonetim_altin_ver(uid uuid, adet int, sebep text default '') returns int
language plpgsql security definer set search_path = public as $$
declare yeni int;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if adet = 0 or abs(adet) > 1000000 then raise exception 'gecersiz adet'; end if;
  update profiller set altin = altin + adet where id = uid and altin + adet >= 0 returning altin into yeni;
  if yeni is null then raise exception 'bakiye eksiye dusemez'; end if;
  insert into altin_hareketleri (user_id, miktar, bakiye, tur, aciklama)
    values (uid, adet, yeni, 'yonetici', nullif(sebep, ''));
  perform yonetim_kaydet('altin', uid, jsonb_build_object('adet', adet, 'sebep', sebep, 'yeni', yeni));
  return yeni;
end $$;
revoke all on function public.yonetim_altin_ver(uuid, int, text) from public, anon;
grant execute on function public.yonetim_altin_ver(uuid, int, text) to authenticated;
