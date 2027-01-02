-- Sırdaş üyeliği yalnızca kartla yüklenen Altınla alınır (sınırsız sohbet, reklam Altınıyla alınınca zarar ettiriyordu).
-- altin_kart: bakiyenin kartla yüklenen kısmı. Harcamada önce kazanılan Altın düşer, kartla yüklenen en sona kalır.
alter table public.profiller add column if not exists altin_kart int not null default 0;
alter table public.odemeler add column if not exists altin_indirim_kart int not null default 0;

create or replace function public.altin_kart_sinirla() returns trigger
language plpgsql set search_path = public as $$
begin
  new.altin_kart := greatest(0, least(new.altin_kart, new.altin));
  return new;
end $$;
revoke all on function public.altin_kart_sinirla() from public, anon, authenticated;
drop trigger if exists altin_kart_sinirla on public.profiller;
create trigger altin_kart_sinirla before insert or update of altin, altin_kart on public.profiller
  for each row execute function public.altin_kart_sinirla();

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
      altin_kart = altin_kart + o.altin,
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

create or replace function public.magaza_al(p_urun text) returns json
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  u jsonb := (select deger -> p_urun from ayarlar where anahtar = 'urunler');
  bedel int; yeni int; p profiller; sirdas boolean;
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  if u is null or p_urun like 'altin\_%' then
    return json_build_object('basarili', false, 'mesaj', 'Ürün bulunamadı');
  end if;
  bedel := ceil((u->>'fiyat')::numeric)::int;
  if bedel is null or bedel <= 0 then return json_build_object('basarili', false, 'mesaj', 'Ürün bulunamadı'); end if;

  -- Sırdaş yalnızca kartla yüklenen Altınla alınır; reklam, görev, davet ya da hediye Altını sayılmaz.
  sirdas := coalesce((u->>'gun')::int, 0) > 0;
  if sirdas and (select altin_kart from profiller where id = uid) < bedel then
    return json_build_object('basarili', false, 'kart_gerek', true, 'mesaj', 'Sırdaş üyeliği, kazanılan ya da hediye Altınla alınamaz.',
      'kart_altin', (select altin_kart from profiller where id = uid), 'bedel', bedel);
  end if;

  update profiller set altin = altin - bedel, altin_kart = case when sirdas then altin_kart - bedel else altin_kart end
    where id = uid and altin >= bedel and (not sirdas or altin_kart >= bedel) and not engelli returning altin into yeni;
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

create or replace function public.mistik_odeme_tetik() returns trigger
language plpgsql security definer set search_path = public as $$
declare yeni int; kart_once int; kart_sonra int; dus int; eski_aktif boolean; yeni_aktif boolean;
begin
  if new.mistik_urun_id is null and coalesce(new.altin_indirim, 0) = 0 then return new; end if;

  if tg_op = 'INSERT' then
    if new.altin_indirim > 0 and new.user_id is not null then
      select altin_kart into kart_once from profiller where id = new.user_id for update;
      update profiller set altin = altin - new.altin_indirim
        where id = new.user_id and altin >= new.altin_indirim returning altin, altin_kart into yeni, kart_sonra;
      if yeni is null then raise exception 'altin yetersiz'; end if;
      new.altin_indirim_kart := kart_once - kart_sonra;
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
      update profiller set altin = altin + new.altin_indirim, altin_kart = altin_kart + new.altin_indirim_kart where id = new.user_id returning altin into yeni;
      if yeni is not null then
        insert into altin_hareketleri (user_id, miktar, bakiye, tur, urun, aciklama)
          values (new.user_id, new.altin_indirim, yeni, 'iade', new.urun, 'Ödenmeyen sipariş, Altın iadesi · ' || new.siparis_no);
      end if;
    elsif yeni_aktif and not eski_aktif then
      select least(altin, new.altin_indirim), altin_kart into dus, kart_once from profiller where id = new.user_id for update;
      new.altin_indirim_kart := 0;
      if coalesce(dus, 0) > 0 then
        update profiller set altin = altin - dus where id = new.user_id returning altin, altin_kart into yeni, kart_sonra;
        new.altin_indirim_kart := kart_once - kart_sonra;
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
