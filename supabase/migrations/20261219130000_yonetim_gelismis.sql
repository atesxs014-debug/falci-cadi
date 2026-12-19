-- Gelişmiş yönetim paneli: istatistikler, kullanıcı detayı, işlem kaydı, yönetici araçları.
-- Tüm fonksiyonlar security definer; her biri önce yonetici_mi() kontrolü yapar.
-- Günler Türkiye saatine göre (Europe/Istanbul) gruplanır.

-- ---------- İŞLEM KAYDI ----------
create table if not exists public.yonetici_islemleri (
  id bigserial primary key,
  yonetici uuid references auth.users on delete set null,
  islem text not null,
  hedef uuid,
  detay jsonb not null default '{}',
  olusturuldu timestamptz not null default now()
);
create index if not exists yonetici_islemleri_tarih on public.yonetici_islemleri (olusturuldu desc);
create index if not exists yonetici_islemleri_hedef on public.yonetici_islemleri (hedef, olusturuldu desc);
alter table public.yonetici_islemleri enable row level security;
drop policy if exists "islem kaydi yonetici okur" on public.yonetici_islemleri;
create policy "islem kaydi yonetici okur" on public.yonetici_islemleri for select using (public.yonetici_mi());

create or replace function public.yonetim_kaydet(p_islem text, p_hedef uuid, p_detay jsonb) returns void
language sql security definer set search_path = public as $$
  insert into yonetici_islemleri (yonetici, islem, hedef, detay) values (auth.uid(), p_islem, p_hedef, coalesce(p_detay, '{}'));
$$;
revoke all on function public.yonetim_kaydet(text, uuid, jsonb) from public, anon, authenticated;


alter table public.profiller add column if not exists engelli boolean not null default false;
alter table public.profiller add column if not exists engel_sebebi text;

-- ---------- YÖNETİCİ ROLLERİ ----------
-- tam: her şey · destek: destek talepleri + görüntüleme · izleyici: yalnızca görüntüleme
alter table public.yoneticiler add column if not exists rol text not null default 'tam';
alter table public.yoneticiler drop constraint if exists yoneticiler_rol_check;
alter table public.yoneticiler add constraint yoneticiler_rol_check check (rol in ('tam','destek','izleyici'));
create or replace function public.yonetici_rol() returns text
language sql stable security definer set search_path = public as $$
  select rol from public.yoneticiler where user_id = auth.uid();
$$;
create or replace function public.tam_yetkili() returns boolean
language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.yoneticiler where user_id = auth.uid() and rol = 'tam');
$$;
revoke all on function public.yonetici_rol() from public, anon;
grant execute on function public.yonetici_rol() to authenticated;
revoke all on function public.tam_yetkili() from public, anon;
grant execute on function public.tam_yetkili() to authenticated;

-- Ayarları yalnızca tam yetkili değiştirir; "panel" ayarı (komisyon, hedef) yalnızca yöneticilerce okunur.
drop policy if exists "ayarlar yonetici yazar" on public.ayarlar;
create policy "ayarlar yonetici yazar" on public.ayarlar for all using (public.tam_yetkili()) with check (public.tam_yetkili());
drop policy if exists "ayarlar herkes okur" on public.ayarlar;
create policy "ayarlar herkes okur" on public.ayarlar for select using (anahtar <> 'panel' or public.yonetici_mi());
insert into public.ayarlar (anahtar, deger) values ('panel', '{"shopier_komisyon_yuzde": 0, "aylik_hedef": 0}') on conflict do nothing;

-- Destek taleplerini tam yetkili ve destek rolü yanıtlar.
drop policy if exists "destek yonetici yanitlar" on public.destek_talepleri;
create policy "destek yonetici yanitlar" on public.destek_talepleri for update
  using (public.yonetici_rol() in ('tam','destek')) with check (public.yonetici_rol() in ('tam','destek'));

-- Ayar değişiklikleri otomatik kaydedilir (eski ve yeni değerle).
create or replace function public.ayar_degisti() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.deger is distinct from old.deger then
    insert into yonetici_islemleri (yonetici, islem, detay)
      values (auth.uid(), 'ayar', jsonb_build_object('anahtar', new.anahtar, 'eski', old.deger, 'yeni', new.deger));
  end if;
  return new;
end $$;
revoke all on function public.ayar_degisti() from public, anon, authenticated;
drop trigger if exists ayar_degisti on public.ayarlar;
create trigger ayar_degisti after update on public.ayarlar for each row execute function public.ayar_degisti();

-- Destek yanıtları da kaydedilir.
create or replace function public.destek_degisti() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.durum is distinct from old.durum or new.yanit is distinct from old.yanit then
    insert into yonetici_islemleri (yonetici, islem, hedef, detay)
      values (auth.uid(), 'destek', new.user_id, jsonb_build_object('talep', new.id, 'durum', new.durum, 'yanit', new.yanit));
  end if;
  return new;
end $$;
revoke all on function public.destek_degisti() from public, anon, authenticated;
drop trigger if exists destek_degisti on public.destek_talepleri;
create trigger destek_degisti after update on public.destek_talepleri for each row execute function public.destek_degisti();

