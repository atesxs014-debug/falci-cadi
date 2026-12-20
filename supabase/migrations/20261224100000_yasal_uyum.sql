-- Yasal uyum (20 Ara 2026)
--  1) Ödeme öncesi ön bilgilendirme ve mesafeli satış sözleşmesi onayı siparişe kaydedilir
--     (Mesafeli Sözleşmeler Yönetmeliği m.5-6: ispat yükü satıcıdadır).
--  2) İndirimde üstü çizili "önceki fiyat", indirimden önceki 30 günde uygulanan EN DÜŞÜK fiyattır
--     (Fiyat Etiketi Yönetmeliği m.11, 1 Mart 2022). Panelde ne yazılırsa yazılsın veritabanı bunu uygular;
--     bu yüzden fiyat geçmişi tutulur.
--  3) Kişiselleştirilmiş reklam yalnızca kullanıcının ayrı ve isteğe bağlı izniyle (KVKK m.5/1 açık rıza).
--     Kampanya bildirimi izni bildirim_tercihleri migration'ındadır (bildirim_kampanya).

-- ---------- 1) Sipariş onay kayıtları ----------
alter table public.odemeler
  add column if not exists on_bilgi_onay_at timestamptz,   -- ön bilgilendirme formu + sözleşme onay anı
  add column if not exists sozlesme_surumu text,           -- onaylanan metnin sürümü (ör. 2026-12-20)
  add column if not exists anlik_ifa_onay boolean;         -- dijital üründe "hemen ifa, cayma yok" onayı

-- ---------- 2) Fiyat geçmişi ve 30 gün kuralı ----------
create table if not exists public.mistik_fiyat_gecmisi (
  id bigserial primary key,
  urun_id bigint not null references public.mistik_urunler(id) on delete cascade,
  fiyat numeric(10,2) not null,
  baslangic timestamptz not null default now()
);
create index if not exists mistik_fiyat_gecmisi_urun on public.mistik_fiyat_gecmisi (urun_id, baslangic);
alter table public.mistik_fiyat_gecmisi enable row level security;
drop policy if exists "fiyat gecmisi yonetici" on public.mistik_fiyat_gecmisi;
create policy "fiyat gecmisi yonetici" on public.mistik_fiyat_gecmisi for select to authenticated using (public.yonetici_mi());

-- Mevcut ürünlerin bugünkü fiyatı geçmişin ilk satırı olur.
insert into public.mistik_fiyat_gecmisi (urun_id, fiyat, baslangic)
select u.id, u.fiyat, u.olusturuldu from public.mistik_urunler u
where not exists (select 1 from public.mistik_fiyat_gecmisi g where g.urun_id = u.id);

/** p_ref anından önceki 30 günde geçerli olmuş fiyatların en düşüğü (p_ref anında başlayan fiyat hariç). */
create or replace function public.mistik_otuz_gun_en_dusuk(p_urun bigint, p_ref timestamptz) returns numeric
language sql stable security definer set search_path = public as $$
  select min(fiyat) from (
    select fiyat, baslangic, lead(baslangic) over (order by baslangic, id) as bitis
    from mistik_fiyat_gecmisi where urun_id = p_urun and baslangic < p_ref
  ) g
  where coalesce(g.bitis, p_ref) > p_ref - interval '30 days';
$$;
revoke all on function public.mistik_otuz_gun_en_dusuk(bigint, timestamptz) from public, anon, authenticated;

create or replace function public.mistik_eski_fiyat_duzelt() returns trigger
language plpgsql security definer set search_path = public as $$
declare ref timestamptz; en_dusuk numeric;
begin
  if new.eski_fiyat is null then return new; end if;
  if tg_op = 'INSERT' then new.eski_fiyat := null; return new; end if; -- yeni üründe önceki fiyat yok
  if new.fiyat is distinct from old.fiyat then ref := now();
  else ref := coalesce((select max(baslangic) from mistik_fiyat_gecmisi where urun_id = new.id), now());
  end if;
  en_dusuk := mistik_otuz_gun_en_dusuk(new.id, ref);
  -- İndirim yalnızca son 30 günün en düşük fiyatından gerçekten düşükse gösterilir, önceki fiyat da odur.
  new.eski_fiyat := case when en_dusuk is not null and en_dusuk > new.fiyat then en_dusuk else null end;
  return new;
end $$;
drop trigger if exists mistik_eski_fiyat_duzelt on public.mistik_urunler;
create trigger mistik_eski_fiyat_duzelt before insert or update on public.mistik_urunler
  for each row execute function public.mistik_eski_fiyat_duzelt();

create or replace function public.mistik_fiyat_kaydet() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.fiyat is distinct from old.fiyat then
    insert into mistik_fiyat_gecmisi (urun_id, fiyat) values (new.id, new.fiyat);
  end if;
  return null;
end $$;
drop trigger if exists mistik_fiyat_kaydet on public.mistik_urunler;
create trigger mistik_fiyat_kaydet after insert or update of fiyat on public.mistik_urunler
  for each row execute function public.mistik_fiyat_kaydet();

-- Mevcut üstü çizili fiyatları kurala göre düzelt (tetikleyici hesaplar).
update public.mistik_urunler set eski_fiyat = eski_fiyat where eski_fiyat is not null;

-- ---------- 3) Kişiselleştirilmiş reklam izni ----------
alter table public.profiller
  add column if not exists kisisel_reklam_izni boolean not null default false,
  add column if not exists kisisel_reklam_at timestamptz;
grant update (kisisel_reklam_izni, kisisel_reklam_at) on public.profiller to authenticated;
