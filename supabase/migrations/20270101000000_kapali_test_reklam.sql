-- Kapalı test: test reklamlarının Google sunucu doğrulaması gelmez. Gerçek reklamlar doğrulanmaya başlayınca
-- test reklamı izleyenler günde 3 reklamdan sonra ödül alamıyordu. Test reklamı ayarı açıkken uygulamanın
-- bildirimine güvenilir; üretime çıkarken ayarlar.reklam.test_reklam 0 yapılınca sıkı denetim kendiliğinden döner.
create or replace function public.reklam_guvenilir(uid uuid, p_platform text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select deger->>'test_reklam' from ayarlar where anahtar = 'reklam'), '0') = '1'
      or (select count(*) from reklam_izlemeleri where dogrulandi and platform = p_platform and olusturuldu > now() - interval '7 days') < 3
      or (select count(*) from reklam_izlemeleri where user_id = uid and not dogrulandi
            and olusturuldu between now() - interval '24 hours' and now() - interval '10 minutes') < 3;
$$;
revoke all on function public.reklam_guvenilir(uuid, text) from public, anon, authenticated;
grant execute on function public.reklam_guvenilir(uuid, text) to service_role;
