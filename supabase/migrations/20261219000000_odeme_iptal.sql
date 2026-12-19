-- Ödenmeyen siparişin Shopier ürünü silinince durum 'iptal' olur.
-- Alıcı tam o sırada ödemeyi bitirmişse Shopier'in bildirimi yine kabul edilir (para kaybolmasın).
alter table public.odemeler drop constraint if exists odemeler_durum_check;
alter table public.odemeler add constraint odemeler_durum_check check (durum in ('bekliyor','odendi','basarisiz','iptal'));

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
      sirdas_bitis = case when o.gun > 0 then greatest(coalesce(sirdas_bitis, now()), now()) + make_interval(days => o.gun) else sirdas_bitis end
    where id = o.user_id;
  end if;
  return true;
end $$;
revoke all on function public.odeme_tamamla(text, text) from public, anon, authenticated;

-- Temizlik görevi için gizli anahtar (yalnızca sunucu okur).
insert into public.gizli_ayarlar (anahtar, deger)
values ('temizlik_anahtari', encode(extensions.gen_random_bytes(24), 'hex'))
on conflict (anahtar) do nothing;
