-- Cadı Mağazası: fiziksel ürün mağazasını gerçek bir mağaza gibi gösterebilmek için ek alanlar.
--  * kategori: uygulamada filtre olarak görünür (ör. Tütsü, Tarot, Taş, Mum)
--  * eski_fiyat: üstü çizili "önceki fiyat"; doluysa ve fiyattan büyükse indirim rozeti çıkar
--  * gorseller: ana görselin ardından gösterilen ek fotoğraflar (https adresleri)
-- Uygulama ve panel bu alanlar yokken de çalışır; migration kurulunca özellikler açılır.
alter table public.mistik_urunler
  add column if not exists kategori text check (kategori is null or length(kategori) between 2 and 40),
  add column if not exists eski_fiyat numeric(10,2) check (eski_fiyat is null or eski_fiyat >= 1),
  add column if not exists gorseller text[] not null default '{}';
create index if not exists mistik_urunler_kategori on public.mistik_urunler (kategori) where aktif;
