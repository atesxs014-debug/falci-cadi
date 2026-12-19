-- Altın kazanma: ödüllü reklam, anket, görev (dürüst fal değerlendirmesi dahil) ve arkadaş daveti.
-- Kazanılan Altın yalnızca uygulama içinde harcanır; nakde çevrilmez, başka hesaba aktarılmaz.
-- Bu yüzden sahte hesap açarak kazanılan Altın başka kimseye geçmez; hesaplar arası tek yol davettir ve sınırlıdır.

-- ---------- Ayarlar (panelden değişir) ----------
insert into public.ayarlar (anahtar, deger) values ('kazan', '{
  "reklam_altin": 10, "reklam_gunluk": 10,
  "anket_altin": 15,
  "degerlendirme_altin": 10, "degerlendirme_gunluk": 3, "degerlendirme_min_harf": 30,
  "gorev_profil": 20, "gorev_bildirim": 10, "gorev_ilk_fal": 20, "gorev_uc_tur": 30, "gorev_seri_7": 50
}') on conflict (anahtar) do nothing;
-- Davet ödülü artık Altın: arkadaş ilk falına baktırınca ikisine de (varsayılan 100 Altın ≈ 1 fal).
update public.ayarlar set deger = deger || '{"davetci_altin": 100, "davetli_altin": 100}'::jsonb where anahtar = 'davet';

alter table public.reklam_izlemeleri drop constraint if exists reklam_izlemeleri_amac_check;
alter table public.reklam_izlemeleri add constraint reklam_izlemeleri_amac_check check (amac in ('fal', 'sohbet', 'altin'));

alter table public.altin_hareketleri drop constraint if exists altin_hareketleri_tur_check;
alter table public.altin_hareketleri add constraint altin_hareketleri_tur_check check (tur in ('yukleme', 'harcama', 'yonetici', 'iade', 'kazanc'));

-- Bugünün tarihi (Türkiye saatiyle).
create or replace function public.bugun_tr() returns date language sql stable as $$ select (now() at time zone 'Europe/Istanbul')::date $$;

-- Tek giriş noktası: Altın ekler, hareketi kaydeder. Engelli hesaba ödül verilmez. Yeni bakiyeyi döner.
create or replace function public.altin_kazanc(uid uuid, miktar int, kaynak text, aciklama text) returns int
language plpgsql security definer set search_path = public as $$
declare yeni int;
begin
  if miktar is null or miktar <= 0 then return (select altin from profiller where id = uid); end if;
  update profiller set altin = altin + miktar where id = uid and not engelli returning altin into yeni;
  if yeni is null then return null; end if;
  insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama) values (uid, miktar, yeni, 'kazanc', kaynak, aciklama);
  return yeni;
end $$;
revoke all on function public.altin_kazanc(uuid, int, text, text) from public, anon, authenticated;

-- ---------- A) Ödüllü reklam → Altın ----------
-- reklam-dogrula (AdMob SSV) ve reklam-izle aynı nonce ile çağırır; ödül bir kez verilir.
-- Dönüş: yeni bakiye; null = bu reklam zaten sayılmış; -1 = günlük sınır doldu.
create or replace function public.altin_reklam_odulu(uid uuid, islem text) returns int
language plpgsql security definer set search_path = public as $$
declare
  k jsonb := (select deger from ayarlar where anahtar = 'kazan');
  sinir int := coalesce((k->>'reklam_gunluk')::int, 10);
begin
  if (select count(*) from reklam_izlemeleri where user_id = uid and amac = 'altin'
      and (olusturuldu at time zone 'Europe/Istanbul')::date = bugun_tr()) >= sinir then
    return -1;
  end if;
  insert into reklam_izlemeleri (user_id, islem_no, amac, kullanildi) values (uid, islem, 'altin', true)
    on conflict (islem_no) do nothing;
  if not found then return null; end if;
  return altin_kazanc(uid, coalesce((k->>'reklam_altin')::int, 10), 'reklam', 'Reklam izledin');