-- Yöneticiler fal fotoğraflarını ve sesli yorumları görebilir (yalnızca okuma).
drop policy if exists "yonetici dosyalari gorur" on storage.objects;
create policy "yonetici dosyalari gorur" on storage.objects for select to authenticated
  using (bucket_id in ('fotograflar','sesler') and public.yonetici_mi());

-- ---------- PANO (Genel Bakış) ----------
create or replace function public.yonetim_pano(gun int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare
  bugun date := (now() at time zone 'Europe/Istanbul')::date;
  bas date; onceki date; sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  gun := greatest(1, least(coalesce(gun, 30), 365));
  bas := bugun - (gun - 1); onceki := bas - gun;
  with
  od as (select tutar, urun, user_id, (odendi at time zone 'Europe/Istanbul')::date g from odemeler where durum = 'odendi' and odendi is not null),
  pr as (select id, davet_eden, (olusturuldu at time zone 'Europe/Istanbul')::date g from profiller),
  fl as (select tur, durum, odeme_turu, cikti, olusturuldu, (olusturuldu at time zone 'Europe/Istanbul')::date g from fallar),
  rk as (select user_id, (olusturuldu at time zone 'Europe/Istanbul')::date g from reklam_izlemeleri),
  sh as (select (olusturuldu at time zone 'Europe/Istanbul')::date g from sohbet_mesajlari where rol = 'user')
  select json_build_object(
    'gun', gun,
    'donem', json_build_object(
      'ciro', (select coalesce(sum(tutar),0) from od where g >= bas),
      'satis', (select count(*) from od where g >= bas),
      'odeyen', (select count(distinct user_id) from od where g >= bas),
      'yeni_kullanici', (select count(*) from pr where g >= bas),
      'fal', (select count(*) from fl where g >= bas),
      'reklam', (select count(*) from rk where g >= bas),
      'sohbet', (select count(*) from sh where g >= bas),
      'davetle_gelen', (select count(*) from pr where g >= bas and davet_eden is not null),
      'hatali_fal', (select count(*) from fl where g >= bas and durum = 'hata')
    ),
    'onceki', json_build_object(
      'ciro', (select coalesce(sum(tutar),0) from od where g >= onceki and g < bas),
      'satis', (select count(*) from od where g >= onceki and g < bas),
      'odeyen', (select count(distinct user_id) from od where g >= onceki and g < bas),
      'yeni_kullanici', (select count(*) from pr where g >= onceki and g < bas),
      'fal', (select count(*) from fl where g >= onceki and g < bas),
      'reklam', (select count(*) from rk where g >= onceki and g < bas),
      'sohbet', (select count(*) from sh where g >= onceki and g < bas),
      'davetle_gelen', (select count(*) from pr where g >= onceki and g < bas and davet_eden is not null),
      'hatali_fal', (select count(*) from fl where g >= onceki and g < bas and durum = 'hata')
    ),
    'bugun', json_build_object(
      'ciro', (select coalesce(sum(tutar),0) from od where g = bugun),
      'fal', (select count(*) from fl where g = bugun),
      'yeni_kullanici', (select count(*) from pr where g = bugun),
      'reklam', (select count(*) from rk where g = bugun),
      'aktif', (select count(*) from profiller where son_giris = bugun)
    ),
    'genel', json_build_object(
      'kullanici', (select count(*) from profiller),
      'aktif_7', (select count(*) from profiller where son_giris > bugun - 7),
      'aktif_30', (select count(*) from profiller where son_giris > bugun - 30),
      'aktif_sirdas', (select count(*) from profiller where sirdas_bitis > now()),
      'bildirim_izni', (select count(*) from profiller where bildirim_izni and bildirim_token is not null),
      'toplam_ciro', (select coalesce(sum(tutar),0) from od),
      'odeyen_toplam', (select count(distinct user_id) from od),
      'bekleyen_hak', (select coalesce(sum(fal_hakki),0) from profiller),
      'bekleyen_odeme', (select count(*) from odemeler where durum = 'bekliyor' and olusturuldu > now() - interval '2 days'),
      'acik_destek', (select count(*) from destek_talepleri where durum = 'acik'),
      'cikti_orani', (select round(100.0 * count(*) filter (where cikti) / nullif(count(*) filter (where cikti is not null),0)) from fallar),
      'cikti_oy', (select count(*) from fallar where cikti is not null)
    ),
    'gunluk', (select json_agg(json_build_object(
        'gun', d::date,
        'ciro', (select coalesce(sum(tutar),0) from od where g = d::date),
        'yeni', (select count(*) from pr where g = d::date),
        'fal', (select count(*) from fl where g = d::date),
        'reklam', (select count(*) from rk where g = d::date),
        'sohbet', (select count(*) from sh where g = d::date)
      ) order by d) from generate_series(bas, bugun, interval '1 day') d),
    'urunler', (select coalesce(json_agg(json_build_object('urun', urun, 'adet', adet, 'tutar', tutar) order by tutar desc), '[]')
                from (select urun, count(*) adet, sum(tutar) tutar from od where g >= bas group by urun) t),
    'turler', (select coalesce(json_agg(json_build_object('tur', tur, 'adet', adet) order by adet desc), '[]')
               from (select tur, count(*) adet from fl where g >= bas group by tur) t),
    'odeme_turleri', (select coalesce(json_object_agg(odeme_turu, adet), '{}')
               from (select odeme_turu, count(*) adet from fl where g >= bas group by odeme_turu) t),
    'saatler', (select json_agg(coalesce((select count(*) from fl where g >= bas and extract(hour from olusturuldu at time zone 'Europe/Istanbul') = h), 0) order by h)
               from generate_series(0, 23) h)
  ) into sonuc;
  return sonuc;
end $$;

-- ---------- KULLANICI LİSTESİ ----------
create or replace function public.yonetim_kullanicilar(ara text default '', filtre text default '', sirala text default 'yeni', sayfa int default 0) returns json
language plpgsql stable security definer set search_path = public, auth as $$
declare a text := nullif(trim(coalesce(ara, '')), ''); sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  with t as (
    select p.id, p.ad, p.davet_kodu, p.fal_hakki, p.sirdas_bitis, p.seri_gun, p.son_giris, p.olusturuldu, p.gunes_burcu,
           p.davet_eden is not null davetli, p.engelli, u.email eposta,
           (select count(*) from fallar f where f.user_id = p.id) fal_sayisi,
           (select coalesce(sum(o.tutar),0) from odemeler o where o.user_id = p.id and o.durum = 'odendi') harcama,
           exists(select 1 from yoneticiler y where y.user_id = p.id) yonetici
    from profiller p left join auth.users u on u.id = p.id
    where (a is null or p.id::text = a or p.ad ilike '%' || a || '%' or p.davet_kodu ilike '%' || a || '%' or u.email ilike '%' || a || '%')
      and (coalesce(filtre, '') = ''
        or (filtre = 'sirdas' and p.sirdas_bitis > now())
        or (filtre = 'hakli' and p.fal_hakki > 0)
        or (filtre = 'davetli' and p.davet_eden is not null)
        or (filtre = 'pasif' and (p.son_giris is null or p.son_giris < current_date - 14))
        or (filtre = 'odeyen' and exists(select 1 from odemeler o where o.user_id = p.id and o.durum = 'odendi'))
        or (filtre = 'bildirim' and p.bildirim_izni and p.bildirim_token is not null)
        or (filtre = 'engelli' and p.engelli))
  )
  select json_build_object(
    'toplam', (select count(*) from t),
    'liste', coalesce((select json_agg(x) from (select * from t order by
        case when sirala = 'harcama' then harcama end desc nulls last,
        case when sirala = 'fal' then fal_sayisi end desc nulls last,
        case when sirala = 'hak' then fal_hakki end desc nulls last,
        case when sirala = 'son_giris' then son_giris end desc nulls last,
        olusturuldu desc
      limit 50 offset greatest(coalesce(sayfa,0),0) * 50) x), '[]')
  ) into sonuc;
  return sonuc;
end $$;

-- ---------- KULLANICI DETAYI ----------
create or replace function public.yonetim_kullanici(uid uuid) returns json
language plpgsql stable security definer set search_path = public, auth as $$
declare sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  select json_build_object(
    'profil', (select to_jsonb(p) - 'bildirim_token' || jsonb_build_object('bildirim_var', p.bildirim_token is not null) from profiller p where p.id = uid),
    'hesap', (select json_build_object('eposta', u.email, 'telefon', u.phone, 'son_oturum', u.last_sign_in_at, 'saglayici', u.raw_app_meta_data->>'provider') from auth.users u where u.id = uid),
    'yonetici', exists(select 1 from yoneticiler where user_id = uid),
    'davet_eden', (select json_build_object('id', d.id, 'ad', d.ad, 'davet_kodu', d.davet_kodu) from profiller p join profiller d on d.id = p.davet_eden where p.id = uid),
    'davet_ettikleri', coalesce((select json_agg(json_build_object('id', id, 'ad', ad, 'olusturuldu', olusturuldu, 'odul', davet_odulu_verildi) order by olusturuldu desc) from profiller where davet_eden = uid), '[]'),
    'istatistik', json_build_object(
      'fal', (select count(*) from fallar where user_id = uid),
      'harcama', (select coalesce(sum(tutar),0) from odemeler where user_id = uid and durum = 'odendi'),
      'reklam', (select count(*) from reklam_izlemeleri where user_id = uid),
      'reklam_bekleyen', (select count(*) from reklam_izlemeleri where user_id = uid and not kullanildi),
      'sohbet', (select count(*) from sohbet_mesajlari where user_id = uid and rol = 'user'),
      'son_sohbet', (select max(olusturuldu) from sohbet_mesajlari where user_id = uid)
    ),
    'fallar', coalesce((select json_agg(json_build_object('id', id, 'tur', tur, 'durum', durum, 'odeme_turu', odeme_turu, 'cikti', cikti, 'ozet', ozet, 'olusturuldu', olusturuldu) order by olusturuldu desc)
                        from (select * from fallar where user_id = uid order by olusturuldu desc limit 100) f), '[]'),
    'odemeler', coalesce((select json_agg(o order by o.olusturuldu desc) from (select id, siparis_no, urun, tutar, durum, olusturuldu, odendi from odemeler where user_id = uid order by olusturuldu desc limit 100) o), '[]'),
    'destek', coalesce((select json_agg(d order by d.olusturuldu desc) from (select id, konu, durum, olusturuldu from destek_talepleri where user_id = uid) d), '[]'),
    'islemler', coalesce((select json_agg(i order by i.olusturuldu desc) from (select id, islem, detay, olusturuldu from yonetici_islemleri where hedef = uid order by olusturuldu desc limit 50) i), '[]')
  ) into sonuc;
  return sonuc;
end $$;

-- ---------- KULLANICIYA İŞLEMLER ----------
create or replace function public.yonetim_hak_ver(uid uuid, adet int, sebep text default '') returns int
language plpgsql security definer set search_path = public as $$
declare yeni int;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if adet = 0 or abs(adet) > 1000 then raise exception 'gecersiz adet'; end if;
  update profiller set fal_hakki = fal_hakki + adet where id = uid and fal_hakki + adet >= 0 returning fal_hakki into yeni;
  if yeni is null then raise exception 'hak eksiye dusemez'; end if;
  perform yonetim_kaydet('hak', uid, jsonb_build_object('adet', adet, 'sebep', sebep, 'yeni', yeni));
  return yeni;
end $$;

-- gun > 0: Sırdaş süresine ekler; gun < 0: düşer; gun = 0: üyeliği hemen bitirir.
create or replace function public.yonetim_sirdas_ver(uid uuid, gun int, sebep text default '') returns timestamptz
language plpgsql security definer set search_path = public as $$
declare yeni timestamptz;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if abs(gun) > 3650 then raise exception 'gecersiz gun'; end if;
  update profiller set sirdas_bitis = case
      when gun = 0 then null
      when gun > 0 then greatest(coalesce(sirdas_bitis, now()), now()) + make_interval(days => gun)
      else case when sirdas_bitis + make_interval(days => gun) > now() then sirdas_bitis + make_interval(days => gun) else null end
    end
  where id = uid returning sirdas_bitis into yeni;
  if not found then raise exception 'kullanici yok'; end if;
  perform yonetim_kaydet('sirdas', uid, jsonb_build_object('gun', gun, 'sebep', sebep, 'bitis', yeni));
  return yeni;
end $$;

-- Hatalı/şikâyetli fal için 1 hak iade eder (aynı fal için bir kez).
create or replace function public.yonetim_fal_iade(p_fal uuid, sebep text default '') returns int
language plpgsql security definer set search_path = public as $$
declare f fallar; yeni int;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  select * into f from fallar where id = p_fal;
  if not found then raise exception 'fal yok'; end if;
  if f.durum = 'hata' then raise exception 'hatali fal otomatik iade edildi'; end if;
  if exists(select 1 from yonetici_islemleri where islem = 'iade' and detay->>'fal' = p_fal::text) then raise exception 'bu fal zaten iade edildi'; end if;
  update profiller set fal_hakki = fal_hakki + 1 where id = f.user_id returning fal_hakki into yeni;
  perform yonetim_kaydet('iade', f.user_id, jsonb_build_object('fal', p_fal, 'tur', f.tur, 'sebep', sebep, 'yeni', yeni));
  return yeni;
end $$;

-- Takılan (ödendiği halde onaylanmamış) siparişi elle tamamlar: hak/Sırdaş süresi tanımlanır.
create or replace function public.yonetim_odeme_onayla(siparis text, sebep text default '') returns boolean
language plpgsql security definer set search_path = public as $$
declare ok boolean; u uuid;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  -- Başarısız görünen ama parası gelmiş sipariş de onaylanabilsin.
  update odemeler set durum = 'bekliyor' where siparis_no = siparis and durum = 'basarisiz';
  ok := odeme_tamamla(siparis, 'elle');
  if ok then
    select user_id into u from odemeler where siparis_no = siparis;
    perform yonetim_kaydet('odeme_onay', u, jsonb_build_object('siparis', siparis, 'sebep', sebep));
  end if;
  return ok;
end $$;

-- ---------- FALLAR ----------
create or replace function public.yonetim_fallar(p_tur text default '', p_durum text default '', p_odeme text default '', p_sayfa int default 0) returns json
language plpgsql stable security definer set search_path = public as $$
declare sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  with t as (
    select f.id, f.user_id, p.ad, f.tur, f.durum, f.odeme_turu, f.cikti, f.ozet, f.olusturuldu, f.paylasim_goruntulenme,
           exists(select 1 from yonetici_islemleri i where i.islem = 'iade' and i.detay->>'fal' = f.id::text) iade
    from fallar f left join profiller p on p.id = f.user_id
    where (coalesce(p_tur,'') = '' or f.tur = p_tur) and (coalesce(p_durum,'') = '' or f.durum = p_durum)
      and (coalesce(p_odeme,'') = '' or f.odeme_turu = p_odeme)
  )
  select json_build_object('toplam', (select count(*) from t),
    'liste', coalesce((select json_agg(x) from (select * from t order by olusturuldu desc limit 50 offset greatest(coalesce(p_sayfa,0),0) * 50) x), '[]'))
  into sonuc;
  return sonuc;
end $$;

-- ---------- REKLAM VE DAVET ----------
create or replace function public.yonetim_reklam_davet(gun int default 30) returns json
language plpgsql stable security definer set search_path = public as $$
declare bugun date := (now() at time zone 'Europe/Istanbul')::date; bas date; sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  gun := greatest(1, least(coalesce(gun, 30), 365)); bas := bugun - (gun - 1);
  with rk as (select user_id, kullanildi, (olusturuldu at time zone 'Europe/Istanbul')::date g from reklam_izlemeleri),
       rf as (select (olusturuldu at time zone 'Europe/Istanbul')::date g from fallar where odeme_turu = 'reklam')
  select json_build_object(
    'reklam', json_build_object(
      'izlenme', (select count(*) from rk where g >= bas),
      'izleyen', (select count(distinct user_id) from rk where g >= bas),
      'kullanilmamis', (select count(*) from rk where g >= bas and not kullanildi),
      'reklam_fali', (select count(*) from rf where g >= bas),
      'gunluk', (select json_agg(json_build_object('gun', d::date,
          'izlenme', (select count(*) from rk where g = d::date),
          'fal', (select count(*) from rf where g = d::date)) order by d) from generate_series(bas, bugun, interval '1 day') d),
      'en_cok', coalesce((select json_agg(x) from (
          select r.user_id id, p.ad, p.davet_kodu, count(*) adet from reklam_izlemeleri r join profiller p on p.id = r.user_id
          where (r.olusturuldu at time zone 'Europe/Istanbul')::date >= bas group by 1,2,3 order by 4 desc limit 10) x), '[]')
    ),
    'davet', json_build_object(
      'toplam', (select count(*) from profiller where davet_eden is not null),
      'donem', (select count(*) from profiller where davet_eden is not null and (olusturuldu at time zone 'Europe/Istanbul')::date >= bas),
      'odullu', (select count(*) from profiller where davet_odulu_verildi),
      'davet_eden_sayisi', (select count(distinct davet_eden) from profiller where davet_eden is not null),
      'gunluk', (select json_agg(json_build_object('gun', d::date,
          'adet', (select count(*) from profiller where davet_eden is not null and (olusturuldu at time zone 'Europe/Istanbul')::date = d::date)) order by d)
          from generate_series(bas, bugun, interval '1 day') d),
      'en_cok', coalesce((select json_agg(x) from (
          select d.id, d.ad, d.davet_kodu, count(*) adet, count(*) filter (where p.davet_odulu_verildi) odullu
          from profiller p join profiller d on d.id = p.davet_eden group by 1,2,3 order by 4 desc limit 10) x), '[]')
    )
  ) into sonuc;
  return sonuc;
end $$;

-- ---------- YÖNETİCİLER ----------
create or replace function public.yonetim_yoneticiler() returns json
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  return coalesce((select json_agg(json_build_object('id', y.user_id, 'eposta', u.email, 'son_oturum', u.last_sign_in_at, 'rol', y.rol, 'ben', y.user_id = auth.uid()) order by u.email)
    from yoneticiler y left join auth.users u on u.id = y.user_id), '[]');
end $$;

drop function if exists public.yonetim_yonetici_ekle(text);
create or replace function public.yonetim_yonetici_ekle(eposta text, p_rol text default 'tam') returns uuid
language plpgsql security definer set search_path = public, auth as $$
declare u uuid;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  select id into u from auth.users where lower(email) = lower(trim(eposta));
  if u is null then raise exception 'bu e-postayla kayitli hesap yok'; end if;
  if u = auth.uid() then raise exception 'kendi rolunu degistiremezsin'; end if;
  insert into yoneticiler (user_id, rol) values (u, p_rol) on conflict (user_id) do update set rol = excluded.rol;
  perform yonetim_kaydet('yonetici_ekle', u, jsonb_build_object('eposta', eposta, 'rol', p_rol));
  return u;
end $$;

create or replace function public.yonetim_yonetici_cikar(uid uuid) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if uid = auth.uid() then raise exception 'kendini cikaramazsin'; end if;
  delete from yoneticiler where user_id = uid;
  if not found then return false; end if;
  perform yonetim_kaydet('yonetici_cikar', uid, '{}');
  return true;
end $$;


-- ---------- ENGELLEME VE HESAP SİLME ----------
-- Engellenen kullanıcının oturumu yenilenmez (en geç 1 saatte düşer) ve tekrar giriş yapamaz.
create or replace function public.yonetim_engelle(uid uuid, engel boolean, sebep text default '') returns boolean
language plpgsql security definer set search_path = public, auth as $$
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if uid = auth.uid() then raise exception 'kendini engelleyemezsin'; end if;
  update profiller set engelli = engel, engel_sebebi = case when engel then nullif(sebep, '') end where id = uid;
  if not found then raise exception 'kullanici yok'; end if;
  update auth.users set banned_until = case when engel then 'infinity'::timestamptz end where id = uid;
  if engel then delete from auth.sessions where user_id = uid; end if;
  perform yonetim_kaydet(case when engel then 'engelle' else 'engel_kaldir' end, uid, jsonb_build_object('sebep', sebep));
  return engel;
end $$;

-- ---------- SOHBET GEÇMİŞİ ----------
create or replace function public.yonetim_sohbet(uid uuid, p_once timestamptz default null) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  return coalesce((select json_agg(m order by m.olusturuldu) from (
    select id, rol, icerik, olusturuldu from sohbet_mesajlari
    where user_id = uid and (p_once is null or olusturuldu < p_once) order by olusturuldu desc limit 100) m), '[]');
end $$;

-- ---------- KAMPANYA KODLARI ----------
-- tur 'fal': kodu giren kullanıcıya fal_adet kadar hak verir. tur 'indirim': ödemede yuzde kadar indirim.
create table if not exists public.kodlar (
  kod text primary key check (kod = upper(kod) and length(kod) between 3 and 30),
  tur text not null check (tur in ('fal','indirim')),
  fal_adet int not null default 0 check (fal_adet between 0 and 100),
  yuzde int not null default 0 check (yuzde between 0 and 90),
  max_kullanim int check (max_kullanim > 0),
  kullanim int not null default 0,
  bitis timestamptz,
  aktif boolean not null default true,
  aciklama text,
  olusturan uuid references auth.users on delete set null,
  olusturuldu timestamptz not null default now()
);
create table if not exists public.kod_kullanimlari (
  id bigserial primary key,
  kod text not null references public.kodlar on delete cascade,
  user_id uuid references public.profiller(id) on delete set null,
  siparis_no text,
  olusturuldu timestamptz not null default now()
);
create unique index if not exists kod_kullanimlari_tek on public.kod_kullanimlari (kod, user_id);
alter table public.kodlar enable row level security;
alter table public.kod_kullanimlari enable row level security;
drop policy if exists "kodlar yonetici" on public.kodlar;
create policy "kodlar yonetici" on public.kodlar for select using (public.yonetici_mi());
drop policy if exists "kod kullanim yonetici" on public.kod_kullanimlari;
create policy "kod kullanim yonetici" on public.kod_kullanimlari for select using (public.yonetici_mi());

alter table public.odemeler add column if not exists kod text, add column if not exists liste_fiyati numeric(10,2);

create or replace function public.yonetim_kod_kaydet(p_kod text, p_tur text, p_fal int, p_yuzde int, p_max int, p_bitis timestamptz, p_aktif boolean, p_aciklama text) returns text
language plpgsql security definer set search_path = public as $$
declare k text := upper(regexp_replace(coalesce(p_kod,''), '\s', '', 'g'));
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  insert into kodlar (kod, tur, fal_adet, yuzde, max_kullanim, bitis, aktif, aciklama, olusturan)
    values (k, p_tur, coalesce(p_fal,0), coalesce(p_yuzde,0), p_max, p_bitis, coalesce(p_aktif,true), p_aciklama, auth.uid())
  on conflict (kod) do update set tur = excluded.tur, fal_adet = excluded.fal_adet, yuzde = excluded.yuzde,
    max_kullanim = excluded.max_kullanim, bitis = excluded.bitis, aktif = excluded.aktif, aciklama = excluded.aciklama;
  perform yonetim_kaydet('kod', null, jsonb_build_object('kod', k, 'tur', p_tur, 'fal', p_fal, 'yuzde', p_yuzde, 'aktif', p_aktif));
  return k;
end $$;

create or replace function public.yonetim_kod_sil(p_kod text) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  delete from kodlar where kod = p_kod;
  if not found then return false; end if;
  perform yonetim_kaydet('kod_sil', null, jsonb_build_object('kod', p_kod));
  return true;
end $$;

-- Uygulamadan: kodu kontrol eder; 'fal' koduysa hakkı hemen verir, 'indirim' koduysa yüzdeyi döner (ödemede kullanılır).
create or replace function public.kod_kullan(p_kod text) returns json
language plpgsql security definer set search_path = public as $$
declare k kodlar; yeni int; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  select * into k from kodlar where kod = upper(trim(p_kod)) for update;
  if not found or not k.aktif or (k.bitis is not null and k.bitis < now()) then
    return json_build_object('gecerli', false, 'mesaj', 'Bu kod geçerli değil');
  end if;
  if k.max_kullanim is not null and k.kullanim >= k.max_kullanim then
    return json_build_object('gecerli', false, 'mesaj', 'Bu kodun kullanım hakkı doldu');
  end if;
  if exists(select 1 from kod_kullanimlari where kod = k.kod and user_id = uid) then
    return json_build_object('gecerli', false, 'mesaj', 'Bu kodu daha önce kullandın');
  end if;
  if k.tur = 'fal' then
    insert into kod_kullanimlari (kod, user_id) values (k.kod, uid);
    update kodlar set kullanim = kullanim + 1 where kod = k.kod;
    update profiller set fal_hakki = fal_hakki + k.fal_adet where id = uid returning fal_hakki into yeni;
    return json_build_object('gecerli', true, 'tur', 'fal', 'fal_adet', k.fal_adet, 'fal_hakki', yeni, 'mesaj', k.fal_adet || ' fal hakkı hesabına eklendi');
  end if;
  return json_build_object('gecerli', true, 'tur', 'indirim', 'yuzde', k.yuzde, 'kod', k.kod, 'mesaj', '%' || k.yuzde || ' indirim uygulanacak');
end $$;
revoke all on function public.kod_kullan(text) from public, anon;
grant execute on function public.kod_kullan(text) to authenticated;

-- Ödeme tamamlanınca indirim kodunun kullanımı da kaydedilir.
-- odeme_iptal ('iptal' durumu) ve sohbet_mesaj_hakki (mesaj paketleri) sürümlerini kapsar; onlardan sonra çalışmalı.
alter table public.profiller add column if not exists mesaj_hakki int not null default 0 check (mesaj_hakki >= 0);
alter table public.odemeler add column if not exists mesaj int not null default 0;
create or replace function public.odeme_tamamla(siparis text, odeme_no text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o odemeler;
begin
  update odemeler set durum = 'odendi', odendi = now(), shopier_odeme_no = odeme_no
    where siparis_no = siparis and durum in ('bekliyor', 'iptal') returning * into o;
  if not found then return false; end if;
  if o.user_id is not null then
    update profiller set
      fal_hakki = fal_hakki + o.fal,
      mesaj_hakki = mesaj_hakki + o.mesaj,
      sirdas_bitis = case when o.gun > 0 then greatest(coalesce(sirdas_bitis, now()), now()) + make_interval(days => o.gun) else sirdas_bitis end
    where id = o.user_id;
  end if;
  if o.kod is not null then
    insert into kod_kullanimlari (kod, user_id, siparis_no) values (o.kod, o.user_id, o.siparis_no) on conflict do nothing;
    if found then update kodlar set kullanim = kullanim + 1 where kod = o.kod; end if;
  end if;
  return true;
end $$;
revoke all on function public.odeme_tamamla(text, text) from public, anon, authenticated;


create or replace function public.yonetim_mesaj_ver(uid uuid, adet int, sebep text default '') returns int
language plpgsql security definer set search_path = public as $$
declare yeni int;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if adet = 0 or abs(adet) > 10000 then raise exception 'gecersiz adet'; end if;
  update profiller set mesaj_hakki = mesaj_hakki + adet where id = uid and mesaj_hakki + adet >= 0 returning mesaj_hakki into yeni;
  if yeni is null then raise exception 'hak eksiye dusemez'; end if;
  perform yonetim_kaydet('mesaj', uid, jsonb_build_object('adet', adet, 'sebep', sebep, 'yeni', yeni));
  return yeni;
end $$;

-- ---------- BİLDİRİMLER (anında, zamanlanmış, geçmiş) ----------
create table if not exists public.bildirimler (
  id bigserial primary key,
  baslik text not null,
  metin text not null,
  hedef text not null default 'hepsi',
  hedef_uid uuid references public.profiller(id) on delete cascade,
  zaman timestamptz not null default now(),
  durum text not null default 'planli' check (durum in ('planli','gonderildi','iptal')),
  gonderilen int,
  olusturan uuid references auth.users on delete set null,
  olusturuldu timestamptz not null default now(),
  gonderildi timestamptz
);
create index if not exists bildirimler_planli on public.bildirimler (zaman) where durum = 'planli';
alter table public.bildirimler enable row level security;
drop policy if exists "bildirim yonetici okur" on public.bildirimler;
create policy "bildirim yonetici okur" on public.bildirimler for select using (public.yonetici_mi());

create or replace function public.bildirim_tokenlari(hedef text, hedef_uid uuid) returns setof text
language sql stable security definer set search_path = public as $$
  select p.bildirim_token from profiller p
  where p.bildirim_izni and p.bildirim_token is not null and not p.engelli and (
    (hedef = 'kisi' and p.id = hedef_uid)
    or hedef = 'hepsi'
    or (hedef = 'sirdas' and p.sirdas_bitis > now())
    or (hedef = 'sirdas_degil' and (p.sirdas_bitis is null or p.sirdas_bitis <= now()))
    or (hedef = 'pasif' and (p.son_giris is null or p.son_giris < current_date - 7))
    or (hedef = 'hakli' and p.fal_hakki > 0)
    or (hedef = 'odemeyen' and not exists(select 1 from odemeler o where o.user_id = p.id and o.durum = 'odendi')));
$$;
revoke all on function public.bildirim_tokenlari(text, uuid) from public, anon, authenticated;

-- Expo push servisine 100'lük paketler halinde pg_net ile gönderir.
create or replace function public.bildirim_gonder_kayit(p_id bigint) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare b bildirimler; t text[]; i int := 1; n int;
begin
  update bildirimler set durum = 'gonderildi', gonderildi = now() where id = p_id and durum = 'planli' returning * into b;
  if not found then return 0; end if;
  select array_agg(x) into t from bildirim_tokenlari(b.hedef, b.hedef_uid) x;
  n := coalesce(array_length(t, 1), 0);
  while i <= n loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb,
      body := (select jsonb_agg(jsonb_build_object('to', tok, 'title', b.baslik, 'body', b.metin, 'sound', 'default'))
               from unnest(t[i:i+99]) tok));
    i := i + 100;
  end loop;
  update bildirimler set gonderilen = n where id = p_id;
  return n;
end $$;
revoke all on function public.bildirim_gonder_kayit(bigint) from public, anon, authenticated;

create or replace function public.planli_bildirimleri_gonder() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from bildirimler where durum = 'planli' and zaman <= now() order by zaman limit 20 loop
    perform bildirim_gonder_kayit(r.id);
  end loop;
end $$;
revoke all on function public.planli_bildirimleri_gonder() from public, anon, authenticated;

create or replace function public.yonetim_bildirim(p_baslik text, p_metin text, p_hedef text, p_uid uuid default null, p_zaman timestamptz default null) returns json
language plpgsql security definer set search_path = public as $$
declare yeni bigint; n int;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if coalesce(trim(p_baslik),'') = '' or coalesce(trim(p_metin),'') = '' then raise exception 'baslik ve metin gerekli'; end if;
  insert into bildirimler (baslik, metin, hedef, hedef_uid, zaman, olusturan)
    values (trim(p_baslik), trim(p_metin), coalesce(p_hedef,'hepsi'), p_uid, coalesce(p_zaman, now()), auth.uid()) returning id into yeni;
  perform yonetim_kaydet('bildirim', p_uid, jsonb_build_object('id', yeni, 'baslik', p_baslik, 'hedef', p_hedef, 'zaman', p_zaman));
  if p_zaman is null or p_zaman <= now() then
    n := bildirim_gonder_kayit(yeni);
    return json_build_object('id', yeni, 'gonderilen', n, 'planli', false);
  end if;
  return json_build_object('id', yeni, 'gonderilen', 0, 'planli', true);
end $$;

create or replace function public.yonetim_bildirim_iptal(p_id bigint) returns boolean
language plpgsql security definer set search_path = public as $$
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  update bildirimler set durum = 'iptal' where id = p_id and durum = 'planli';
  return found;
end $$;

create or replace function public.yonetim_bildirim_kitle(hedef text default 'hepsi', p_uid uuid default null) returns int
language plpgsql stable security definer set search_path = public as $$
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  return (select count(*) from bildirim_tokenlari(coalesce(hedef, 'hepsi'), p_uid));
end $$;

do $$ begin
  perform cron.unschedule('planli-bildirimler') where exists (select 1 from cron.job where jobname = 'planli-bildirimler');
  perform cron.schedule('planli-bildirimler', '* * * * *', 'select public.planli_bildirimleri_gonder()');
end $$;

-- ---------- ROZETLER ----------
create or replace function public.yonetim_rozetler(son_satis timestamptz default null) returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  return json_build_object(
    'destek', (select count(*) from destek_talepleri where durum = 'acik'),
    'satis', (select count(*) from odemeler where durum = 'odendi' and odendi > coalesce(son_satis, now() - interval '1 day')),
    'son_satis', (select max(odendi) from odemeler where durum = 'odendi'),
    'hatali_fal', (select count(*) from fallar where durum = 'hata' and olusturuldu > now() - interval '1 day'));
end $$;

-- ---------- YETKİLER ----------
do $$ declare f text; begin
  foreach f in array array[
    'yonetim_pano(int)', 'yonetim_kullanicilar(text,text,text,int)', 'yonetim_kullanici(uuid)',
    'yonetim_hak_ver(uuid,int,text)', 'yonetim_sirdas_ver(uuid,int,text)', 'yonetim_fal_iade(uuid,text)',
    'yonetim_odeme_onayla(text,text)', 'yonetim_fallar(text,text,text,int)', 'yonetim_reklam_davet(int)',
    'yonetim_bildirim_kitle(text,uuid)', 'yonetim_engelle(uuid,boolean,text)', 'yonetim_sohbet(uuid,timestamptz)', 'yonetim_kod_kaydet(text,text,int,int,int,timestamptz,boolean,text)', 'yonetim_kod_sil(text)', 'yonetim_bildirim(text,text,text,uuid,timestamptz)', 'yonetim_bildirim_iptal(bigint)', 'yonetim_rozetler(timestamptz)', 'yonetim_mesaj_ver(uuid,int,text)', 'yonetim_yoneticiler()', 'yonetim_yonetici_ekle(text,text)', 'yonetim_yonetici_cikar(uuid)'
  ] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
