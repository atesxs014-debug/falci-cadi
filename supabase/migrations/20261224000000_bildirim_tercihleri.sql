-- Bildirim tercihleri ayrı ayrı açılıp kapanır (Profil > Bildirimler):
--   bildirim_fal       : "Falın hazır" bildirimi (hizmet bildirimi, varsayılan açık)
--   bildirim_izni      : her sabah "Günün fısıltısı" hatırlatması (eski alan, anlamı korunur)
--   bildirim_kampanya  : kampanya ve duyurular. 6563 sayılı Kanun ve Ticari İletişim Yönetmeliği gereği
--                        ticari elektronik ileti yalnızca alıcının önceden verdiği onayla gönderilir;
--                        onayın ne zaman verildiği kampanya_onay_at'te, geri alındığı kampanya_ret_at'te tutulur.
alter table public.profiller
  add column if not exists bildirim_fal boolean not null default true,
  add column if not exists bildirim_kampanya boolean not null default false,
  add column if not exists kampanya_onay_at timestamptz,
  add column if not exists kampanya_ret_at timestamptz;

-- Eski onay kutusu "Günün fısıltısı ve kampanyalar" için tek kutuydu; işaretleyenlerin onayı korunur.
update public.profiller set bildirim_kampanya = true, kampanya_onay_at = coalesce(kvkk_onay_at, now())
where bildirim_izni and not bildirim_kampanya and kampanya_onay_at is null;

grant update (bildirim_fal, bildirim_kampanya, kampanya_onay_at, kampanya_ret_at) on public.profiller to authenticated;

-- Panelden gönderilen toplu bildirimler kampanya/duyuru sayılır: yalnızca onay verenlere gider.
-- Tek kişiye gönderilen (destek yanıtı gibi) bildirimler, kişinin herhangi bir bildirimi açıksa gider.
create or replace function public.bildirim_tokenlari(hedef text, hedef_uid uuid) returns setof text
language sql stable security definer set search_path = public as $$
  select p.bildirim_token from profiller p
  where p.bildirim_token is not null and not p.engelli and (
    (hedef = 'kisi' and p.id = hedef_uid and (p.bildirim_kampanya or p.bildirim_fal or p.bildirim_izni))
    or (p.bildirim_kampanya and (
      hedef = 'hepsi'
      or (hedef = 'sirdas' and p.sirdas_bitis > now())
      or (hedef = 'sirdas_degil' and (p.sirdas_bitis is null or p.sirdas_bitis <= now()))
      or (hedef = 'pasif' and (p.son_giris is null or p.son_giris < current_date - 7))
      or (hedef = 'hakli' and p.fal_hakki > 0)
      or (hedef = 'odemeyen' and not exists(select 1 from odemeler o where o.user_id = p.id and o.durum = 'odendi')))));
$$;
revoke all on function public.bildirim_tokenlari(text, uuid) from public, anon, authenticated;

-- Her ticari iletide ret yolu gösterilmeli (6563 s. Kanun m.8, Ticari İletişim Yönetmeliği):
-- toplu gönderimlerin metnine kısa bir "nasıl kapatılır" eki konur. Tek kişiye gidenlere eklenmez.
create or replace function public.bildirim_gonder_kayit(p_id bigint) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare b bildirimler; t text[]; i int := 1; n int; govde text;
begin
  update bildirimler set durum = 'gonderildi', gonderildi = now() where id = p_id and durum = 'planli' returning * into b;
  if not found then return 0; end if;
  govde := b.metin || case when b.hedef = 'kisi' then '' else E'\n(Kapatmak için: Profil › Bildirimler)' end;
  select array_agg(x) into t from bildirim_tokenlari(b.hedef, b.hedef_uid) x;
  n := coalesce(array_length(t, 1), 0);
  while i <= n loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb,
      body := (select jsonb_agg(jsonb_build_object('to', tok, 'title', b.baslik, 'body', govde, 'sound', 'default'))
               from unnest(t[i:i+99]) tok));
    i := i + 100;
  end loop;
  update bildirimler set gonderilen = n where id = p_id;
  return n;
end $$;
revoke all on function public.bildirim_gonder_kayit(bigint) from public, anon, authenticated;