end $$;
revoke all on function public.altin_reklam_odulu(uuid, text) from public, anon, authenticated;

-- ---------- B) Anketler ----------
-- sorular: [{"id":"s1","metin":"…","tur":"tek|coklu|puan|metin","secenekler":["…"],"zorunlu":true}]
create table if not exists public.anketler (
  id uuid primary key default gen_random_uuid(),
  baslik text not null,
  aciklama text,
  sorular jsonb not null default '[]',
  altin int not null default 15 check (altin between 0 and 1000),
  aktif boolean not null default false,
  bitis timestamptz,
  olusturuldu timestamptz not null default now()
);
alter table public.anketler enable row level security;
drop policy if exists "anket oku" on public.anketler;
create policy "anket oku" on public.anketler for select to authenticated using ((aktif and (bitis is null or bitis > now())) or public.yonetici_mi());
drop policy if exists "anket yonet" on public.anketler;
create policy "anket yonet" on public.anketler for all to authenticated using (public.tam_yetkili()) with check (public.tam_yetkili());

create table if not exists public.anket_cevaplari (
  id bigserial primary key,
  anket_id uuid not null references public.anketler(id) on delete cascade,
  user_id uuid not null references public.profiller(id) on delete cascade,
  cevaplar jsonb not null,
  olusturuldu timestamptz not null default now(),
  unique (anket_id, user_id)
);
alter table public.anket_cevaplari enable row level security;
drop policy if exists "anket cevabi oku" on public.anket_cevaplari;
create policy "anket cevabi oku" on public.anket_cevaplari for select to authenticated using (user_id = auth.uid() or public.yonetici_mi());

