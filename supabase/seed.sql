-- Phase 8A: Idempotent Seed for Curated Common Products
-- Matches CURATED_COMMON_PRODUCTS in src/data/sample-data.ts.
-- Safe to run multiple times without creating duplicate records.
-- No demo shops, branches, or business locations are seeded.

INSERT INTO public.common_products (
  name,
  brand,
  category,
  pack_size,
  unit,
  source,
  is_approved,
  legacy_client_id,
  created_at
)
VALUES
  ('Sona Masoori Raw Rice', 'India Gate', 'Grains & Rice', '25 kg', 'Bag', 'curated', true, 'cp-curated-1', '2026-01-01T00:00:00.000Z'),
  ('Basmati Rice Classic', 'Daawat', 'Grains & Rice', '10 kg', 'Bag', 'curated', true, 'cp-curated-2', '2026-01-01T00:00:00.000Z'),
  ('Unpolished Toor Dal', 'Tata Sampann', 'Pulses & Dals', '5 kg', 'Pack', 'curated', true, 'cp-curated-3', '2026-01-01T00:00:00.000Z'),
  ('Split Moong Dal', '24 Mantra', 'Pulses & Dals', '1 kg', 'Pack', 'curated', true, 'cp-curated-4', '2026-01-01T00:00:00.000Z'),
  ('Refined Sunflower Oil', 'Fortune', 'Cooking Oils & Ghee', '15 L', 'Tin', 'curated', true, 'cp-curated-5', '2026-01-01T00:00:00.000Z'),
  ('Refined Sunflower Oil Pouch', 'Gold Winner', 'Cooking Oils & Ghee', '1 L', 'Pouch', 'curated', true, 'cp-curated-6', '2026-01-01T00:00:00.000Z'),
  ('Pure Cow Ghee', 'Nandini', 'Cooking Oils & Ghee', '1 L', 'Jar', 'curated', true, 'cp-curated-7', '2026-01-01T00:00:00.000Z'),
  ('Chakki Fresh Whole Wheat Atta', 'Aashirvaad', 'Flours & Sooji', '10 kg', 'Bag', 'curated', true, 'cp-curated-8', '2026-01-01T00:00:00.000Z'),
  ('Bombay Rava / Sooji', 'MTR', 'Flours & Sooji', '1 kg', 'Pack', 'curated', true, 'cp-curated-9', '2026-01-01T00:00:00.000Z'),
  ('Salem Turmeric Powder', 'Everest', 'Spices & Masala', '500 g', 'Pack', 'curated', true, 'cp-curated-10', '2026-01-01T00:00:00.000Z'),
  ('Guntur Red Chilli Powder', 'MTR', 'Spices & Masala', '500 g', 'Pack', 'curated', true, 'cp-curated-11', '2026-01-01T00:00:00.000Z'),
  ('Good Life Toned Milk', 'Nandini', 'Dairy & Beverages', '1 L', 'Carton', 'curated', true, 'cp-curated-12', '2026-01-01T00:00:00.000Z')
ON CONFLICT DO NOTHING;
