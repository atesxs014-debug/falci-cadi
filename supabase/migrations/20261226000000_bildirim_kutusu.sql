-- Panelden gönderilen bildirimler, push anahtarı olmayan telefonlara da ulaşsın.
-- Eskiden yalnızca bildirim_token'ı olanlara gidiyordu; Firebase/Apple push kurulu olmadığından kimsede
-- anahtar yoktu ve panel herkes için "izin vermemiş" diyordu. Artık her alıcı için kutuya bir satır yazılır;
-- uygulama açıkken, öne gelince ve arka plan görevinde kutuya bakıp bildirimi telefonda kendisi gösterir.
-- Push anahtarı olanlara eskisi gibi anında push gider (iki kez görünmesin diye kutuda teslim sayılır).

create table if not exists public.bildirim_kutusu (
  id bigint generated always as identity primary key,
  bildirim_id bigint not null references public.bildirimler(id) on delete cascade,
  user_id uuid not null references public.profiller(id) on delete cascade,
  olusturuldu timestamptz not null default now(),
  teslim_at timestamptz,
  unique (bildirim_id, user_id)
);
create index if not exists bildirim_kutusu_bekleyen on public.bildirim_kutusu (user_id) where teslim_at is null;
alter table public.bildirim_kutusu enable row level security;
revoke all on public.bildirim_kutusu from anon, authenticated;

alter table public.bildirimler add column if not exists teslim int not null default 0;
-- Uygulama her baktığında yazar: panel "izin yok" ile "uygulaması eski" durumunu ayırabilsin.
alter table public.profiller
  add column if not exists bildirim_telefon boolean,
  add column if not exists bildirim_son_bakis timestamptz;

-- Kimlere gider: onay kuralları aynı, push anahtarı şartı yok.
create or replace function public.bildirim_alicilari(hedef text, hedef_uid uuid) returns setof uuid
language sql stable security definer set search_path = public as $$
  select p.id from profiller p
  where not p.engelli and (
    (hedef = 'kisi' and p.id = hedef_uid and (p.bildirim_kampanya or p.bildirim_fal or p.bildirim_izni))
    or (p.bildirim_kampanya and (
      hedef = 'hepsi'
      or (hedef = 'sirdas' and p.sirdas_bitis > now())
      or (hedef = 'sirdas_degil' and (p.sirdas_bitis is null or p.sirdas_bitis <= now()))
      or (hedef = 'pasif' and (p.son_giris is null or p.son_giris < current_date - 7))
      or (hedef = 'hakli' and p.fal_hakki > 0)
      or (hedef = 'odemeyen' and not exists(select 1 from odemeler o where o.user_id = p.id and o.durum = 'odendi')))));
$$;
revoke all on function public.bildirim_alicilari(text, uuid) from public, anon, authenticated;

create or replace function public.bildirim_gonder_kayit(p_id bigint) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare b bildirimler; t text[]; i int := 1; n int; govde text; alici int;
begin
  update bildirimler set durum = 'gonderildi', gonderildi = now() where id = p_id and durum = 'planli' returning * into b;
  if not found then return 0; end if;
  govde := b.metin || case when b.hedef = 'kisi' then '' else E'\n(Kapatmak için: Profil › Bildirimler)' end;
  insert into bildirim_kutusu (bildirim_id, user_id, teslim_at)
    select b.id, p.id, case when p.bildirim_token is not null then now() end
    from bildirim_alicilari(b.hedef, b.hedef_uid) a join profiller p on p.id = a;
  get diagnostics alici = row_count;
  select array_agg(p.bildirim_token) into t from bildirim_kutusu k join profiller p on p.id = k.user_id
    where k.bildirim_id = b.id and p.bildirim_token is not null;
  n := coalesce(array_length(t, 1), 0);
  while i <= n loop
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      headers := '{"Content-Type":"application/json","Accept":"application/json"}'::jsonb,
      body := (select jsonb_agg(jsonb_build_object('to', tok, 'title', b.baslik, 'body', govde, 'sound', 'default'))
               from unnest(t[i:i+99]) tok));
    i := i + 100;
  end loop;
  update bildirimler set gonderilen = alici, teslim = n where id = p_id;
  return alici;
end $$;
revoke all on function public.bildirim_gonder_kayit(bigint) from public, anon, authenticated;

create or replace function public.yonetim_bildirim_kitle(hedef text default 'hepsi', p_uid uuid default null) returns int
language plpgsql stable security definer set search_path = public as $$
begin
  if not yonetici_mi() then raise exception 'yetkisiz'; end if;
  return (select count(*) from bildirim_alicilari(coalesce(hedef, 'hepsi'), p_uid));
end $$;
drop function if exists public.bildirim_tokenlari(text, uuid);

-- Uygulama: bekleyen bildirimlerim. Onay sonradan geri alındıysa ya da bildirim 7 günden eskiyse gösterilmez.
create or replace function public.bildirimlerim(p_izin boolean default null)
returns table (id bigint, baslik text, metin text)
language plpgsql volatile security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'giris gerekli'; end if;
  update profiller p set bildirim_telefon = coalesce(p_izin, p.bildirim_telefon), bildirim_son_bakis = now() where p.id = uid;
  return query
    select k.id, b.baslik, b.metin || case when b.hedef = 'kisi' then '' else E'\n(Kapatmak için: Profil › Bildirimler)' end
    from bildirim_kutusu k join bildirimler b on b.id = k.bildirim_id join profiller p on p.id = k.user_id
    where k.user_id = uid and k.teslim_at is null and k.olusturuldu > now() - interval '7 days' and not p.engelli
      and case when b.hedef = 'kisi' then p.bildirim_kampanya or p.bildirim_fal or p.bildirim_izni else p.bildirim_kampanya end
    order by k.id limit 5;
end $$;

-- Uygulama: gösterdiklerimi teslim edildi say.
create or replace function public.bildirim_teslim(p_idler bigint[]) returns void
language sql volatile security definer set search_path = public as $$
  with t as (
    update bildirim_kutusu set teslim_at = now()
    where id = any(p_idler) and user_id = auth.uid() and teslim_at is null returning bildirim_id
  ), s as (select bildirim_id, count(*)::int adet from t group by bildirim_id)
  update bildirimler b set teslim = b.teslim + s.adet from s where b.id = s.bildirim_id;
$$;
revoke all on function public.bildirimlerim(boolean) from public, anon;
revoke all on function public.bildirim_teslim(bigint[]) from public, anon;
grant execute on function public.bildirimlerim(boolean) to authenticated;
grant execute on function public.bildirim_teslim(bigint[]) to authenticated;

-- Paneldeki "Bildirim izni veren" sayısı ve filtresi de anahtara değil, telefon iznine baksın.
do $$
declare f regprocedure; eski text; yeni text;
begin
  foreach f in array array['public.yonetim_pano(int)'::regprocedure, 'public.yonetim_kullanicilar(text,text,text,int)'::regprocedure] loop
    eski := pg_get_functiondef(f);
    yeni := replace(eski, 'where bildirim_izni and bildirim_token is not null', 'where bildirim_telefon or bildirim_token is not null');
    yeni := replace(yeni, 'p.bildirim_izni and p.bildirim_token is not null', '(p.bildirim_telefon or p.bildirim_token is not null)');
    if yeni = eski and eski not like '%bildirim_telefon%' then raise exception 'beklenen satır bulunamadı: %', f; end if;
    execute yeni;
  end loop;
end $$;
