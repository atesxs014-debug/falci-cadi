-- 22 Ara 2026 sistem testi düzeltmeleri.

-- 1) Girişsiz kullanıcı "ayarlar"ı okuyamıyordu: ALL politikası SELECT'te de çalışıp anon'un yetkisi olmayan
--    tam_yetkili()'yi çağırıyordu (42501). Yazma politikaları ayrı ve yalnız girişli kullanıcı için.
drop policy if exists "ayarlar yonetici yazar" on public.ayarlar;
drop policy if exists "ayarlar yonetici ekler" on public.ayarlar;
drop policy if exists "ayarlar yonetici degistirir" on public.ayarlar;
drop policy if exists "ayarlar yonetici siler" on public.ayarlar;
create policy "ayarlar yonetici ekler" on public.ayarlar for insert to authenticated with check (public.tam_yetkili());
create policy "ayarlar yonetici degistirir" on public.ayarlar for update to authenticated using (public.tam_yetkili()) with check (public.tam_yetkili());
create policy "ayarlar yonetici siler" on public.ayarlar for delete to authenticated using (public.tam_yetkili());

-- 2) Reklamla alınan fal üretilemezse izlenen reklamlar da geri verilir
--    (bekleme süresini fal-olustur geri alıyor; reklamlar "kullanıldı" kalıyordu).
create or replace function public.reklam_fali_iade() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update reklam_izlemeleri set kullanildi = false where id in (
    select id from reklam_izlemeleri
    where user_id = new.user_id and amac = 'fal' and kullanildi and olusturuldu <= new.olusturuldu
    order by olusturuldu desc
    limit coalesce((select (deger->>'gereken_reklam')::int from ayarlar where anahtar = 'reklam'), 3)
  );
  return new;
end $$;
revoke all on function public.reklam_fali_iade() from public, anon, authenticated;
drop trigger if exists reklam_fali_iade on public.fallar;
create trigger reklam_fali_iade after update of durum on public.fallar for each row
  when (new.durum = 'hata' and old.durum is distinct from 'hata' and new.odeme_turu = 'reklam')
  execute function public.reklam_fali_iade();

-- 3) Reklam ödülü: Google'ın sunucu doğrulaması (SSV) o platformda çalıştığı görülünce, doğrulanmayan
--    bildirimler sınırlanır. Doğrulama hiç gelmiyorsa (yeni birim, test reklamı) kimsenin ödülü kesilmez.
alter table public.reklam_izlemeleri add column if not exists dogrulandi boolean not null default false;
alter table public.reklam_izlemeleri add column if not exists platform text;
create or replace function public.reklam_guvenilir(uid uuid, p_platform text) returns boolean
language sql stable security definer set search_path = public as $$
  select (select count(*) from reklam_izlemeleri where dogrulandi and platform = p_platform and olusturuldu > now() - interval '7 days') < 3
      or (select count(*) from reklam_izlemeleri where user_id = uid and not dogrulandi
            and olusturuldu between now() - interval '24 hours' and now() - interval '10 minutes') < 3;
$$;
revoke all on function public.reklam_guvenilir(uuid, text) from public, anon, authenticated;
grant execute on function public.reklam_guvenilir(uuid, text) to service_role;

-- 4) Tetikleyici fonksiyonları dışarıdan çağrılamasın.
revoke all on function public.mistik_eski_fiyat_duzelt() from public, anon, authenticated;
revoke all on function public.mistik_fiyat_kaydet() from public, anon, authenticated;
