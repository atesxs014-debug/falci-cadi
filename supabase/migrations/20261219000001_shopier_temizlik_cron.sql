-- Ödenmeyen siparişlerin Shopier ürünlerini 10 dakikada bir temizler (shopier-temizlik fonksiyonu).
create extension if not exists pg_cron;
select cron.unschedule('shopier-temizlik') where exists (select 1 from cron.job where jobname = 'shopier-temizlik');
select cron.schedule('shopier-temizlik', '*/10 * * * *', $$
  select net.http_post(
    url := 'https://htktygkmkhtzkjbrkvqt.supabase.co/functions/v1/shopier-temizlik',
    headers := jsonb_build_object('Content-Type','application/json','x-temizlik-anahtari',(select deger from public.gizli_ayarlar where anahtar = 'temizlik_anahtari')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);
