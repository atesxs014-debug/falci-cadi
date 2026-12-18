-- Cadının Fısıltısı · ilk şema
create extension if not exists pgcrypto;

-- ---------- AYARLAR (fiyatlar ve kurallar yönetim panelinden değişir) ----------
create table public.ayarlar (
  anahtar text primary key,
  deger jsonb not null,
  guncellendi timestamptz not null default now()
);
insert into public.ayarlar (anahtar, deger) values
  ('urunler', '{
    "fal_1":   {"ad":"1 Fal",  "fal":1, "fiyat":100},
    "fal_3":   {"ad":"3 Fal",  "fal":3, "fiyat":250},
    "fal_5":   {"ad":"5 Fal",  "fal":5, "fiyat":350},
    "sirdas_ay":  {"ad":"Cadının Sırdaşı · Aylık", "gun":30,  "fiyat":199},
    "sirdas_yil": {"ad":"Cadının Sırdaşı · Yıllık","gun":365, "fiyat":1399}
  }'),
  ('reklam', '{"gereken_reklam":3, "bekleme_saat":8}'),
  ('sohbet', '{"gunluk_ucretsiz_mesaj":5}'),
  ('seri',   '{"odul_gunu":7}'),
  ('davet',  '{"odul_fal":1}'),
  ('bekleme','{"min_dk":2, "max_dk":5, "sirdas_dk":1}');

-- ---------- YÖNETİCİLER ----------
create table public.yoneticiler (user_id uuid primary key references auth.users on delete cascade);
create or replace function public.yonetici_mi() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.yoneticiler where user_id = auth.uid());
$$;

-- ---------- PROFİLLER ----------
create table public.profiller (
  id uuid primary key references auth.users on delete cascade,
  ad text,
  dogum_tarihi date,
  dogum_saati text,
  dogum_yeri text,
  cinsiyet text,
  iliski text,
  gunes_burcu text,
  yukselen text,
  ay_burcu text,
  fal_hakki int not null default 1 check (fal_hakki >= 0),
  sirdas_bitis timestamptz,
  sirdas_son_bedava timestamptz,
  davet_kodu text unique not null default ('CADI-' || upper(substr(md5(gen_random_uuid()::text),1,4))),
  davet_eden uuid references public.profiller(id),
  davet_odulu_verildi boolean not null default false,
  seri_gun int not null default 0,
  son_giris date,
  son_reklam_fali timestamptz,
  bildirim_token text,
  bildirim_izni boolean not null default false,
  yas_onay boolean not null default false,
  kvkk_onay_at timestamptz,
  olusturuldu timestamptz not null default now()
);

