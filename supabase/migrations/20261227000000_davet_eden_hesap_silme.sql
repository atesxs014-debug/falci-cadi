-- Arkadaş davet etmiş kullanıcının hesabı silinemiyordu (davet_eden bağı silmeyi engelliyordu). Veri silmez.
alter table public.profiller drop constraint profiller_davet_eden_fkey;
alter table public.profiller add constraint profiller_davet_eden_fkey
  foreign key (davet_eden) references public.profiller(id) on delete set null;