-- Cevapları sorulara göre doğrular, kaydeder ve Altın verir. Her anket hesap başına bir kez.
create or replace function public.anket_cevapla(p_anket uuid, p_cevaplar jsonb) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  a anketler; s jsonb; c jsonb; temiz jsonb := '{}'; yeni int; e jsonb;
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  select * into a from anketler where id = p_anket and aktif and (bitis is null or bitis > now());
  if a.id is null then return json_build_object('basarili', false, 'mesaj', 'Bu anket artık açık değil'); end if;
  if exists (select 1 from anket_cevaplari where anket_id = a.id and user_id = uid) then
    return json_build_object('basarili', false, 'mesaj', 'Bu anketi zaten doldurdun');
  end if;
  if jsonb_typeof(p_cevaplar) <> 'object' then return json_build_object('basarili', false, 'mesaj', 'Cevaplar eksik'); end if;

  for s in select * from jsonb_array_elements(a.sorular) loop
    c := p_cevaplar -> (s->>'id');
    if c is null or c = 'null'::jsonb or c = '""'::jsonb or c = '[]'::jsonb then
      if coalesce((s->>'zorunlu')::boolean, true) then
        return json_build_object('basarili', false, 'mesaj', 'Lütfen tüm soruları cevapla');
      end if;
      continue;
    end if;
    case s->>'tur'
      when 'tek' then
        if jsonb_typeof(c) <> 'string' or not (s->'secenekler') ? (c #>> '{}') then
          return json_build_object('basarili', false, 'mesaj', 'Geçersiz cevap');
        end if;
      when 'coklu' then
        if jsonb_typeof(c) <> 'array' then return json_build_object('basarili', false, 'mesaj', 'Geçersiz cevap'); end if;
        for e in select * from jsonb_array_elements(c) loop
          if jsonb_typeof(e) <> 'string' or not (s->'secenekler') ? (e #>> '{}') then
            return json_build_object('basarili', false, 'mesaj', 'Geçersiz cevap');
          end if;
        end loop;
      when 'puan' then
        if jsonb_typeof(c) <> 'number' or (c #>> '{}')::numeric not in (1, 2, 3, 4, 5) then
          return json_build_object('basarili', false, 'mesaj', 'Geçersiz cevap');
        end if;
      else
        if jsonb_typeof(c) <> 'string' or length(trim(c #>> '{}')) < 2 then
          return json_build_object('basarili', false, 'mesaj', 'Lütfen tüm soruları cevapla');
        end if;
        c := to_jsonb(left(trim(c #>> '{}'), 1000));
    end case;
    temiz := temiz || jsonb_build_object(s->>'id', c);
  end loop;

  insert into anket_cevaplari (anket_id, user_id, cevaplar) values (a.id, uid, temiz) on conflict do nothing;
  if not found then return json_build_object('basarili', false, 'mesaj', 'Bu anketi zaten doldurdun'); end if;
  yeni := altin_kazanc(uid, a.altin, 'anket:' || a.id, 'Anket: ' || a.baslik);
  return json_build_object('basarili', true, 'altin', yeni, 'kazanilan', a.altin, 'mesaj', 'Teşekkürler! ' || a.altin || ' Altın hesabına eklendi');
end $$;
revoke all on function public.anket_cevapla(uuid, jsonb) from public, anon;
grant execute on function public.anket_cevapla(uuid, jsonb) to authenticated;

-- ---------- C) Görevler ----------
-- 1) Dürüst fal değerlendirmesi: yalnızca kendi baktırdığı, hazır olmuş fal için; ödül puandan bağımsızdır
--    (1 yıldız da 5 yıldız da aynı Altını kazanır). Mağaza (Play/App Store) yorumu için ödül verilmez.
create table if not exists public.degerlendirmeler (
  id bigserial primary key,
  user_id uuid not null references public.profiller(id) on delete cascade,
  fal_id uuid not null unique references public.fallar(id) on delete cascade,
  tur text not null,
  puan int not null check (puan between 1 and 5),
  yorum text not null,
  durum text not null default 'yayinda' check (durum in ('yayinda', 'gizli')),
  odul int not null default 0,
  olusturuldu timestamptz not null default now()
);
create index if not exists degerlendirmeler_tarih on public.degerlendirmeler (olusturuldu desc);
alter table public.degerlendirmeler enable row level security;
drop policy if exists "degerlendirme oku" on public.degerlendirmeler;
create policy "degerlendirme oku" on public.degerlendirmeler for select to authenticated using (user_id = auth.uid() or public.yonetici_mi());

create or replace function public.degerlendirme_gonder(p_fal uuid, p_puan int, p_yorum text) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  k jsonb := (select deger from ayarlar where anahtar = 'kazan');
  v_odul int := coalesce((k->>'degerlendirme_altin')::int, 10);
  sinir int := coalesce((k->>'degerlendirme_gunluk')::int, 3);
  min_harf int := coalesce((k->>'degerlendirme_min_harf')::int, 30);
  metin text := left(regexp_replace(trim(coalesce(p_yorum, '')), '\s+', ' ', 'g'), 1000);
  f fallar; bugun int; yeni int;
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  select * into f from fallar where id = p_fal and user_id = uid;
  if f.id is null then return json_build_object('basarili', false, 'mesaj', 'Fal bulunamadı'); end if;
  if f.durum <> 'hazir' then return json_build_object('basarili', false, 'mesaj', 'Falın hazır olunca değerlendirebilirsin'); end if;
  if p_puan is null or p_puan < 1 or p_puan > 5 then return json_build_object('basarili', false, 'mesaj', 'Lütfen puan ver'); end if;
  if length(metin) < min_harf then
    return json_build_object('basarili', false, 'mesaj', 'Biraz daha anlat: en az ' || min_harf || ' harf');
  end if;
  -- "aaaaaa" gibi boş yorumları sayma: en az 8 farklı harf.
  if (select count(distinct ch) from regexp_split_to_table(lower(metin), '') ch where ch ~ '[[:alpha:]]') < 8 then
    return json_build_object('basarili', false, 'mesaj', 'Yorumun gerçek bir değerlendirme olmalı');
  end if;
  if exists (select 1 from degerlendirmeler where fal_id = f.id) then
    return json_build_object('basarili', false, 'mesaj', 'Bu falı zaten değerlendirdin');
  end if;
  select count(*) into bugun from degerlendirmeler x where x.user_id = uid and (x.olusturuldu at time zone 'Europe/Istanbul')::date = bugun_tr() and x.odul > 0;
  if bugun >= sinir then v_odul := 0; end if;

  insert into degerlendirmeler (user_id, fal_id, tur, puan, yorum, odul) values (uid, f.id, f.tur, p_puan, metin, v_odul)
    on conflict (fal_id) do nothing;
  if not found then return json_build_object('basarili', false, 'mesaj', 'Bu falı zaten değerlendirdin'); end if;
  if v_odul > 0 then yeni := altin_kazanc(uid, v_odul, 'degerlendirme', 'Fal değerlendirmesi'); end if;
  return json_build_object('basarili', true, 'kazanilan', v_odul, 'altin', coalesce(yeni, (select altin from profiller where id = uid)),
    'mesaj', case when v_odul > 0 then 'Dürüst yorumun için teşekkürler! ' || v_odul || ' Altın hesabına eklendi'
                  else 'Teşekkürler! Bugünkü değerlendirme ödülü sınırına ulaştın, yorumun yine de kaydedildi' end);
end $$;
revoke all on function public.degerlendirme_gonder(uuid, int, text) from public, anon;
grant execute on function public.degerlendirme_gonder(uuid, int, text) to authenticated;

-- Panel: değerlendirmeyi gizle (spam vb.), istenirse verilen Altını geri al.
create or replace function public.yonetim_degerlendirme_gizle(p_id bigint, p_geri_al boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare d degerlendirmeler; dus int; yeni int;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  update degerlendirmeler set durum = 'gizli' where id = p_id returning * into d;
  if d.id is null then raise exception 'bulunamadi'; end if;
  if p_geri_al and d.odul > 0 then
    select least(d.odul, altin) into dus from profiller where id = d.user_id;
    if dus > 0 then
      update profiller set altin = altin - dus where id = d.user_id returning altin into yeni;
      insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama)
        values (d.user_id, -dus, yeni, 'yonetici', 'degerlendirme', 'Değerlendirme ödülü geri alındı');
    end if;
    update degerlendirmeler set odul = 0 where id = d.id;
  end if;
  perform yonetim_kaydet('degerlendirme_gizle', d.user_id, jsonb_build_object('id', d.id, 'geri_al', p_geri_al));
end $$;
revoke all on function public.yonetim_degerlendirme_gizle(bigint, boolean) from public, anon;
grant execute on function public.yonetim_degerlendirme_gizle(bigint, boolean) to authenticated;

-- 2) Tek seferlik görevler. Koşul sunucuda kontrol edilir; ödül bir kez alınır.
create table if not exists public.gorev_odulleri (
  user_id uuid not null references public.profiller(id) on delete cascade,
  gorev text not null,
  altin int not null,
  olusturuldu timestamptz not null default now(),
  primary key (user_id, gorev)
);
alter table public.gorev_odulleri enable row level security;
drop policy if exists "gorev odulu oku" on public.gorev_odulleri;
create policy "gorev odulu oku" on public.gorev_odulleri for select to authenticated using (user_id = auth.uid() or public.yonetici_mi());

create or replace function public.gorev_listesi(uid uuid) returns table (k text, ad text, aciklama text, altin int, tamam boolean, alindi boolean)
language sql stable security definer set search_path = public as $$
  with p as (select * from profiller where id = uid),
  ay as (select deger d from ayarlar where anahtar = 'kazan'),
  f as (select count(*) adet, count(distinct tur) tur_sayisi from fallar where user_id = uid and durum = 'hazir'),
  g(sira, k, ad, aciklama, tamam) as (values
    (1, 'profil', 'Doğum bilgilerini tamamla', 'Adın ve doğum tarihin yorumlarını kişiselleştirir', (select ad is not null and dogum_tarihi is not null from p)),
    (2, 'bildirim', 'Günlük fal bildirimini aç', 'Her sabah günün fısıltısı gelsin', (select bildirim_izni from p)),
    (3, 'ilk_fal', 'İlk falını baktır', 'Herhangi bir fal türü olur', (select adet >= 1 from f)),
    (4, 'uc_tur', '3 farklı fal türünü dene', 'Kahve, tarot, rüya, el falı, aşk uyumu, yıldızname', (select tur_sayisi >= 3 from f)),
    (5, 'seri_7', '7 gün üst üste gir', 'Giriş serini 7 güne çıkar', (select seri_gun >= 7 from p))
  )
  select g.k, g.ad, g.aciklama, coalesce((ay.d->>('gorev_' || g.k))::int, 0), coalesce(g.tamam, false),
         exists (select 1 from gorev_odulleri o where o.user_id = uid and o.gorev = g.k)
  from g, ay where coalesce((ay.d->>('gorev_' || g.k))::int, 0) > 0 order by g.sira;
$$;
revoke all on function public.gorev_listesi(uuid) from public, anon, authenticated;

create or replace function public.gorev_odul_al(p_gorev text) returns json
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid(); g record; yeni int;
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  -- Silinip yeniden açılan hesaplar tek seferlik görev ödüllerini tekrar alamaz.
  if (select tekrar_kayit from profiller where id = uid) then
    return json_build_object('basarili', false, 'mesaj', 'Bu görevin ödülünü daha önce almışsın');
  end if;
  select * into g from gorev_listesi(uid) where k = p_gorev;
  if g.k is null then return json_build_object('basarili', false, 'mesaj', 'Görev bulunamadı'); end if;
  if not g.tamam then return json_build_object('basarili', false, 'mesaj', 'Önce görevi tamamla'); end if;
  insert into gorev_odulleri (user_id, gorev, altin) values (uid, g.k, g.altin) on conflict do nothing;
  if not found then return json_build_object('basarili', false, 'mesaj', 'Bu ödülü zaten aldın'); end if;
  yeni := altin_kazanc(uid, g.altin, 'gorev:' || g.k, 'Görev: ' || g.ad);
  return json_build_object('basarili', true, 'altin', yeni, 'kazanilan', g.altin, 'mesaj', g.altin || ' Altın hesabına eklendi');
end $$;
revoke all on function public.gorev_odul_al(text) from public, anon;
grant execute on function public.gorev_odul_al(text) to authenticated;

-- ---------- D) Arkadaş daveti ----------
-- fal-olustur, davet edilen kişinin ilk falında çağırır. Davet edilen her zaman, davet eden en fazla max_odul kez ödül alır.
create or replace function public.davet_odulu_ver(uid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  d jsonb := (select deger from ayarlar where anahtar = 'davet');
  davetci uuid; adet int;
begin
  update profiller set davet_odulu_verildi = true where id = uid and davet_eden is not null and not davet_odulu_verildi
    returning davet_eden into davetci;
  if davetci is null then return; end if;
  perform altin_kazanc(uid, coalesce((d->>'davetli_altin')::int, 100), 'davet', 'Davet hediyesi');
  select count(*) into adet from profiller where davet_eden = davetci and davet_odulu_verildi;
  if adet <= coalesce((d->>'max_odul')::int, 20) then
    perform altin_kazanc(davetci, coalesce((d->>'davetci_altin')::int, 100), 'davet', 'Arkadaşın ilk falına baktırdı');
  end if;
end $$;
revoke all on function public.davet_odulu_ver(uuid) from public, anon, authenticated;

-- ---------- Uygulamanın "Altın Kazan" ekranı tek çağrıda ----------
create or replace function public.kazan_durumu() returns json
language plpgsql stable security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  k jsonb := (select deger from ayarlar where anahtar = 'kazan');
  d jsonb := (select deger from ayarlar where anahtar = 'davet');
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  return json_build_object(
    'reklam', json_build_object(
      'altin', coalesce((k->>'reklam_altin')::int, 10), 'sinir', coalesce((k->>'reklam_gunluk')::int, 10),
      'bugun', (select count(*) from reklam_izlemeleri where user_id = uid and amac = 'altin' and (olusturuldu at time zone 'Europe/Istanbul')::date = bugun_tr())),
    'gorevler', coalesce((select json_agg(g) from gorev_listesi(uid) g), '[]'),
    'anketler', coalesce((select json_agg(json_build_object('id', a.id, 'baslik', a.baslik, 'aciklama', a.aciklama, 'altin', a.altin,
        'soru', jsonb_array_length(a.sorular)) order by a.olusturuldu desc)
      from anketler a where a.aktif and (a.bitis is null or a.bitis > now())
        and not exists (select 1 from anket_cevaplari c where c.anket_id = a.id and c.user_id = uid)), '[]'),
    'degerlendirme', json_build_object(
      'altin', coalesce((k->>'degerlendirme_altin')::int, 10), 'sinir', coalesce((k->>'degerlendirme_gunluk')::int, 3),
      'min_harf', coalesce((k->>'degerlendirme_min_harf')::int, 30),
      'bugun', (select count(*) from degerlendirmeler where user_id = uid and odul > 0 and (olusturuldu at time zone 'Europe/Istanbul')::date = bugun_tr()),
      'fallar', coalesce((select json_agg(json_build_object('id', f.id, 'tur', f.tur, 'olusturuldu', f.olusturuldu) order by f.olusturuldu desc)
        from (select * from fallar f where f.user_id = uid and f.durum = 'hazir'
              and not exists (select 1 from degerlendirmeler x where x.fal_id = f.id) order by f.olusturuldu desc limit 10) f), '[]')),
    'davet', json_build_object(
      'kod', (select davet_kodu from profiller where id = uid),
      'davetci_altin', coalesce((d->>'davetci_altin')::int, 100), 'davetli_altin', coalesce((d->>'davetli_altin')::int, 100),
      'davet_edilen', (select count(*) from profiller where davet_eden = uid),
      'odullu', (select count(*) from profiller where davet_eden = uid and davet_odulu_verildi),
      'kod_girildi', (select davet_eden is not null from profiller where id = uid)),
    'toplam_kazanc', (select coalesce(sum(miktar), 0) from altin_hareketleri where user_id = uid and tur = 'kazanc')
  );
end $$;
revoke all on function public.kazan_durumu() from public, anon;
grant execute on function public.kazan_durumu() to authenticated;

-- ---------- Panel özeti ----------
create or replace function public.yonetim_kazanc(gun int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare bas date := bugun_tr() - greatest(gun, 1) + 1;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  return json_build_object(
    'kaynak', coalesce((select json_object_agg(kaynak, json_build_object('altin', toplam, 'adet', adet)) from (
      select split_part(coalesce(urun, 'diger'), ':', 1) kaynak, sum(miktar) toplam, count(*) adet from altin_hareketleri
      where tur = 'kazanc' and (olusturuldu at time zone 'Europe/Istanbul')::date >= bas group by 1) x), '{}'),
    'kazanan_kisi', (select count(distinct user_id) from altin_hareketleri where tur = 'kazanc' and (olusturuldu at time zone 'Europe/Istanbul')::date >= bas),
    'anketler', coalesce((select json_agg(json_build_object('id', a.id, 'cevap', (select count(*) from anket_cevaplari c where c.anket_id = a.id))) from anketler a), '[]'),
    'puan_ortalama', (select round(avg(puan)::numeric, 2) from degerlendirmeler where durum = 'yayinda' and (olusturuldu at time zone 'Europe/Istanbul')::date >= bas)
  );
end $$;
revoke all on function public.yonetim_kazanc(int) from public, anon;
grant execute on function public.yonetim_kazanc(int) to authenticated;