create or replace function public.yeni_kullanici() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiller (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger auth_yeni_kullanici after insert on auth.users
  for each row execute function public.yeni_kullanici();

-- ---------- FALLAR ----------
create table public.fallar (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiller(id) on delete cascade,
  tur text not null check (tur in ('kahve','tarot','ruya','el','ask','yildizname')),
  girdi jsonb not null default '{}',
  fotograflar text[] not null default '{}',
  durum text not null default 'hazirlaniyor' check (durum in ('hazirlaniyor','hazir','hata')),
  yorum text,
  ozet text,
  puanlar jsonb,
  semboller text[],
  ses_yolu text,
  hazir_olma_zamani timestamptz not null default now(),
  odeme_turu text not null check (odeme_turu in ('hak','reklam','sirdas')),
  cikti boolean,
  olusturuldu timestamptz not null default now()
);
create index on public.fallar (user_id, olusturuldu desc);

-- ---------- REKLAM İZLEMELERİ (AdMob sunucu doğrulamasıyla gelir) ----------
create table public.reklam_izlemeleri (
  id bigserial primary key,
  user_id uuid not null references public.profiller(id) on delete cascade,
  islem_no text unique not null,
  kullanildi boolean not null default false,
  olusturuldu timestamptz not null default now()
);
create index on public.reklam_izlemeleri (user_id, kullanildi);

-- ---------- ÖDEMELER ----------
create table public.odemeler (
  id uuid primary key default gen_random_uuid(),
  siparis_no text unique not null,
  -- Hesap silinse de muhasebe kaydı saklanır (yasal saklama süresi), kişi bağlantısı kopar.
  user_id uuid references public.profiller(id) on delete set null,
  urun text not null,
  tutar numeric(10,2) not null,
  durum text not null default 'bekliyor' check (durum in ('bekliyor','odendi','basarisiz')),
  shopier_odeme_no text,
  olusturuldu timestamptz not null default now(),
  odendi timestamptz
);

-- ---------- SOHBET ----------
create table public.sohbet_mesajlari (
  id bigserial primary key,
  user_id uuid not null references public.profiller(id) on delete cascade,
  rol text not null check (rol in ('user','assistant')),
  icerik text not null,
  olusturuldu timestamptz not null default now()
);
create index on public.sohbet_mesajlari (user_id, olusturuldu);

-- ---------- DESTEK ----------
create table public.destek_talepleri (
  id bigserial primary key,
  user_id uuid not null references public.profiller(id) on delete cascade,
  konu text not null,
  mesaj text not null,
  siparis_no text,
  durum text not null default 'acik' check (durum in ('acik','yanitlandi','kapandi')),
  yanit text,
  olusturuldu timestamptz not null default now()
);

-- ---------- GÜNÜN FISILTISI ----------
create table public.gunluk_fisilti (
  tarih date not null,
  burc text not null,
  metin text not null,
  primary key (tarih, burc)
);

-- ---------- GÜVENLİK (RLS) ----------
alter table public.ayarlar enable row level security;
alter table public.yoneticiler enable row level security;
alter table public.profiller enable row level security;
alter table public.fallar enable row level security;
alter table public.reklam_izlemeleri enable row level security;
alter table public.odemeler enable row level security;
alter table public.sohbet_mesajlari enable row level security;
alter table public.destek_talepleri enable row level security;
alter table public.gunluk_fisilti enable row level security;

create policy "ayarlar herkes okur" on public.ayarlar for select using (true);
create policy "ayarlar yonetici yazar" on public.ayarlar for all using (public.yonetici_mi()) with check (public.yonetici_mi());
create policy "yonetici kendini gorur" on public.yoneticiler for select using (user_id = auth.uid());

create policy "profil sahibi" on public.profiller for select using (id = auth.uid() or public.yonetici_mi());
create policy "profil guncelle" on public.profiller for update using (id = auth.uid()) with check (id = auth.uid());
-- Kullanıcı yalnızca bu sütunları değiştirebilir; fal hakkı, üyelik vb. sadece sunucuda değişir.
revoke update on public.profiller from authenticated, anon;
grant update (ad, dogum_tarihi, dogum_saati, dogum_yeri, cinsiyet, iliski, gunes_burcu, yukselen, ay_burcu,
              bildirim_token, bildirim_izni, yas_onay, kvkk_onay_at) on public.profiller to authenticated;

create policy "fal sahibi" on public.fallar for select using (user_id = auth.uid() or public.yonetici_mi());
create policy "fal cikti isaretle" on public.fallar for update using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.fallar from authenticated, anon;
grant update (cikti) on public.fallar to authenticated;

create policy "reklam sahibi" on public.reklam_izlemeleri for select using (user_id = auth.uid() or public.yonetici_mi());
create policy "odeme sahibi" on public.odemeler for select using (user_id = auth.uid() or public.yonetici_mi());
create policy "sohbet sahibi" on public.sohbet_mesajlari for select using (user_id = auth.uid() or public.yonetici_mi());

create policy "destek sahibi okur" on public.destek_talepleri for select using (user_id = auth.uid() or public.yonetici_mi());
create policy "destek ekle" on public.destek_talepleri for insert with check (user_id = auth.uid());
create policy "destek yonetici yanitlar" on public.destek_talepleri for update using (public.yonetici_mi()) with check (public.yonetici_mi());

create policy "fisilti herkes okur" on public.gunluk_fisilti for select using (true);

-- ---------- FONKSİYONLAR ----------

-- Günlük giriş serisi: her açılışta çağrılır, 7. günde 1 fal hediye eder.
create or replace function public.giris_kaydet() returns json
language plpgsql security definer set search_path = public as $$
declare p public.profiller; bugun date := (now() at time zone 'Europe/Istanbul')::date;
        odul_gunu int := coalesce((select (deger->>'odul_gunu')::int from ayarlar where anahtar='seri'), 7);
        hediye boolean := false;
begin
  select * into p from profiller where id = auth.uid() for update;
  if p.id is null then raise exception 'profil yok'; end if;
  if p.son_giris = bugun then
    return json_build_object('seri', p.seri_gun, 'hediye', false);
  end if;
  if p.son_giris = bugun - 1 then p.seri_gun := p.seri_gun + 1; else p.seri_gun := 1; end if;
  if p.seri_gun >= odul_gunu then
    p.seri_gun := 0; hediye := true;
    update profiller set fal_hakki = fal_hakki + 1 where id = p.id;
  end if;
  update profiller set seri_gun = p.seri_gun, son_giris = bugun where id = p.id;
  return json_build_object('seri', p.seri_gun, 'hediye', hediye);
end $$;

-- Davet kodu girme (yalnızca bir kez, kendi kodu olamaz). Ödül, davet edilen ilk falını baktırınca verilir.
create or replace function public.davet_kodu_kullan(kod text) returns boolean
language plpgsql security definer set search_path = public as $$
declare davetci uuid;
begin
  select id into davetci from profiller where davet_kodu = upper(trim(kod));
  if davetci is null or davetci = auth.uid() then return false; end if;
  update profiller set davet_eden = davetci where id = auth.uid() and davet_eden is null;
  return found;
end $$;

-- Yönetim paneli özeti
create or replace function public.yonetim_ozet(gun int default 14) returns json
language plpgsql stable security definer set search_path = public as $$
declare sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  select json_build_object(
    'bugun_ciro', (select coalesce(sum(tutar),0) from odemeler where durum='odendi' and odendi::date = current_date),
    'bugun_fal', (select count(*) from fallar where olusturuldu::date = current_date),
    'bugun_reklam', (select count(*) from reklam_izlemeleri where olusturuldu::date = current_date),
    'aktif_sirdas', (select count(*) from profiller where sirdas_bitis > now()),
    'toplam_kullanici', (select count(*) from profiller),
    'davetle_gelen_hafta', (select count(*) from profiller where davet_eden is not null and olusturuldu > now() - interval '7 days'),
    'cikti_orani', (select round(100.0 * count(*) filter (where cikti) / nullif(count(*) filter (where cikti is not null),0)) from fallar),
    'gunluk_ciro', (select json_agg(json_build_object('gun', g::date, 'tutar', coalesce((select sum(tutar) from odemeler o where o.durum='odendi' and o.odendi::date = g::date),0)) order by g)
                    from generate_series(current_date - (gun-1), current_date, interval '1 day') g),
    'tur_dagilimi', (select json_object_agg(tur, adet) from (select tur, count(*) adet from fallar where olusturuldu > now() - make_interval(days => gun) group by tur) t)
  ) into sonuc;
  return sonuc;
end $$;

-- ---------- DEPOLAMA ----------
insert into storage.buckets (id, name, public) values ('fotograflar','fotograflar', false) on conflict do nothing;
insert into storage.buckets (id, name, public) values ('sesler','sesler', false) on conflict do nothing;
create policy "kendi fotografini yukler" on storage.objects for insert to authenticated
  with check (bucket_id = 'fotograflar' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "kendi fotografini gorur" on storage.objects for select to authenticated
  using (bucket_id in ('fotograflar','sesler') and (storage.foldername(name))[1] = auth.uid()::text);

-- Sunucu tarafı yardımcılar (yalnızca servis rolü çağırabilir)
create or replace function public.hak_ekle(uid uuid, adet int) returns int
language sql security definer set search_path = public as $$
  update profiller set fal_hakki = fal_hakki + adet where id = uid and fal_hakki + adet >= 0 returning fal_hakki;
$$;
revoke all on function public.hak_ekle(uuid, int) from public, anon, authenticated;

-- Yönetim panelinden elle fal hakkı tanımlama (ör. ödemesi takılan kullanıcıya). Yalnızca yöneticiler.
create or replace function public.yonetici_hak_ekle(uid uuid, adet int) returns int
language plpgsql security definer set search_path = public as $$
declare yeni int;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  update profiller set fal_hakki = fal_hakki + adet where id = uid and fal_hakki + adet >= 0 returning fal_hakki into yeni;
  return yeni;
end $$;
revoke all on function public.yonetici_hak_ekle(uuid, int) from public, anon;
grant execute on function public.yonetici_hak_ekle(uuid, int) to authenticated;
