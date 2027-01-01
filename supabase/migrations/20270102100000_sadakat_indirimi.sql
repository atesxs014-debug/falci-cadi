-- Alana indirim: müşterinin KENDİ aldığı ürün sayısına göre. 5 ürün alan sonraki bir üründe %10, 10 ürün alan
-- sonraki bir üründe %20 indirim hakkı kazanır; 10'dan sonra sayım baştan başlar (15'te %10, 20'de %20…).
-- Başkasına satış ya da üye getirme yoktur. Sayılar panelden değişir (Cadı Mağazası > Ürünler ve Ayar).
insert into public.ayarlar (anahtar, deger) values ('sadakat', '{"acik": true, "adet1": 5, "yuzde1": 10, "adet2": 10, "yuzde2": 20}')
  on conflict (anahtar) do nothing;

alter table public.odemeler
  add column if not exists sadakat_kademe int check (sadakat_kademe in (1, 2)),
  add column if not exists sadakat_indirim numeric(10,2) not null default 0 check (sadakat_indirim >= 0);

-- Siparişlerden hesaplanır: iade edilen ürün sayılmaz; ödenmeyen ya da iade edilen indirimli siparişin hakkı geri gelir.
create or replace function public.sadakat_hesap(uid uuid) returns table (alinan int, hak1 int, hak2 int)
language sql stable security definer set search_path = public as $$
  with d as (select coalesce((select deger from ayarlar where anahtar = 'sadakat'), '{}') d),
  a as (select greatest(coalesce((d->>'adet1')::int, 5), 1) a1, greatest(coalesce((d->>'adet2')::int, 10), 2) a2 from d),
  o as (select count(*) filter (where durum = 'odendi')::int n,
               count(*) filter (where sadakat_kademe = 1)::int k1, count(*) filter (where sadakat_kademe = 2)::int k2
        from odemeler where user_id = uid and mistik_urun_id is not null and durum in ('bekliyor', 'odendi') and kargo_durum is distinct from 'iade')
  select o.n, greatest((o.n + a.a2 - a.a1) / a.a2 - o.k1, 0), greatest(o.n / a.a2 - o.k2, 0) from o, a;
$$;
revoke all on function public.sadakat_hesap(uuid) from public, anon, authenticated;
grant execute on function public.sadakat_hesap(uuid) to service_role;

-- Son kontrol: hakkı olmadan (ya da aynı hakla iki kez) indirimli sipariş açılamaz.
create or replace function public.sadakat_siparis_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare h record;
begin
  perform 1 from profiller where id = new.user_id for update;
  select * into h from sadakat_hesap(new.user_id);
  if new.sadakat_kademe is null or new.mistik_urun_id is null
     or (case new.sadakat_kademe when 1 then h.hak1 else h.hak2 end) < 1 then raise exception 'sadakat hakki yok'; end if;
  return new;
end $$;
revoke all on function public.sadakat_siparis_tetik() from public, anon, authenticated;
drop trigger if exists sadakat_siparis on public.odemeler;
create trigger sadakat_siparis before insert on public.odemeler
  for each row when (new.sadakat_kademe is not null or new.sadakat_indirim > 0) execute function public.sadakat_siparis_tetik();

create or replace function public.sadakat_durumu() returns json
language plpgsql stable security definer set search_path = public as $$
declare uid uuid := auth.uid(); h record;
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  select * into h from sadakat_hesap(uid);
  return coalesce((select deger from ayarlar where anahtar = 'sadakat'), '{"acik": false, "adet1": 5, "yuzde1": 10, "adet2": 10, "yuzde2": 20}')
    || jsonb_build_object('alinan', h.alinan, 'hak1', h.hak1, 'hak2', h.hak2);
end $$;
revoke all on function public.sadakat_durumu() from public, anon;
grant execute on function public.sadakat_durumu() to authenticated;
