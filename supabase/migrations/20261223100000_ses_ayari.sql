-- Sesli yorum (ElevenLabs) aç/kapa ayarı. 0 iken uygulamada ses düğmesi ve Premium'daki madde gizlenir.
insert into public.ayarlar (anahtar, deger) values ('ses', '{"acik": 0}'::jsonb)
on conflict (anahtar) do nothing;

-- Güvenlik uyarısı (function_search_path_mutable) giderildi.
alter function public.bugun_tr() set search_path = public, pg_catalog;
