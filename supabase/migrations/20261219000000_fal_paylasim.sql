-- Fal paylaşımı: kullanıcı paylaşınca fala kısa bir kod verilir; web sayfası yalnızca
-- bu kodla, falın kısa ve kişisel bilgi içermeyen kısmını okuyabilir.
alter table public.fallar add column if not exists paylasim_kodu text unique;
alter table public.fallar add column if not exists paylasim_goruntulenme int not null default 0;

-- Sahibi çağırır: hazır falına paylaşım kodu verir (varsa aynısını döner).
create or replace function public.fal_paylasim_ac(p_fal uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_kod text;
  v_harf constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
  v_bayt bytea;
begin
  select paylasim_kodu into v_kod from fallar
   where id = p_fal and user_id = auth.uid() and durum = 'hazir';
  if not found then return null; end if;
  if v_kod is not null then return v_kod; end if;
  loop
    v_kod := '';
    v_bayt := decode(replace(gen_random_uuid()::text, '-', ''), 'hex');
    for i in 0..7 loop
      v_kod := v_kod || substr(v_harf, 1 + (get_byte(v_bayt, case when i < 6 then i else i + 4 end) % length(v_harf)), 1);
    end loop;
    begin
      update fallar set paylasim_kodu = v_kod where id = p_fal;
      return v_kod;
    exception when unique_violation then
      -- çok düşük ihtimal; yeni kod dene
    end;
  end loop;
end $$;

-- Herkes çağırabilir (web sayfası): paylaşılmış falın vitrin bilgisi.
-- Sorulan soru, fotoğraflar, doğum bilgileri gibi girdiler DÖNMEZ; yorumun yalnız başı döner.
create or replace function public.paylasilan_fal(p_kod text) returns json
language plpgsql security definer set search_path = public as $$
declare
  f fallar%rowtype;
  p profiller%rowtype;
  v_alinti text;
  v_kesim int;
begin
  select * into f from fallar where paylasim_kodu = lower(trim(p_kod)) and durum = 'hazir';
  if not found then return null; end if;
  select * into p from profiller where id = f.user_id;
  update fallar set paylasim_goruntulenme = paylasim_goruntulenme + 1 where id = f.id;

  -- Başlıkları at; ilk paragraf genelde selam + niyetin tekrarı olduğundan, birden çok paragraf varsa atla.
  select string_agg(par, ' ' order by n) into v_alinti
    from (select par, row_number() over (order by sira) n, count(*) over () adet
            from regexp_split_to_table(coalesce(f.yorum, ''), '\n\s*\n') with ordinality as x(par, sira)
           where btrim(par) <> '' and btrim(par) !~ '^#') y
   where n > 1 or adet <= 2;
  v_alinti := regexp_replace(coalesce(v_alinti, ''), '[#*_>]+', '', 'g');
  v_alinti := regexp_replace(v_alinti, '\s+', ' ', 'g');
  if length(v_alinti) > 320 then
    v_alinti := substr(v_alinti, 1, 320);
    -- son cümle sonunda kes (". " tersten " ." olarak aranır)
    v_kesim := position(' .' in reverse(v_alinti));
    if v_kesim > 0 and v_kesim < 160 then
      v_alinti := substr(v_alinti, 1, length(v_alinti) - v_kesim);
    else
      v_alinti := regexp_replace(v_alinti, '\s\S*$', '') || '…';
    end if;
  end if;

  return json_build_object(
    'tur', f.tur,
    'ozet', f.ozet,
    'alinti', trim(v_alinti),
    'puanlar', f.puanlar,
    'semboller', f.semboller,
    'kartlar', case when f.tur = 'tarot' then
      (select json_agg(json_build_object('konum', k->>'konum', 'kart', k->>'kart', 'ters', (k->>'ters')::boolean))
         from jsonb_array_elements(coalesce(f.girdi->'kartlar', '[]'::jsonb)) k) end,
    'ad', nullif(split_part(trim(coalesce(p.ad, '')), ' ', 1), ''),
    'davet_kodu', p.davet_kodu,
    'tarih', f.hazir_olma_zamani
  );
end $$;

revoke execute on function public.fal_paylasim_ac(uuid) from public, anon;
grant execute on function public.fal_paylasim_ac(uuid) to authenticated;
revoke execute on function public.paylasilan_fal(text) from public;
grant execute on function public.paylasilan_fal(text) to anon, authenticated;
