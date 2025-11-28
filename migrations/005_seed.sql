insert into public.categories (id, name) values
('all','Todo'),
('frutas','Frutas'),
('verduras','Verduras'),
('tuberculos','Tubérculos'),
('frutales','Frutales'),
('hortalizas','Hortalizas'),
('bulbos','Bulbos'),
('legumbres','Legumbres'),
('citricos','Cítricos'),
('tropicales','Tropicales'),
('hierbas','Hierbas')
on conflict do nothing;

insert into public.products (name, price, unit, category_id, image_url, stock) values
('Manzana Roja', 5.20, 'kg', 'frutas', 'https://images.unsplash.com/photo-1570913149827-d2ac84ab3f9a?auto=format&fit=crop&w=600&q=80', 100),
('Plátano Seda', 2.50, 'kg', 'tropicales', 'https://images.unsplash.com/photo-1603833665858-e61d17a86224?auto=format&fit=crop&w=600&q=80', 100),
('Papa Amarilla', 3.80, 'kg', 'tuberculos', 'https://images.unsplash.com/photo-1633013649620-420897578669?auto=format&fit=crop&w=600&q=80', 100),
('Zanahoria', 1.90, 'kg', 'verduras', 'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=600&q=80', 100),
('Cebolla Roja', 2.20, 'kg', 'bulbos', 'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80', 100)
on conflict do nothing;
