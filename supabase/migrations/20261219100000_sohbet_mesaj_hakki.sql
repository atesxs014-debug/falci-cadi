-- Cadıyla sohbet: mesajlar satın alınır ya da ödüllü reklamla kazanılır.
alter table public.profiller add column if not exists mesaj_hakki int not null default 0 check (mesaj_hakki >= 0);
alter table public.odemeler add column if not exists mesaj int not null default 0;
alter table public.reklam_izlemeleri add column if not exists amac text not null default 'fal' check (amac in ('fal', 'sohbet'));

-- Mesaj paketleri ve sohbet kuralları (yönetim panelinden değişir).
update public.ayarlar set deger = deger || '{
  "mesaj_10":  {"ad":"10 Mesaj",  "mesaj":10,  "fiyat":29},
  "mesaj_30":  {"ad":"30 Mesaj",  "mesaj":30,  "fiyat":69},
  "mesaj_100": {"ad":"100 Mesaj", "mesaj":100, "fiyat":179}
}'::jsonb where anahtar = 'urunler';
update public.ayarlar set deger = deger || '{"gunluk_ucretsiz_mesaj":0, "reklam_mesaj":3, "gunluk_reklam_siniri":10}'::jsonb where anahtar = 'sohbet';

-- Ödeme onayı artık mesaj hakkı da tanımlar.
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
  return true;
end $$;
revoke all on function public.odeme_tamamla(text, text) from public, anon, authenticated;

-- Sohbet için izlenen reklamın ödülü: aynı işlem iki kez sayılmaz, günlük sınır aşılmaz.
create or replace function public.sohbet_reklam_odulu(uid uuid, islem text) returns int
language plpgsql security definer set search_path = public as $$
declare
  kural jsonb := (select deger from ayarlar where anahtar = 'sohbet');
  adet int := coalesce((kural->>'reklam_mesaj')::int, 3);
  sinir int := coalesce((kural->>'gunluk_reklam_siniri')::int, 10);
  yeni int;
begin
  if (select count(*) from reklam_izlemeleri where user_id = uid and amac = 'sohbet' and olusturuldu > now() - interval '24 hours') >= sinir then
    return -1;
  end if;
  insert into reklam_izlemeleri (user_id, islem_no, amac, kullanildi) values (uid, islem, 'sohbet', true)
    on conflict (islem_no) do nothing;
  if not found then return null; end if;
  update profiller set mesaj_hakki = mesaj_hakki + adet where id = uid returning mesaj_hakki into yeni;
  return yeni;
end $$;
revoke all on function public.sohbet_reklam_odulu(uuid, text) from public, anon, authenticated;

-- Bir mesaj hakkı düşer; hakkı yoksa null döner.
create or replace function public.mesaj_harca(uid uuid) returns int
language sql security definer set search_path = public as $$
  update profiller set mesaj_hakki = mesaj_hakki - 1 where id = uid and mesaj_hakki > 0 returning mesaj_hakki;
$$;
revoke all on function public.mesaj_harca(uuid) from public, anon, authenticated;

-- Cevap üretilemezse harcanan mesaj geri verilir.
create or replace function public.mesaj_iade(uid uuid) returns int
language sql security definer set search_path = public as $$
  update profiller set mesaj_hakki = mesaj_hakki + 1 where id = uid returning mesaj_hakki;
$$;
revoke all on function public.mesaj_iade(uuid) from public, anon, authenticated;
