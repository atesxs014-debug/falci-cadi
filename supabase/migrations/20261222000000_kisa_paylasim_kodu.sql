-- Kısa paylaşım linki: yeni paylaşım kodları 8 yerine 6 harf (31^6 ≈ 887 milyon olasılık;
-- çakışmada yeniden dener). Önceden verilmiş 8 harfli kodlar aynen çalışmaya devam eder.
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
    for i in 0..5 loop
      v_kod := v_kod || substr(v_harf, 1 + (get_byte(v_bayt, i) % length(v_harf)), 1);
    end loop;
    begin
      update fallar set paylasim_kodu = v_kod where id = p_fal;
      return v_kod;
    exception when unique_violation then
      -- çok düşük ihtimal; yeni kod dene
    end;
  end loop;
end $$;
