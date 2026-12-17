insert into categories values ('camphor','Camphor Diamonds'),('gifts','Gift Sets'),('packs','Value Packs') on conflict do nothing;
insert into products values
('forest','Forest Camphor Diamonds','camphor','Fresh eucalyptus & camphor','/images/forest.webp',true),
('lavender','Lavender Camphor Diamonds','camphor','Soft lavender & camphor','/images/lavender.webp',true),
('sandalwood','Sandalwood Camphor Diamonds','camphor','Warm sandalwood & camphor','/images/sandalwood.webp',true),
('ritual','The Botanical Gift Set','gifts','A collection of woodland scents','/images/ritual.webp',true),
('duo','Forest Camphor Duo','packs','Two packs of our forest blend','/images/forest.webp',true) on conflict do nothing;
insert into product_variants select id||'-1',id,case category when 'gifts' then 'Gift box' when 'packs' then '2 × 50 g' else '50 g' end,case category when 'gifts' then 799 when 'packs' then 499 else 279 end,case category when 'gifts' then 999 when 'packs' then 699 else 349 end from products on conflict do nothing;
insert into product_variants select id||'-2',id,'100 g',479,599 from products where category='camphor' on conflict do nothing;
insert into banners values ('1','BOTANICAL HOME FRAGRANCE','A little nature.','A calmer home.','Discover camphor diamonds infused with botanical aromas, for spaces that feel naturally yours.','/images/hero.webp','camphor'),('2','BOTANICAL GIFT SETS','A thoughtful gift.','A daily ritual.','Share a collection of woodland fragrances, carefully gathered for someone special.','/images/ritual.webp','gifts') on conflict do nothing;
