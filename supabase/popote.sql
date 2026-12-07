-- Popote : tout est préfixé popote_ pour cohabiter avec les autres applis du projet.
create table if not exists public.popote_folders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.popote_recipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  folder_id uuid references public.popote_folders(id) on delete set null,
  title text not null,
  summary text not null default '',
  image_url text,
  source_url text,
  source text,
  author text,
  total_min int,
  servings int not null default 2,
  difficulty text,
  ingredients jsonb not null default '[]',
  steps jsonb not null default '[]',
  favorite boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.popote_prices (
  key text primary key,
  label text not null,
  unit text not null check (unit in ('kg', 'l', 'piece')),
  carrefour numeric not null,
  lidl numeric not null
);

create index if not exists popote_recipes_user_idx on public.popote_recipes (user_id, created_at desc);
create index if not exists popote_recipes_folder_idx on public.popote_recipes (folder_id);
create index if not exists popote_folders_user_idx on public.popote_folders (user_id);

alter table public.popote_folders enable row level security;
alter table public.popote_recipes enable row level security;
alter table public.popote_prices enable row level security;

create policy popote_folders_own on public.popote_folders for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy popote_recipes_own on public.popote_recipes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy popote_prices_read on public.popote_prices for select to anon, authenticated using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('popote', 'popote', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy popote_covers_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'popote' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy popote_covers_update on storage.objects for update to authenticated
  using (bucket_id = 'popote' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy popote_covers_delete on storage.objects for delete to authenticated
  using (bucket_id = 'popote' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Prix indicatifs (estimations, à affiner avec de vrais relevés). kg = prix au kilo, l = au litre, piece = à l'unité.
insert into public.popote_prices (key, label, unit, carrefour, lidl) values
('poulet_blanc','Blanc de poulet','kg',12.90,10.90),
('poulet_cuisse','Cuisses ou hauts de cuisse de poulet','kg',7.50,6.50),
('poulet_entier','Poulet entier','kg',6.90,5.90),
('boeuf_hache','Boeuf haché','kg',12.50,10.90),
('boeuf_braiser','Boeuf à braiser','kg',14.90,13.50),
('steak_boeuf','Steak de boeuf','kg',19.90,17.90),
('porc','Porc (filet, échine, côtes)','kg',9.90,8.50),
('lardons','Lardons, poitrine','kg',9.50,7.90),
('jambon_blanc','Jambon blanc','kg',14.00,11.50),
('saucisse','Saucisses, chipolatas, merguez','kg',10.50,8.90),
('chorizo','Chorizo','kg',13.00,11.00),
('dinde','Escalope de dinde','kg',12.00,10.50),
('saumon_frais','Saumon frais','kg',24.90,21.90),
('saumon_fume','Saumon fumé','kg',45.00,36.00),
('poisson_blanc','Cabillaud, colin, poisson blanc','kg',17.90,14.90),
('thon_boite','Thon en boîte','kg',13.50,10.50),
('crevettes','Crevettes','kg',17.00,14.00),
('oeuf','Oeuf','piece',0.30,0.25),
('tofu','Tofu','kg',9.50,7.50),
('lait','Lait','l',1.10,0.95),
('beurre','Beurre','kg',9.80,8.60),
('creme','Crème fraîche ou liquide','l',4.50,3.60),
('yaourt_nature','Yaourt nature, fromage blanc','kg',2.20,1.80),
('yaourt_grec','Yaourt grec, skyr','kg',4.50,3.50),
('fromage_rape','Emmental, fromage râpé','kg',9.50,7.90),
('mozzarella','Mozzarella, burrata','kg',8.50,6.90),
('parmesan','Parmesan','kg',22.00,18.50),
('feta','Feta','kg',12.50,9.50),
('chevre','Fromage de chèvre','kg',14.00,11.50),
('fromage_dur','Comté, cheddar, fromage à pâte dure','kg',17.50,15.00),
('fromage_frais','Fromage frais à tartiner, ricotta, mascarpone','kg',8.50,6.50),
('lait_coco','Lait de coco','l',4.50,3.50),
('pates','Pâtes','kg',1.90,1.50),
('riz','Riz','kg',2.40,1.90),
('semoule','Semoule, boulgour','kg',2.50,1.90),
('quinoa','Quinoa','kg',7.50,6.00),
('lentilles','Lentilles','kg',3.80,3.00),
('pois_chiches','Pois chiches','kg',3.60,2.80),
('haricots_boite','Haricots rouges ou blancs en boîte','kg',3.40,2.60),
('farine','Farine','kg',1.10,0.85),
('pain','Pain, baguette, pain de mie','kg',4.00,3.20),
('pain_burger','Pain burger','piece',0.45,0.35),
('tortilla','Tortilla, wrap, galette','piece',0.35,0.25),
('pate_tarte','Pâte feuilletée ou brisée','piece',1.50,1.00),
('pate_pizza','Pâte à pizza','piece',1.60,1.10),
('pomme_de_terre','Pomme de terre','kg',1.70,1.40),
('patate_douce','Patate douce','kg',2.90,2.50),
('nouilles','Nouilles asiatiques','kg',5.50,4.50),
('gnocchi','Gnocchi','kg',4.00,3.00),
('tomate','Tomate','kg',3.50,2.90),
('tomate_cerise','Tomates cerises','kg',6.50,5.00),
('oignon','Oignon','kg',2.20,1.70),
('oignon_rouge','Oignon rouge','kg',2.90,2.30),
('echalote','Échalote','kg',5.50,4.50),
('ail','Ail (gousse)','piece',0.10,0.08),
('carotte','Carotte','kg',1.60,1.30),
('courgette','Courgette','kg',2.90,2.50),
('aubergine','Aubergine','kg',3.50,2.90),
('poivron','Poivron','kg',3.90,3.30),
('concombre','Concombre','piece',1.20,0.95),
('salade','Salade verte, roquette, mâche','piece',1.30,1.10),
('epinards','Épinards','kg',6.00,5.00),
('brocoli','Brocoli','kg',3.50,2.90),
('chou_fleur','Chou-fleur','piece',2.90,2.50),
('champignon','Champignons','kg',6.50,5.50),
('poireau','Poireau','kg',2.90,2.50),
('haricots_verts','Haricots verts','kg',4.50,3.50),
('petits_pois','Petits pois','kg',3.50,2.80),
('mais','Maïs en boîte','kg',4.50,3.50),
('avocat','Avocat','piece',1.30,1.00),
('courge','Courge, potimarron, butternut','kg',2.50,2.00),
('chou','Chou blanc, rouge ou chinois','kg',2.20,1.80),
('gingembre','Gingembre','kg',9.00,7.50),
('piment','Piment frais','piece',0.40,0.35),
('celeri','Céleri','kg',3.00,2.60),
('citron','Citron','piece',0.60,0.45),
('citron_vert','Citron vert','piece',0.55,0.45),
('orange','Orange','kg',2.60,2.20),
('pomme','Pomme, poire','kg',2.80,2.30),
('banane','Banane','kg',2.00,1.70),
('fruits_rouges','Fruits rouges','kg',14.00,11.00),
('mangue','Mangue','piece',1.80,1.50),
('huile_olive','Huile d''olive','l',10.50,8.90),
('huile_neutre','Huile de tournesol ou colza','l',2.60,2.10),
('huile_sesame','Huile de sésame','l',22.00,17.00),
('vinaigre','Vinaigre','l',3.00,2.20),
('sauce_soja','Sauce soja','l',9.00,6.50),
('moutarde','Moutarde','kg',5.50,4.00),
('mayonnaise','Mayonnaise','kg',6.00,4.50),
('ketchup','Ketchup, sauce barbecue','kg',4.50,3.20),
('concentre_tomate','Concentré de tomate','kg',6.00,4.50),
('tomates_concassees','Tomates concassées, coulis, passata','kg',2.40,1.70),
('bouillon','Bouillon (cube)','piece',0.20,0.15),
('sucre','Sucre','kg',1.60,1.35),
('miel','Miel','kg',12.00,9.00),
('sirop_erable','Sirop d''érable ou d''agave','l',28.00,22.00),
('chocolat','Chocolat pâtissier','kg',11.00,8.50),
('cacao','Cacao en poudre','kg',14.00,10.00),
('levure','Levure (sachet)','piece',0.15,0.10),
('amandes','Amandes, poudre d''amandes','kg',15.00,12.00),
('noix','Noix, noix de cajou, noisettes','kg',17.00,13.50),
('cacahuetes','Cacahuètes, beurre de cacahuète','kg',8.00,6.00),
('sesame','Graines de sésame, tahini','kg',12.00,9.50),
('flocons_avoine','Flocons d''avoine','kg',3.20,2.20),
('chapelure','Chapelure, panko','kg',4.50,3.50),
('olives','Olives','kg',11.00,8.50),
('cornichons','Cornichons, câpres','kg',7.00,5.00),
('pesto','Pesto','kg',14.00,9.50),
('pate_curry','Pâte de curry','kg',18.00,14.00),
('vin_cuisine','Vin pour cuisiner','l',5.00,4.00),
('maizena','Fécule de maïs','kg',6.00,4.50),
('herbes_fraiches','Herbes fraîches (botte)','piece',1.30,0.99),
('epices','Épices et herbes sèches','kg',45.00,35.00),
('sel','Sel','kg',0.90,0.60),
('poivre','Poivre','kg',40.00,32.00)
on conflict (key) do nothing;

-- V2 : sans compte. Chaque appareil envoie un code d'espace (en-tête x-popote-space), les lignes sont filtrées dessus.
create or replace function public.popote_space() returns uuid language plpgsql stable set search_path = '' as $$
declare v text;
begin
  v := nullif(current_setting('request.headers', true), '')::json ->> 'x-popote-space';
  return v::uuid;
exception when others then return null;
end $$;
alter table public.popote_folders add column if not exists space uuid default public.popote_space();
alter table public.popote_recipes add column if not exists space uuid default public.popote_space();
alter table public.popote_folders alter column user_id drop not null;
alter table public.popote_recipes alter column user_id drop not null;
create index if not exists popote_recipes_space_idx on public.popote_recipes (space, created_at desc);
create index if not exists popote_folders_space_idx on public.popote_folders (space);
alter policy popote_folders_own on public.popote_folders to anon, authenticated
  using (space is not null and space = (select public.popote_space())) with check (space is not null and space = (select public.popote_space()));
alter policy popote_recipes_own on public.popote_recipes to anon, authenticated
  using (space is not null and space = (select public.popote_space())) with check (space is not null and space = (select public.popote_space()));
alter policy popote_covers_insert on storage.objects to anon, authenticated with check (bucket_id = 'popote');
-- Plafond d'appels IA : 80 par espace et par jour, 400 au total.
create table if not exists public.popote_usage (space uuid not null, day date not null default current_date, n int not null default 0, primary key (space, day));
alter table public.popote_usage enable row level security;
create or replace function public.popote_hit() returns boolean language plpgsql security definer set search_path = '' as $$
declare s uuid := public.popote_space(); mine int; total int;
begin
  if s is null then return false; end if;
  insert into public.popote_usage (space, day, n) values (s, current_date, 1)
    on conflict (space, day) do update set n = public.popote_usage.n + 1 returning n into mine;
  select coalesce(sum(n), 0) into total from public.popote_usage where day = current_date;
  return mine <= 80 and total <= 400;
end $$;
revoke all on function public.popote_hit() from public;
grant execute on function public.popote_hit() to anon, authenticated;
