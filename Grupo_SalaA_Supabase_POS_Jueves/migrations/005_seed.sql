  -- 005_seed.sql
  -- Semillas reales para el POS
  insert into public.categories (name, description) values
  ('Frutas', 'Frutas frescas de temporada'),
  ('Verduras', 'Vegetales verdes y hortalizas'),
  ('Tubérculos', 'Productos ricos en almidón'),
  ('Tropicales', 'Frutas tropicales premium'),
  ('Bulbos', 'Bulbos aromáticos'),
  ('Cítricos', 'Cítricos para jugos y mesa'),
  ('Hierbas', 'Hierbas aromáticas'),
  ('Hortalizas', 'Verdes de hoja'),
  ('Frutales', 'Frutas dulces'),
  ('Legumbres', 'Variedades de legumbres')
  on conflict (name) do nothing;

  insert into public.products (sku, name, price, stock, unit, category_id, image_url) values
  ('FRU-001', 'Manzana Roja Premium', 5.20, 45.000, 'kg', (select id from public.categories where name='Frutas'),'https://images.unsplash.com/photo-1567306226416-28f0efdc88ce?auto=format&fit=crop&w=600&q=80'),
  ('FRU-002', 'Plátano Seda', 2.50, 65.500, 'kg', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1603833665858-e61d17a86224?auto=format&fit=crop&w=600&q=80'),
  ('TUB-001', 'Papa Amarilla', 3.80, 120.000, 'kg', (select id from public.categories where name='Tubérculos'),'https://images.unsplash.com/photo-1655558131320-b7d6d3686e8d?auto=format&fit=crop&w=600&q=80'),
  ('VER-001', 'Zanahoria', 1.90, 80.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1598170845058-32b9d6a5da37?auto=format&fit=crop&w=600&q=80'),
  ('BUL-001', 'Cebolla Roja', 2.20, 70.000, 'kg', (select id from public.categories where name='Bulbos'),'https://images.unsplash.com/photo-1618512496248-a07fe83aa8cb?auto=format&fit=crop&w=600&q=80'),
  ('VER-002', 'Tomate Riñón', 3.50, 90.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=600&q=80'),
  ('CIT-001', 'Naranja Jugo', 3.00, 100.000, 'kg', (select id from public.categories where name='Cítricos'),'https://images.unsplash.com/photo-1611080626919-7cf5a9dbab5b?auto=format&fit=crop&w=600&q=80'),
  ('TRO-001', 'Piña Golden', 4.50, 30.000, 'unidad', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1550258987-190a2d41a8ba?auto=format&fit=crop&w=600&q=80'),
  ('HIE-001', 'Perejil Fresco', 1.00, 15.000, 'manojo', (select id from public.categories where name='Hierbas'),'https://images.unsplash.com/photo-1622973536968-3ead9e780960?auto=format&fit=crop&w=600&q=80'),
  ('HOR-001', 'Lechuga Romana', 2.00, 40.000, 'unidad', (select id from public.categories where name='Hortalizas'),'https://images.unsplash.com/photo-1622206151226-18ca2c9ab4a1?auto=format&fit=crop&w=600&q=80'),
  ('TUB-002', 'Camote Morado', 2.80, 55.000, 'kg', (select id from public.categories where name='Tubérculos'),'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=600&q=80'),
  ('FRU-003', 'Fresa San Andrés', 8.00, 25.000, 'kg', (select id from public.categories where name='Frutales'),'https://images.unsplash.com/photo-1464965911861-746a04b4bca6?auto=format&fit=crop&w=600&q=80'),
  ('CIT-002', 'Mandarina Satsuma', 3.50, 60.000, 'kg', (select id from public.categories where name='Cítricos'),'https://images.unsplash.com/photo-1607116692929-ece4c84a5992?auto=format&fit=crop&w=600&q=80'),
  ('VER-003', 'Brócoli Premium', 4.20, 35.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1459411621453-7b03977f4bfc?auto=format&fit=crop&w=600&q=80'),
  ('BUL-002', 'Ajo Porro', 15.00, 18.000, 'kg', (select id from public.categories where name='Bulbos'),'https://plus.unsplash.com/premium_photo-1675731118551-79b3da05a5d4?auto=format&fit=crop&w=600&q=80'),
  ('VER-004', 'Pimiento Tricolor', 4.80, 45.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1563565375-f3fdfdbefa83?auto=format&fit=crop&w=600&q=80'),
  ('CIT-003', 'Limón Sutil', 4.50, 85.000, 'kg', (select id from public.categories where name='Cítricos'),'https://images.unsplash.com/photo-1513558161293-cdaf765ed2fd?auto=format&fit=crop&w=600&q=80'),
  ('TRO-002', 'Palta Fuerte', 9.50, 28.000, 'kg', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1612506266679-606568a33215?auto=format&fit=crop&w=600&q=80'),
  ('HOR-002', 'Espinaca Baby', 2.50, 22.000, 'kg', (select id from public.categories where name='Hortalizas'),'https://images.unsplash.com/photo-1576045057995-568f588f82fb?auto=format&fit=crop&w=600&q=80'),
  ('HOR-003', 'Apio Fresco', 3.00, 26.000, 'kg', (select id from public.categories where name='Hortalizas'),'https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80'),
  ('LEG-001', 'Habas Verdes', 6.40, 32.000, 'kg', (select id from public.categories where name='Legumbres'),'https://images.unsplash.com/photo-1432139555190-58524dae6a55?auto=format&fit=crop&w=600&q=80'),
  ('LEG-002', 'Arveja Americana', 5.10, 37.000, 'kg', (select id from public.categories where name='Legumbres'),'https://images.unsplash.com/photo-1592394533824-9440e5d68530?q=80&w=1074&auto=format&fit=crop&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8fA%3D%3D'),
  ('FRU-004', 'Mango Kent', 7.90, 33.000, 'kg', (select id from public.categories where name='Tropicales'),'https://images.unsplash.com/photo-1439122736771-7680b8d9622f?auto=format&fit=crop&w=600&q=80'),
  ('FRU-005', 'Uva Red Globe', 9.20, 48.000, 'kg', (select id from public.categories where name='Frutales'),'https://images.unsplash.com/photo-1528825871115-3581a5387919?auto=format&fit=crop&w=600&q=80'),
  ('VER-005', 'Pepino Holandés', 3.60, 41.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1566385101040-d4a97a055207?auto=format&fit=crop&w=600&q=80'),
  ('VER-006', 'Col Morada', 3.10, 29.000, 'kg', (select id from public.categories where name='Verduras'),'https://images.unsplash.com/photo-1612874472561-1f4690471f13?auto=format&fit=crop&w=600&q=80')
  on conflict (sku) do nothing;

  -- Usuarios: NOTA: Los usuarios deben crearse desde la interfaz de Supabase Auth
  -- o usando la API de autenticación. Este seed solo actualiza los roles en profiles
  -- si los usuarios ya existen. Para crear usuarios nuevos, usa:
  -- 1. Supabase Dashboard > Authentication > Users > Add User
  -- 2. O la función auth.admin_create_user() con service_role_key
  
  -- Actualizar roles en profiles si los usuarios ya existen
  update public.profiles
  set role = 'admin'
  where email = 'admin@posverduleria.com';
  
  update public.profiles
  set role = 'cajero'
  where email in (
    'cajero1@posverduleria.com',
    'cajero2@posverduleria.com',
    'cajero3@posverduleria.com',
    'cajero4@posverduleria.com'
  );

