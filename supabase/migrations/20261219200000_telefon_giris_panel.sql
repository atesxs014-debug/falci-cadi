-- Telefonla kayıt olanlarda e-posta yok: panel listesinde telefonu göster, telefonla da ara
create or replace function public.yonetim_kullanicilar(ara text default '', filtre text default '', sirala text default 'yeni', sayfa int default 0) returns json
language plpgsql stable security definer set search_path = public, auth as $$
declare a text := nullif(trim(coalesce(ara, '')), ''); sonuc json;
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  with t as (
    select p.id, p.ad, p.davet_kodu, p.fal_hakki, p.sirdas_bitis, p.seri_gun, p.son_giris, p.olusturuldu, p.gunes_burcu,
           p.davet_eden is not null davetli, p.engelli, coalesce(nullif(u.email, ''), '+' || nullif(u.phone, '')) eposta,
           (select count(*) from fallar f where f.user_id = p.id) fal_sayisi,
           (select coalesce(sum(o.tutar),0) from odemeler o where o.user_id = p.id and o.durum = 'odendi') harcama,
           exists(select 1 from yoneticiler y where y.user_id = p.id) yonetici
    from profiller p left join auth.users u on u.id = p.id
    where (a is null or p.id::text = a or p.ad ilike '%' || a || '%' or p.davet_kodu ilike '%' || a || '%' or u.email ilike '%' || a || '%' or (a ~ '\d{3}' and u.phone like '%' || regexp_replace(a, '\D', '', 'g') || '%'))
      and (coalesce(filtre, '') = ''
        or (filtre = 'sirdas' and p.sirdas_bitis > now())
        or (filtre = 'hakli' and p.fal_hakki > 0)
        or (filtre = 'davetli' and p.davet_eden is not null)
        or (filtre = 'pasif' and (p.son_giris is null or p.son_giris < current_date - 14))
        or (filtre = 'odeyen' and exists(select 1 from odemeler o where o.user_id = p.id and o.durum = 'odendi'))
        or (filtre = 'bildirim' and p.bildirim_izni and p.bildirim_token is not null)
        or (filtre = 'engelli' and p.engelli))
  )
  select json_build_object(
    'toplam', (select count(*) from t),
    'liste', coalesce((select json_agg(x) from (select * from t order by
        case when sirala = 'harcama' then harcama end desc nulls last,
        case when sirala = 'fal' then fal_sayisi end desc nulls last,
        case when sirala = 'hak' then fal_hakki end desc nulls last,
        case when sirala = 'son_giris' then son_giris end desc nulls last,
        olusturuldu desc
      limit 50 offset greatest(coalesce(sayfa,0),0) * 50) x), '[]')
  ) into sonuc;
  return sonuc;
end $$;
