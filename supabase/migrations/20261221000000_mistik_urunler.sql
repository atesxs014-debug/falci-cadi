-- Fiziksel mistik ürünler (tütsü, tarot destesi, taş…). Ödeme Shopier'de kartla alınır; kullanıcı Altınını
-- yalnızca indirim olarak kullanabilir (varsayılan: ürün fiyatının en fazla %20'si, 1 Altın = 1 ₺).
-- Altın nakde çevrilmez. Kargo fiyata dahildir. Teslimat adresini Shopier ödeme sayfası toplar.

create table if not exists public.mistik_urunler (
  id bigserial primary key,
  ad text not null check (length(ad) between 2 and 120),
  aciklama text,
  fiyat numeric(10,2) not null check (fiyat >= 1),
  gorsel text,                 -- https adresi (Shopier ürün görseli olarak da gönderilir)
  stok int check (stok is null or stok >= 0), -- boş = stok takibi yok
  aktif boolean not null default true,
  sira int not null default 0,
  olusturuldu timestamptz not null default now()
);
alter table public.mistik_urunler enable row level security;
drop policy if exists "mistik urun okur" on public.mistik_urunler;
create policy "mistik urun okur" on public.mistik_urunler for select using (aktif or public.yonetici_mi());
drop policy if exists "mistik urun yonet" on public.mistik_urunler;
create policy "mistik urun yonet" on public.mistik_urunler for all to authenticated using (public.tam_yetkili()) with check (public.tam_yetkili());

-- Sipariş bilgileri ödeme kaydında tutulur (urun = 'mistik_<id>').
alter table public.odemeler
  add column if not exists mistik_urun_id bigint references public.mistik_urunler(id) on delete set null,
  add column if not exists altin_indirim int not null default 0 check (altin_indirim >= 0),
  add column if not exists teslimat jsonb,            -- Shopier siparişindeki alıcı / adres bilgisi
  add column if not exists kargo_durum text check (kargo_durum in ('hazirlaniyor', 'kargoda', 'teslim', 'iade')),
  add column if not exists kargo_firma text,
  add column if not exists kargo_takip text;
create index if not exists odemeler_mistik on public.odemeler (olusturuldu desc) where mistik_urun_id is not null;

insert into public.ayarlar (anahtar, deger) values ('mistik', '{"altin_max_yuzde": 20, "acik": true}')
  on conflict (anahtar) do nothing;

alter table public.altin_hareketleri drop constraint if exists altin_hareketleri_tur_check;
alter table public.altin_hareketleri add constraint altin_hareketleri_tur_check
  check (tur in ('yukleme', 'harcama', 'yonetici', 'iade', 'kazanc', 'indirim'));

-- Altın indirimi ödeme kaydıyla birlikte yaşar:
--  * sipariş açılınca (bekliyor) Altın düşer; yetmezse sipariş hiç açılmaz,
--  * ödeme iptal / başarısız olursa Altın geri yüklenir,
--  * iptal edilmiş sipariş sonradan ödenirse (geç gelen bildirim) Altın yeniden düşer (bakiye kadar),
--  * ödeme onaylanınca stok bir azalır ve kargo durumu "hazırlanıyor" olur.
create or replace function public.mistik_odeme_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare yeni int; dus int; eski_aktif boolean; yeni_aktif boolean;
begin
  if new.mistik_urun_id is null and coalesce(new.altin_indirim, 0) = 0 then return new; end if;

  if tg_op = 'INSERT' then
    if new.altin_indirim > 0 and new.user_id is not null then
      update profiller set altin = altin - new.altin_indirim
        where id = new.user_id and altin >= new.altin_indirim returning altin into yeni;
      if yeni is null then raise exception 'altin yetersiz'; end if;
      insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama)
        values (new.user_id, -new.altin_indirim, yeni, 'indirim', new.urun, 'Ürün indirimi · ' || new.siparis_no);
    end if;
    return new;
  end if;

  if new.durum = old.durum then return new; end if;
  eski_aktif := old.durum in ('bekliyor', 'odendi');
  yeni_aktif := new.durum in ('bekliyor', 'odendi');

  if new.altin_indirim > 0 and new.user_id is not null then
    if eski_aktif and not yeni_aktif then
      update profiller set altin = altin + new.altin_indirim where id = new.user_id returning altin into yeni;
      if yeni is not null then
        insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama)
          values (new.user_id, new.altin_indirim, yeni, 'iade', new.urun, 'Ödenmeyen sipariş, Altın iadesi · ' || new.siparis_no);
      end if;
    elsif yeni_aktif and not eski_aktif then
      select least(altin, new.altin_indirim) into dus from profiller where id = new.user_id;
      if coalesce(dus, 0) > 0 then
        update profiller set altin = altin - dus where id = new.user_id returning altin into yeni;
        insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama)
          values (new.user_id, -dus, yeni, 'indirim', new.urun, 'Ürün indirimi · ' || new.siparis_no);
      end if;
    end if;
  end if;

  if new.durum = 'odendi' and new.mistik_urun_id is not null then
    update mistik_urunler set stok = greatest(stok - 1, 0) where id = new.mistik_urun_id and stok is not null;
    new.kargo_durum := coalesce(new.kargo_durum, 'hazirlaniyor');
  end if;
  return new;
end $$;
revoke all on function public.mistik_odeme_tetik() from public, anon, authenticated;
drop trigger if exists mistik_odeme on public.odemeler;
create trigger mistik_odeme before insert or update of durum on public.odemeler
  for each row execute function public.mistik_odeme_tetik();

-- Panel: kargo bilgisi girer. Kargoya verilince kullanıcıya bildirim gitmesi uygulama tarafında takip edilir.
create or replace function public.yonetim_siparis_kargo(p_siparis text, p_durum text, p_firma text default null, p_takip text default null)
returns void language plpgsql security definer set search_path = public as $$
declare o odemeler;
begin
  if not tam_yetkili() then raise exception 'yetkisiz'; end if;
  if p_durum not in ('hazirlaniyor', 'kargoda', 'teslim', 'iade') then raise exception 'gecersiz durum'; end if;
  update odemeler set kargo_durum = p_durum, kargo_firma = nullif(trim(p_firma), ''), kargo_takip = nullif(trim(p_takip), '')
    where siparis_no = p_siparis and mistik_urun_id is not null and durum = 'odendi' returning * into o;
  if not found then raise exception 'siparis bulunamadi'; end if;
  perform yonetim_kaydet('kargo', o.user_id, jsonb_build_object('siparis', p_siparis, 'durum', p_durum, 'takip', p_takip));
end $$;
revoke all on function public.yonetim_siparis_kargo(text, text, text, text) from public, anon;
grant execute on function public.yonetim_siparis_kargo(text, text, text, text) to authenticated;
