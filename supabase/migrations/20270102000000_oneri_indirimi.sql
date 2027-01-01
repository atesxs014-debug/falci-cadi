-- Öneri indirimi: kullanıcı Cadı Mağazası ürününü kendi koduyla önerir; kodla alınan her 10 üründe (ayarlanır)
-- kendi alışverişinde bir kez kullanacağı %10 (ayarlanır) indirim hakkı kazanır.
--
-- Bilerek TEK KADEMELİ: kazanç yalnızca kişinin kendi koduyla yapılan gerçek ürün satışından gelir.
--  * üye getirmeye ödül, katılım ücreti, zorunlu alım ve alt ekibin satışından kazanç YOKTUR
--    (6502 s. Kanun m.80 piramit satışı yasaklar),
--  * para / komisyon ödenmez, yalnızca kendi alışverişinde indirim verilir.
-- Yine de 6502 m.47/A ve Doğrudan Satışlar Hakkında Yönetmelik (RG 8.8.2025/32980) kapsamına girip girmediği
-- netleşene kadar varsayılan KAPALI kurulur; panelden (Cadı Mağazası > Öneri Satışları) açılır.

insert into public.ayarlar (anahtar, deger) values ('oneri', '{"acik": false, "adet": 10, "yuzde": 10}')
  on conflict (anahtar) do nothing;

-- oneren_id bilerek auth.users'a bağlanır: profiller'e ikinci bir bağ eklemek panel ve uygulamadaki
-- odemeler → profiller(ad) sorgularını belirsizleştirip bozar.
alter table public.odemeler
  add column if not exists oneren_id uuid references auth.users(id) on delete set null,
  add column if not exists oneri_indirim numeric(10,2) not null default 0 check (oneri_indirim >= 0);
create index if not exists odemeler_oneren on public.odemeler (oneren_id) where oneren_id is not null;
create index if not exists odemeler_oneri_indirim on public.odemeler (user_id) where oneri_indirim > 0;

-- Kişinin öneri hesabı. Kayıt tutulmaz, siparişlerden hesaplanır: iade edilen ürün sayılmaz,
-- iade edilen ya da ödenmeyen indirimli siparişin hakkı kendiliğinden geri gelir.
create or replace function public.oneri_hesap(uid uuid) returns table (satis int, iade int, kullanilan int, hak int)
language sql stable security definer set search_path = public as $$
  with a as (select greatest(coalesce((select (deger->>'adet')::int from ayarlar where anahtar = 'oneri'), 10), 1) adet),
  s as (select count(*) filter (where kargo_durum is distinct from 'iade')::int satis,
               count(*) filter (where kargo_durum = 'iade')::int iade
        from odemeler where oneren_id = uid and mistik_urun_id is not null and durum = 'odendi'),
  k as (select count(*)::int kullanilan from odemeler
        where user_id = uid and oneri_indirim > 0 and durum in ('bekliyor', 'odendi') and kargo_durum is distinct from 'iade')
  select s.satis, s.iade, k.kullanilan, greatest(s.satis / a.adet - k.kullanilan, 0) from s, k, a;
$$;
revoke all on function public.oneri_hesap(uuid) from public, anon, authenticated;
grant execute on function public.oneri_hesap(uuid) to service_role;

-- Son kontrol veritabanında: kişi kendi koduyla alamaz; hakkı olmadan indirim kullanamaz (aynı anda iki sipariş dahil).
create or replace function public.oneri_siparis_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.oneren_id is not null and (new.oneren_id = new.user_id or new.mistik_urun_id is null) then new.oneren_id := null; end if;
  if new.oneri_indirim > 0 then
    perform 1 from profiller where id = new.user_id for update;
    if coalesce((select hak from oneri_hesap(new.user_id)), 0) < 1 then raise exception 'oneri hakki yok'; end if;
  end if;
  return new;
end $$;
revoke all on function public.oneri_siparis_tetik() from public, anon, authenticated;
drop trigger if exists oneri_siparis on public.odemeler;
create trigger oneri_siparis before insert on public.odemeler
  for each row when (new.oneren_id is not null or new.oneri_indirim > 0) execute function public.oneri_siparis_tetik();

-- Uygulama: kendi kodum, kaç ürün satıldı, kaç indirim hakkım var. Kimin aldığı gösterilmez.
create or replace function public.oneri_durumu() returns json
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); a jsonb := (select deger from ayarlar where anahtar = 'oneri'); h record;
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  select * into h from oneri_hesap(uid);
  return json_build_object('acik', coalesce((a->>'acik')::boolean, false), 'adet', greatest(coalesce((a->>'adet')::int, 10), 1),
    'yuzde', coalesce((a->>'yuzde')::int, 10), 'kod', (select davet_kodu from profiller where id = uid),
    'satis', h.satis, 'kullanilan', h.kullanilan, 'hak', h.hak);
end $$;
revoke all on function public.oneri_durumu() from public, anon;
grant execute on function public.oneri_durumu() to authenticated;

-- Panel: ayar değişikliği kayda geçer.
create or replace function public.yonetim_oneri_ayar(p_acik boolean, p_adet int, p_yuzde int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if p_acik is null or p_adet is null or p_yuzde is null or p_adet not between 1 and 1000 or p_yuzde not between 1 and 50 then raise exception 'gecersiz deger'; end if;
  insert into ayarlar (anahtar, deger, guncellendi) values ('oneri', jsonb_build_object('acik', p_acik, 'adet', p_adet, 'yuzde', p_yuzde), now())
    on conflict (anahtar) do update set deger = excluded.deger, guncellendi = now();
  perform yonetim_kaydet('oneri_ayar', null, jsonb_build_object('acik', p_acik, 'adet', p_adet, 'yuzde', p_yuzde));
end $$;
revoke all on function public.yonetim_oneri_ayar(boolean, int, int) from public, anon;
grant execute on function public.yonetim_oneri_ayar(boolean, int, int) to authenticated;

-- Panel: önerenler listesi.
create or replace function public.yonetim_oneri() returns json
language plpgsql stable security definer set search_path = public as $$
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  return json_build_object(
    'ayar', (select deger from ayarlar where anahtar = 'oneri'),
    'satis', (select count(*) from odemeler where oneren_id is not null and durum = 'odendi' and kargo_durum is distinct from 'iade'),
    'indirim', (select coalesce(sum(oneri_indirim), 0) from odemeler where oneri_indirim > 0 and durum = 'odendi' and kargo_durum is distinct from 'iade'),
    'kisiler', coalesce((select json_agg(x order by x.satis desc, x.id) from (
      select p.id, p.ad, p.davet_kodu, h.satis, h.iade, h.kullanilan, h.hak
      from (select distinct oneren_id from odemeler where oneren_id is not null and durum = 'odendi') o
      join profiller p on p.id = o.oneren_id cross join lateral oneri_hesap(p.id) h
      order by h.satis desc, p.id limit 100) x), '[]'));
end $$;
revoke all on function public.yonetim_oneri() from public, anon;
grant execute on function public.yonetim_oneri() to authenticated;
