-- Yeni destek talebi gelince telegram fonksiyonu çağrılır; o da talebi yöneticinin Telegram'ına gönderir.
create or replace function public.destek_telegram() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Telegram bağlı değilse boşuna istek atılmaz.
  if exists (select 1 from gizli_ayarlar where anahtar = 'telegram_sohbet') then
    perform net.http_post(
      url := 'https://htktygkmkhtzkjbrkvqt.supabase.co/functions/v1/telegram',
      headers := jsonb_build_object('Content-Type','application/json','x-temizlik-anahtari',(select deger from gizli_ayarlar where anahtar = 'temizlik_anahtari')),
      body := jsonb_build_object('talep', new.id),
      timeout_milliseconds := 60000
    );
  end if;
  return new;
exception when others then
  -- Bildirim gidemese de kullanıcının destek mesajı mutlaka kaydedilir.
  raise warning 'destek_telegram: %', sqlerrm;
  return new;
end $$;
revoke all on function public.destek_telegram() from public, anon, authenticated;
drop trigger if exists destek_telegram on public.destek_talepleri;
create trigger destek_telegram after insert on public.destek_talepleri for each row execute function public.destek_telegram();
