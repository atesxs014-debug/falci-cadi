-- Güvenlik sıkılaştırmaları (ilk incelemeden sonra)

-- 1) Dosya sınırları: fotoğraf en fazla 8 MB ve yalnızca resim; ses en fazla 20 MB.
update storage.buckets set file_size_limit = 8388608, allowed_mime_types = array['image/jpeg','image/png','image/webp'] where id = 'fotograflar';
update storage.buckets set file_size_limit = 20971520, allowed_mime_types = array['audio/mpeg'] where id = 'sesler';

-- 2) Siparişte ürün içeriği sabitlenir: ödeme sırasında fiyat/hak değişse bile alıcı aldığını alır.
alter table public.odemeler add column fal int not null default 0, add column gun int not null default 0;

-- 3) Ödemeyi tek işlemde (atomik) tamamlar: durum, fal hakkı ve Sırdaş süresi birlikte değişir.
create or replace function public.odeme_tamamla(siparis text, odeme_no text) returns boolean
language plpgsql security definer set search_path = public as $$
declare o odemeler;
begin
  update odemeler set durum = 'odendi', odendi = now(), shopier_odeme_no = odeme_no
    where siparis_no = siparis and durum = 'bekliyor' returning * into o;
  if not found then return false; end if;
  if o.user_id is not null then
    update profiller set
      fal_hakki = fal_hakki + o.fal,
      sirdas_bitis = case when o.gun > 0 then greatest(coalesce(sirdas_bitis, now()), now()) + make_interval(days => o.gun) else sirdas_bitis end
    where id = o.user_id;
  end if;
  return true;
end $$;
revoke all on function public.odeme_tamamla(text, text) from public, anon, authenticated;

-- 4) Hesabını silip yeniden açanlar hoş geldin hediyesini ve davet ödülünü tekrar alamaz.
create table public.hediye_kimlikleri (ozet text primary key, olusturuldu timestamptz not null default now());
alter table public.hediye_kimlikleri enable row level security; -- kimse okuyamaz, yalnızca tetikleyici yazar
alter table public.profiller add column tekrar_kayit boolean not null default false;

create or replace function public.yeni_kullanici() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare kimlik text := lower(coalesce(nullif(new.phone, ''), nullif(new.email, ''), ''));
        ozet_ text;
        tekrar boolean := false;
begin
  if kimlik <> '' then
    ozet_ := encode(digest('cf-hediye:' || kimlik, 'sha256'), 'hex');
    insert into hediye_kimlikleri (ozet) values (ozet_) on conflict do nothing;
    tekrar := not found;
  end if;
  insert into public.profiller (id, fal_hakki, tekrar_kayit)
    values (new.id, case when tekrar then 0 else 1 end, tekrar) on conflict do nothing;
  return new;
end $$;

-- 5) Davet kodu yalnızca yeni hesaplarda (ilk 7 gün, henüz fal baktırmamışken) ve karşılıklı olmadan kullanılabilir.
create or replace function public.davet_kodu_kullan(kod text) returns boolean
language plpgsql security definer set search_path = public as $$
declare davetci profiller; ben profiller;
begin
  select * into ben from profiller where id = auth.uid();
  if ben.id is null or ben.tekrar_kayit or ben.davet_eden is not null
     or ben.olusturuldu < now() - interval '7 days'
     or exists (select 1 from fallar where user_id = ben.id) then return false; end if;
  select * into davetci from profiller where davet_kodu = upper(trim(kod));
  if davetci.id is null or davetci.id = ben.id or davetci.davet_eden = ben.id then return false; end if;
  update profiller set davet_eden = davetci.id where id = ben.id and davet_eden is null;
  return found;
end $$;

-- 6) Ödeme/hak kuralları için yeni ayarlar
update public.ayarlar set deger = deger || '{"max_odul": 20}'::jsonb where anahtar = 'davet';
update public.ayarlar set deger = deger || '{"sirdas_gunluk_sinir": 200}'::jsonb where anahtar = 'sohbet';

-- 7) Kullanıcı destek talebinde durum/yanıt alanlarını kendisi dolduramaz.
drop policy "destek ekle" on public.destek_talepleri;
create policy "destek ekle" on public.destek_talepleri for insert
  with check (user_id = auth.uid() and durum = 'acik' and yanit is null);
