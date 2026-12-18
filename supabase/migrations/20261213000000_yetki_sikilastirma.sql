-- Giriş yapmamış kullanıcılar bu fonksiyonları çağıramasın; tetikleyici fonksiyonu kimse doğrudan çağıramasın.
revoke execute on function public.giris_kaydet() from public, anon;
revoke execute on function public.davet_kodu_kullan(text) from public, anon;
revoke execute on function public.yonetim_ozet(int) from public, anon;
revoke execute on function public.yeni_kullanici() from public, anon, authenticated;
grant execute on function public.giris_kaydet() to authenticated;
grant execute on function public.davet_kodu_kullan(text) to authenticated;
grant execute on function public.yonetim_ozet(int) to authenticated;
