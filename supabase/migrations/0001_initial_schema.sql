-- Phase 8A (Security Hardened v3): NammaShop Core PostgreSQL Schema
-- Safe to run once via Supabase SQL Editor or `supabase db push` / `supabase migration up`.
-- Do NOT execute until reviewed.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- Utility Trigger & Sequence Helpers
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE SEQUENCE IF NOT EXISTS public.order_number_seq START WITH 1001;

CREATE OR REPLACE FUNCTION public.generate_order_number()
RETURNS text
LANGUAGE plpgsql
AS $$
DECLARE
  v_seq bigint;
BEGIN
  v_seq := nextval('public.order_number_seq');
  RETURN 'NS-' || to_char(now() AT TIME ZONE 'UTC', 'YYYYMMDD') || '-' || lpad(v_seq::text, 4, '0');
END;
$$;

-- Cryptographically secure unbiased 6-digit pickup code (100000..999999)
CREATE OR REPLACE FUNCTION public.generate_secure_pickup_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_bytes bytea;
  v_val bigint;
BEGIN
  LOOP
    v_bytes := gen_random_bytes(4);
    v_val := (
      (get_byte(v_bytes, 0)::bigint << 24)
      | (get_byte(v_bytes, 1)::bigint << 16)
      | (get_byte(v_bytes, 2)::bigint << 8)
      | get_byte(v_bytes, 3)::bigint
    );
    -- Rejection threshold: floor(2^32 / 900000) * 900000 = 4294800000 (eliminates modulo bias)
    IF v_val < 4294800000 THEN
      RETURN lpad((100000 + (v_val % 900000))::text, 6, '0');
    END IF;
  END LOOP;
END;
$$;

-- Web Push endpoint validation helper: enforces HTTPS, blocks localhost/IP literals/ports/userinfo,
-- and restricts endpoints to recognized Web Push provider hostnames to prevent SSRF.
CREATE OR REPLACE FUNCTION public.is_allowed_push_endpoint(p_endpoint text)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    p_endpoint IS NOT NULL
    AND char_length(p_endpoint) BETWEEN 20 AND 2048
    AND p_endpoint ~ '^https://[a-z0-9.-]+/[A-Za-z0-9._~:/?#\[\]@!$&''()*+,;=%-]+$'
    AND p_endpoint !~ '^https://[^/]*@'
    AND p_endpoint !~ '^https://[^/]*:[0-9]+'
    AND p_endpoint !~* '^https://(localhost|127\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.|169\.254\.|0\.|\[|[^/]*\.(local|internal|arpa)(/|$))'
    AND (
      p_endpoint ~* '^https://fcm\.googleapis\.com/(fcm/send|wp)/'
      OR p_endpoint ~* '^https://web\.push\.apple\.com/'
      OR p_endpoint ~* '^https://updates\.push\.services\.mozilla\.com/'
      OR p_endpoint ~* '^https://[a-z0-9-]+\.notify\.windows\.com/'
    );
$$;

-- ---------------------------------------------------------------------------
-- 1. User Profiles & Role Preferences
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name text NOT NULL DEFAULT '',
  phone text,
  active_role text NOT NULL DEFAULT 'buyer' CHECK (active_role IN ('buyer', 'shopkeeper')),
  is_platform_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- SECURITY INVOKER so `current_user` reflects the actual caller PostgreSQL role
-- (`authenticated`, `anon`, `service_role`, `postgres`, `supabase_admin`).
CREATE OR REPLACE FUNCTION public.protect_profile_admin_privilege()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.is_platform_admin = true
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
      NEW.is_platform_admin := false;
    END IF;
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND NEW.is_platform_admin IS DISTINCT FROM OLD.is_platform_admin THEN
    IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
      RAISE EXCEPTION 'Unauthorized modification of platform admin privilege';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_protect_admin
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_admin_privilege();

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text;
BEGIN
  v_role := COALESCE(NEW.raw_user_meta_data ->> 'active_role', 'buyer');
  IF v_role NOT IN ('buyer', 'shopkeeper') THEN
    v_role := 'buyer';
  END IF;

  INSERT INTO public.profiles (id, full_name, phone, active_role, is_platform_admin)
  VALUES (
    NEW.id,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''), split_part(COALESCE(NEW.email, ''), '@', 1)),
    NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'phone', '')), ''),
    v_role,
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- 2. Buyer Business / Household Locations
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.business_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  business_type text NOT NULL CHECK (
    business_type IN (
      'Local / Household',
      'PG / Hostel',
      'Hotel / Restaurant',
      'Retail / Office',
      'Other Business'
    )
  ),
  address text NOT NULL CHECK (char_length(trim(address)) > 0),
  area text NOT NULL CHECK (char_length(trim(area)) > 0),
  city text NOT NULL CHECK (char_length(trim(city)) > 0),
  pin_code text NOT NULL CHECK (char_length(trim(pin_code)) > 0),
  contact_name text NOT NULL CHECK (char_length(trim(contact_name)) > 0),
  phone text NOT NULL CHECK (char_length(trim(phone)) > 0),
  daily_meals_served integer CHECK (daily_meals_served IS NULL OR daily_meals_served >= 0),
  latitude double precision,
  longitude double precision,
  is_primary boolean NOT NULL DEFAULT false,
  legacy_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_location_coords_pair CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (
      latitude IS NOT NULL
      AND longitude IS NOT NULL
      AND latitude BETWEEN -90 AND 90
      AND longitude BETWEEN -180 AND 180
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_business_locations_owner
  ON public.business_locations (owner_user_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_business_locations_legacy
  ON public.business_locations (owner_user_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

CREATE TRIGGER trg_business_locations_updated_at
  BEFORE UPDATE ON public.business_locations
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. Shops, Membership (Single Primary Owner + Managers/Staff) & Branches
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.shops (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  owner_name text NOT NULL CHECK (char_length(trim(owner_name)) > 0),
  tagline text NOT NULL DEFAULT 'Wholesale & neighborhood provision supplier',
  area text NOT NULL CHECK (char_length(trim(area)) > 0),
  phone text NOT NULL CHECK (char_length(trim(phone)) > 0),
  gst_number text NOT NULL DEFAULT 'Not provided',
  pickup_hours text NOT NULL DEFAULT '7:00 AM – 8:00 PM',
  delivery_radius_km numeric(6,2) NOT NULL DEFAULT 5 CHECK (delivery_radius_km > 0),
  specialties text[] NOT NULL DEFAULT '{}',
  is_active boolean NOT NULL DEFAULT true,
  legacy_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_shops_owner
  ON public.shops (owner_user_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_shops_legacy
  ON public.shops (owner_user_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

CREATE TRIGGER trg_shops_updated_at
  BEFORE UPDATE ON public.shops
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.shop_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role text NOT NULL CHECK (member_role IN ('owner', 'manager', 'staff')),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_shop_member UNIQUE (shop_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_shop_members_user
  ON public.shop_members (user_id, shop_id);

-- Enforce a single primary 'owner' membership per shop; additional trusted members use 'manager' or 'staff'.
CREATE UNIQUE INDEX IF NOT EXISTS uq_shop_single_primary_owner
  ON public.shop_members (shop_id)
  WHERE member_role = 'owner';

CREATE OR REPLACE FUNCTION public.auto_add_shop_owner_member()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.shop_members (shop_id, user_id, member_role)
  VALUES (NEW.id, NEW.owner_user_id, 'owner')
  ON CONFLICT (shop_id, user_id) DO UPDATE SET member_role = 'owner';
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_shops_auto_owner_member
  AFTER INSERT ON public.shops
  FOR EACH ROW
  EXECUTE FUNCTION public.auto_add_shop_owner_member();

-- Protect primary owner assignment across `shops` and `shop_members`:
-- 1. Non-privileged callers cannot transfer `shops.owner_user_id`.
-- 2. `shop_members` cannot reassign `shop_id` on any member row.
-- 3. `shop_members` with `member_role = 'owner'` must always match `shops.owner_user_id`.
-- 4. Primary owner membership cannot be removed or demoted while the shop exists.
CREATE OR REPLACE FUNCTION public.protect_shop_ownership()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_shop_owner uuid;
BEGIN
  IF TG_TABLE_NAME = 'shops' AND TG_OP = 'UPDATE' THEN
    IF NEW.owner_user_id IS DISTINCT FROM OLD.owner_user_id
       AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
      RAISE EXCEPTION 'Direct transfer of shop ownership is not allowed';
    END IF;
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'shop_members' THEN
    IF TG_OP = 'INSERT' THEN
      IF NEW.member_role = 'owner' THEN
        SELECT s.owner_user_id INTO v_shop_owner FROM public.shops s WHERE s.id = NEW.shop_id;
        IF v_shop_owner IS DISTINCT FROM NEW.user_id THEN
          RAISE EXCEPTION 'Additional owner memberships are not permitted; invite members as manager or staff';
        END IF;
      END IF;
      RETURN NEW;
    END IF;

    IF TG_OP = 'DELETE' THEN
      IF EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id = OLD.shop_id AND s.owner_user_id = OLD.user_id
      ) THEN
        RAISE EXCEPTION 'Cannot remove primary shop owner from shop_members';
      END IF;
      RETURN OLD;
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF NEW.shop_id IS DISTINCT FROM OLD.shop_id THEN
        RAISE EXCEPTION 'Cannot reassign a shop_members row to another shop';
      END IF;

      IF EXISTS (
        SELECT 1 FROM public.shops s
        WHERE s.id = OLD.shop_id AND s.owner_user_id = OLD.user_id
      ) AND (NEW.member_role IS DISTINCT FROM 'owner' OR NEW.user_id IS DISTINCT FROM OLD.user_id) THEN
        RAISE EXCEPTION 'Cannot demote or reassign primary shop owner membership';
      END IF;

      IF NEW.member_role = 'owner' THEN
        SELECT s.owner_user_id INTO v_shop_owner FROM public.shops s WHERE s.id = NEW.shop_id;
        IF v_shop_owner IS DISTINCT FROM NEW.user_id THEN
          RAISE EXCEPTION 'Additional owner memberships are not permitted; use manager or staff role';
        END IF;
      END IF;

      RETURN NEW;
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE TRIGGER trg_shops_protect_owner
  BEFORE UPDATE ON public.shops
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_shop_ownership();

CREATE TRIGGER trg_shop_members_protect_owner
  BEFORE INSERT OR UPDATE OR DELETE ON public.shop_members
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_shop_ownership();

CREATE TABLE IF NOT EXISTS public.shop_branches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  branch_code text NOT NULL CHECK (char_length(trim(branch_code)) > 0),
  area text NOT NULL CHECK (char_length(trim(area)) > 0),
  address text NOT NULL CHECK (char_length(trim(address)) > 0),
  manager_name text NOT NULL CHECK (char_length(trim(manager_name)) > 0),
  phone text NOT NULL CHECK (char_length(trim(phone)) > 0),
  operating_hours text NOT NULL DEFAULT '7:00 AM – 8:00 PM',
  latitude double precision,
  longitude double precision,
  is_active boolean NOT NULL DEFAULT true,
  is_discoverable boolean NOT NULL DEFAULT true,
  is_primary boolean NOT NULL DEFAULT false,
  legacy_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_branch_shop_code UNIQUE (shop_id, branch_code),
  CONSTRAINT uq_branch_id_shop UNIQUE (id, shop_id),
  CONSTRAINT chk_branch_coords_pair CHECK (
    (latitude IS NULL AND longitude IS NULL)
    OR (
      latitude IS NOT NULL
      AND longitude IS NOT NULL
      AND latitude BETWEEN -90 AND 90
      AND longitude BETWEEN -180 AND 180
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_shop_branches_shop
  ON public.shop_branches (shop_id);

CREATE INDEX IF NOT EXISTS idx_shop_branches_discoverable
  ON public.shop_branches (is_active, is_discoverable)
  WHERE is_active = true AND is_discoverable = true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_branches_legacy
  ON public.shop_branches (shop_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

CREATE TRIGGER trg_shop_branches_updated_at
  BEFORE UPDATE ON public.shop_branches
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 4. Buyer-Shop Connections
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.buyer_shop_connections (
  location_id uuid NOT NULL REFERENCES public.business_locations(id) ON DELETE CASCADE,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  connected_by_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (location_id, shop_id)
);

CREATE INDEX IF NOT EXISTS idx_buyer_shop_connections_shop
  ON public.buyer_shop_connections (shop_id);

-- ---------------------------------------------------------------------------
-- 5. Hybrid Common Catalogue, Shop Listings, Inventory & Product Requests
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.common_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  brand text,
  category text NOT NULL CHECK (
    category IN (
      'Grains & Rice',
      'Pulses & Dals',
      'Cooking Oils & Ghee',
      'Flours & Sooji',
      'Spices & Masala',
      'Dairy & Beverages'
    )
  ),
  pack_size text NOT NULL CHECK (char_length(trim(pack_size)) > 0),
  unit text NOT NULL CHECK (char_length(trim(unit)) > 0),
  source text NOT NULL DEFAULT 'curated' CHECK (source IN ('curated', 'shop', 'request')),
  is_approved boolean NOT NULL DEFAULT true,
  created_by_shop_id uuid REFERENCES public.shops(id) ON DELETE SET NULL,
  created_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  legacy_client_id text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_common_products_normalized_identity
  ON public.common_products (
    lower(trim(name)),
    COALESCE(lower(trim(brand)), ''),
    category,
    lower(trim(pack_size)),
    lower(trim(unit))
  );

CREATE INDEX IF NOT EXISTS idx_common_products_approved_category
  ON public.common_products (is_approved, category);

CREATE TABLE IF NOT EXISTS public.shop_products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  common_product_id uuid NOT NULL REFERENCES public.common_products(id) ON DELETE RESTRICT,
  sku text NOT NULL CHECK (char_length(trim(sku)) > 0),
  wholesale_price numeric(12,2) NOT NULL CHECK (wholesale_price > 0),
  mrp numeric(12,2) NOT NULL CHECK (mrp >= 0),
  is_active boolean NOT NULL DEFAULT true,
  legacy_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_shop_product_common UNIQUE (shop_id, common_product_id),
  CONSTRAINT uq_shop_product_sku UNIQUE (shop_id, sku),
  CONSTRAINT uq_shop_product_id_shop UNIQUE (id, shop_id),
  CONSTRAINT uq_shop_product_id_shop_common UNIQUE (id, shop_id, common_product_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_shop_products_legacy
  ON public.shop_products (shop_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.enforce_approved_common_product()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_approved boolean;
BEGIN
  IF TG_OP = 'UPDATE' AND NEW.shop_id IS DISTINCT FROM OLD.shop_id THEN
    RAISE EXCEPTION 'Cannot move a shop listing to another shop';
  END IF;

  SELECT cp.is_approved INTO v_approved
  FROM public.common_products cp
  WHERE cp.id = NEW.common_product_id;

  IF NOT COALESCE(v_approved, false) THEN
    RAISE EXCEPTION 'Shop listings can only reference approved shared common_products';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_shop_products_require_approved_common
  BEFORE INSERT OR UPDATE ON public.shop_products
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_approved_common_product();

CREATE TRIGGER trg_shop_products_updated_at
  BEFORE UPDATE ON public.shop_products
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.branch_inventory (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL,
  shop_product_id uuid NOT NULL,
  stock_quantity integer NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reorder_threshold integer NOT NULL DEFAULT 0 CHECK (reorder_threshold >= 0),
  legacy_client_id text,
  last_updated timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_branch_inventory_listing UNIQUE (branch_id, shop_product_id),
  CONSTRAINT uq_inv_id_shop_branch_sp UNIQUE (id, shop_id, branch_id, shop_product_id),
  CONSTRAINT fk_inv_branch_same_shop FOREIGN KEY (branch_id, shop_id)
    REFERENCES public.shop_branches(id, shop_id) ON DELETE CASCADE,
  CONSTRAINT fk_inv_sp_same_shop FOREIGN KEY (shop_product_id, shop_id)
    REFERENCES public.shop_products(id, shop_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_branch_inventory_shop_branch
  ON public.branch_inventory (shop_id, branch_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_branch_inventory_legacy
  ON public.branch_inventory (shop_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.product_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_by_role text NOT NULL CHECK (requested_by_role IN ('buyer', 'shopkeeper')),
  requested_by_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_by_shop_id uuid REFERENCES public.shops(id) ON DELETE CASCADE,
  requested_by_location_id uuid REFERENCES public.business_locations(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) > 0),
  brand text,
  category text NOT NULL CHECK (
    category IN (
      'Grains & Rice',
      'Pulses & Dals',
      'Cooking Oils & Ghee',
      'Flours & Sooji',
      'Spices & Masala',
      'Dairy & Beverages'
    )
  ),
  pack_size text NOT NULL CHECK (char_length(trim(pack_size)) > 0),
  unit text NOT NULL CHECK (char_length(trim(unit)) > 0),
  notes text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  resolved_common_product_id uuid REFERENCES public.common_products(id) ON DELETE SET NULL,
  reviewed_by_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  legacy_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz,
  CONSTRAINT chk_product_request_requester_scope CHECK (
    (requested_by_role = 'shopkeeper' AND requested_by_shop_id IS NOT NULL AND requested_by_location_id IS NULL)
    OR (requested_by_role = 'buyer' AND requested_by_location_id IS NOT NULL AND requested_by_shop_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_product_requests_status
  ON public.product_requests (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_requests_shop
  ON public.product_requests (requested_by_shop_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_product_requests_location
  ON public.product_requests (requested_by_location_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_product_requests_legacy
  ON public.product_requests (requested_by_user_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

-- ---------------------------------------------------------------------------
-- 6. Branch-Specific Carts & Relational-Integrity-Locked Cart Items
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.branch_carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  location_id uuid NOT NULL REFERENCES public.business_locations(id) ON DELETE CASCADE,
  shop_id uuid NOT NULL REFERENCES public.shops(id) ON DELETE CASCADE,
  branch_id uuid NOT NULL,
  notes text,
  legacy_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_branch_cart_scope UNIQUE (location_id, shop_id, branch_id),
  CONSTRAINT uq_branch_cart_id_shop_branch UNIQUE (id, shop_id, branch_id),
  CONSTRAINT fk_cart_branch_same_shop FOREIGN KEY (branch_id, shop_id)
    REFERENCES public.shop_branches(id, shop_id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_branch_carts_location
  ON public.branch_carts (location_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_branch_carts_legacy
  ON public.branch_carts (location_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

CREATE TRIGGER trg_branch_carts_updated_at
  BEFORE UPDATE ON public.branch_carts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.cart_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id uuid NOT NULL,
  shop_id uuid NOT NULL,
  branch_id uuid NOT NULL,
  inventory_id uuid NOT NULL,
  shop_product_id uuid NOT NULL,
  common_product_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_price_snapshot numeric(12,2) NOT NULL CHECK (unit_price_snapshot >= 0),
  mrp_snapshot numeric(12,2) NOT NULL CHECK (mrp_snapshot >= 0),
  added_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_cart_item_inventory UNIQUE (cart_id, inventory_id),
  CONSTRAINT fk_ci_cart_exact_scope FOREIGN KEY (cart_id, shop_id, branch_id)
    REFERENCES public.branch_carts(id, shop_id, branch_id) ON DELETE CASCADE,
  CONSTRAINT fk_ci_inv_exact_scope FOREIGN KEY (inventory_id, shop_id, branch_id, shop_product_id)
    REFERENCES public.branch_inventory(id, shop_id, branch_id, shop_product_id) ON DELETE CASCADE,
  CONSTRAINT fk_ci_sp_exact_common FOREIGN KEY (shop_product_id, shop_id, common_product_id)
    REFERENCES public.shop_products(id, shop_id, common_product_id) ON DELETE CASCADE
);

CREATE OR REPLACE FUNCTION public.enforce_cart_item_integrity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_cart public.branch_carts%ROWTYPE;
  v_inv public.branch_inventory%ROWTYPE;
  v_sp public.shop_products%ROWTYPE;
  v_cp_approved boolean;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.cart_id IS DISTINCT FROM OLD.cart_id
       OR NEW.inventory_id IS DISTINCT FROM OLD.inventory_id THEN
      RAISE EXCEPTION 'Cannot reassign cart item to a different cart or inventory row';
    END IF;
    NEW.shop_id := OLD.shop_id;
    NEW.branch_id := OLD.branch_id;
    NEW.shop_product_id := OLD.shop_product_id;
    NEW.common_product_id := OLD.common_product_id;

    IF NEW.unit_price_snapshot IS DISTINCT FROM OLD.unit_price_snapshot
       OR NEW.mrp_snapshot IS DISTINCT FROM OLD.mrp_snapshot THEN
      SELECT * INTO v_sp FROM public.shop_products WHERE id = OLD.shop_product_id;
      IF NOT FOUND OR NOT v_sp.is_active THEN
        RAISE EXCEPTION 'Cannot sync pricing for an unavailable or inactive product';
      END IF;
      NEW.unit_price_snapshot := v_sp.wholesale_price;
      NEW.mrp_snapshot := v_sp.mrp;
    END IF;

    NEW.updated_at := now();
    RETURN NEW;
  END IF;

  SELECT * INTO v_cart FROM public.branch_carts WHERE id = NEW.cart_id FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Target branch cart does not exist';
  END IF;

  SELECT * INTO v_inv FROM public.branch_inventory WHERE id = NEW.inventory_id FOR SHARE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventory listing does not exist';
  END IF;

  IF v_inv.shop_id <> v_cart.shop_id OR v_inv.branch_id <> v_cart.branch_id THEN
    RAISE EXCEPTION 'Inventory listing does not belong to this cart shop and branch';
  END IF;

  SELECT * INTO v_sp FROM public.shop_products WHERE id = v_inv.shop_product_id FOR SHARE;
  IF NOT FOUND OR NOT v_sp.is_active THEN
    RAISE EXCEPTION 'Product listing is unavailable or inactive';
  END IF;

  SELECT cp.is_approved INTO v_cp_approved
  FROM public.common_products cp
  WHERE cp.id = v_sp.common_product_id;

  IF NOT COALESCE(v_cp_approved, false) THEN
    RAISE EXCEPTION 'Common catalogue product is not approved';
  END IF;

  IF v_inv.stock_quantity < NEW.quantity THEN
    RAISE EXCEPTION 'Requested quantity exceeds current branch stock';
  END IF;

  NEW.shop_id := v_cart.shop_id;
  NEW.branch_id := v_cart.branch_id;
  NEW.shop_product_id := v_inv.shop_product_id;
  NEW.common_product_id := v_sp.common_product_id;
  NEW.unit_price_snapshot := v_sp.wholesale_price;
  NEW.mrp_snapshot := v_sp.mrp;
  NEW.added_at := COALESCE(NEW.added_at, now());
  NEW.updated_at := now();

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_cart_items_integrity
  BEFORE INSERT OR UPDATE ON public.cart_items
  FOR EACH ROW
  EXECUTE FUNCTION public.enforce_cart_item_integrity();

-- ---------------------------------------------------------------------------
-- 7. Orders, Secret Pickup Vault, Order Item Snapshots & Inventory Ledger
-- ---------------------------------------------------------------------------

-- `orders` omits plaintext pickup codes; column-level GRANT SELECT also excludes
-- `pickup_code_hash`, `pickup_attempts`, `pickup_last_failed_at`, and `pickup_locked_until`.
CREATE TABLE IF NOT EXISTS public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number text NOT NULL UNIQUE DEFAULT public.generate_order_number(),
  pickup_code_hash text NOT NULL CHECK (char_length(trim(pickup_code_hash)) >= 20),
  pickup_attempts integer NOT NULL DEFAULT 0 CHECK (pickup_attempts >= 0),
  pickup_last_failed_at timestamptz,
  pickup_locked_until timestamptz,
  location_id uuid REFERENCES public.business_locations(id) ON DELETE SET NULL,
  shop_id uuid REFERENCES public.shops(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES public.shop_branches(id) ON DELETE SET NULL,
  created_by_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  location_name text NOT NULL,
  location_area text NOT NULL,
  location_address text NOT NULL,
  shop_name text NOT NULL,
  branch_name text NOT NULL,
  branch_code text NOT NULL,
  branch_address text NOT NULL,
  branch_phone text NOT NULL,
  item_count integer NOT NULL CHECK (item_count > 0),
  total_units integer NOT NULL CHECK (total_units > 0),
  subtotal numeric(12,2) NOT NULL CHECK (subtotal >= 0),
  mrp_total numeric(12,2) NOT NULL CHECK (mrp_total >= 0),
  total_savings numeric(12,2) NOT NULL CHECK (total_savings >= 0),
  status text NOT NULL DEFAULT 'pending_confirmation' CHECK (
    status IN (
      'pending_confirmation',
      'confirmed',
      'packing',
      'ready_for_pickup',
      'completed',
      'cancelled'
    )
  ),
  stock_deducted boolean NOT NULL DEFAULT false,
  stock_restored boolean NOT NULL DEFAULT false,
  notes text,
  legacy_client_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  confirmed_at timestamptz,
  ready_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz
);

CREATE INDEX IF NOT EXISTS idx_orders_location_created
  ON public.orders (location_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_orders_shop_branch_created
  ON public.orders (shop_id, branch_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_legacy
  ON public.orders (created_by_user_id, legacy_client_id)
  WHERE legacy_client_id IS NOT NULL;

CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.order_pickup_secrets (
  order_id uuid PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  location_id uuid REFERENCES public.business_locations(id) ON DELETE CASCADE,
  buyer_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  pickup_code text NOT NULL CHECK (pickup_code ~ '^[0-9]{6}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  inventory_id uuid REFERENCES public.branch_inventory(id) ON DELETE SET NULL,
  shop_product_id uuid REFERENCES public.shop_products(id) ON DELETE SET NULL,
  common_product_id uuid REFERENCES public.common_products(id) ON DELETE SET NULL,
  sku text NOT NULL,
  product_name text NOT NULL,
  brand text,
  category text NOT NULL,
  pack_size text NOT NULL,
  unit text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0),
  unit_wholesale_price numeric(12,2) NOT NULL CHECK (unit_wholesale_price >= 0),
  unit_mrp numeric(12,2) NOT NULL CHECK (unit_mrp >= 0),
  line_total numeric(12,2) NOT NULL CHECK (line_total >= 0),
  line_mrp_total numeric(12,2) NOT NULL CHECK (line_mrp_total >= 0)
);

CREATE INDEX IF NOT EXISTS idx_order_items_order
  ON public.order_items (order_id);

CREATE INDEX IF NOT EXISTS idx_order_items_inventory
  ON public.order_items (inventory_id)
  WHERE inventory_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.inventory_ledger (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  inventory_id uuid REFERENCES public.branch_inventory(id) ON DELETE SET NULL,
  inventory_ref_id uuid NOT NULL,
  shop_id uuid REFERENCES public.shops(id) ON DELETE SET NULL,
  branch_id uuid REFERENCES public.shop_branches(id) ON DELETE SET NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('order_deduct', 'order_restore')),
  quantity_delta integer NOT NULL CHECK (quantity_delta <> 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_inventory_ledger_once UNIQUE (order_id, inventory_ref_id, movement_type)
);

CREATE INDEX IF NOT EXISTS idx_inventory_ledger_order
  ON public.inventory_ledger (order_id);

CREATE OR REPLACE FUNCTION public.prevent_inventory_delete_with_open_orders()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.inventory_id = OLD.id
      AND o.status IN ('pending_confirmation', 'confirmed', 'packing', 'ready_for_pickup')
  ) THEN
    RAISE EXCEPTION 'Cannot remove inventory listing while open orders still depend on it';
  END IF;
  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_branch_inventory_guard_open_orders
  BEFORE DELETE ON public.branch_inventory
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_inventory_delete_with_open_orders();

-- ---------------------------------------------------------------------------
-- 8. In-App Notifications, Push Outbox & Validated Device Subscriptions
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key text NOT NULL UNIQUE,
  recipient_type text NOT NULL CHECK (recipient_type IN ('buyer', 'shopkeeper', 'admin')),
  recipient_location_id uuid REFERENCES public.business_locations(id) ON DELETE CASCADE,
  recipient_shop_id uuid REFERENCES public.shops(id) ON DELETE CASCADE,
  recipient_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  message text NOT NULL,
  type text NOT NULL CHECK (
    type IN (
      'order_placed',
      'order_confirmed',
      'order_ready',
      'order_completed',
      'order_cancelled',
      'product_request_approved',
      'product_request_rejected'
    )
  ),
  related_order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  related_request_id uuid REFERENCES public.product_requests(id) ON DELETE CASCADE,
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_notification_recipient_scope CHECK (
    (recipient_type = 'buyer' AND recipient_location_id IS NOT NULL)
    OR (recipient_type = 'shopkeeper' AND recipient_shop_id IS NOT NULL)
    OR (recipient_type = 'admin')
  )
);

CREATE INDEX IF NOT EXISTS idx_notifications_buyer_location
  ON public.notifications (recipient_location_id, created_at DESC)
  WHERE recipient_type = 'buyer';

CREATE INDEX IF NOT EXISTS idx_notifications_shopkeeper_shop
  ON public.notifications (recipient_shop_id, created_at DESC)
  WHERE recipient_type = 'shopkeeper';

-- SECURITY INVOKER so `current_user` reflects the caller PostgreSQL role directly.
CREATE OR REPLACE FUNCTION public.protect_notification_immutability()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  IF current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.event_key IS DISTINCT FROM OLD.event_key
       OR NEW.recipient_type IS DISTINCT FROM OLD.recipient_type
       OR NEW.recipient_location_id IS DISTINCT FROM OLD.recipient_location_id
       OR NEW.recipient_shop_id IS DISTINCT FROM OLD.recipient_shop_id
       OR NEW.recipient_user_id IS DISTINCT FROM OLD.recipient_user_id
       OR NEW.title IS DISTINCT FROM OLD.title
       OR NEW.message IS DISTINCT FROM OLD.message
       OR NEW.type IS DISTINCT FROM OLD.type
       OR NEW.related_order_id IS DISTINCT FROM OLD.related_order_id
       OR NEW.related_request_id IS DISTINCT FROM OLD.related_request_id
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Only notification read status (is_read) may be updated by recipients';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notifications_protect_fields
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_notification_immutability();

CREATE TABLE IF NOT EXISTS public.push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  endpoint text NOT NULL UNIQUE CHECK (public.is_allowed_push_endpoint(endpoint)),
  p256dh text NOT NULL CHECK (p256dh ~ '^[A-Za-z0-9+/_-]{40,256}={0,2}$'),
  auth text NOT NULL CHECK (auth ~ '^[A-Za-z0-9+/_-]{16,64}={0,2}$'),
  user_agent text,
  device_label text,
  is_active boolean NOT NULL DEFAULT true,
  failure_count integer NOT NULL DEFAULT 0 CHECK (failure_count >= 0),
  last_error text,
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.validate_push_subscription_row()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
BEGIN
  IF NOT public.is_allowed_push_endpoint(NEW.endpoint) THEN
    RAISE EXCEPTION 'Push subscription endpoint must be a valid HTTPS Web Push service URL';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.user_id IS DISTINCT FROM OLD.user_id
     AND current_user NOT IN ('postgres', 'supabase_admin', 'service_role') THEN
    RAISE EXCEPTION 'Cannot transfer push subscription ownership';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_push_subscriptions_validate
  BEFORE INSERT OR UPDATE ON public.push_subscriptions
  FOR EACH ROW
  EXECUTE FUNCTION public.validate_push_subscription_row();

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_active_user
  ON public.push_subscriptions (user_id)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS public.notification_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  notification_id uuid NOT NULL UNIQUE REFERENCES public.notifications(id) ON DELETE CASCADE,
  recipient_type text NOT NULL CHECK (recipient_type IN ('buyer', 'shopkeeper', 'admin')),
  recipient_location_id uuid REFERENCES public.business_locations(id) ON DELETE CASCADE,
  recipient_shop_id uuid REFERENCES public.shops(id) ON DELETE CASCADE,
  recipient_user_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  push_title text NOT NULL,
  push_body text NOT NULL,
  target_url text NOT NULL DEFAULT '/notifications',
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'processing', 'sent', 'failed', 'dead_letter')
  ),
  attempts integer NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts integer NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notification_outbox_pending
  ON public.notification_outbox (status, next_attempt_at)
  WHERE status IN ('pending', 'failed');

CREATE TRIGGER trg_notification_outbox_updated_at
  BEFORE UPDATE ON public.notification_outbox
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'orders'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.orders;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
  END IF;
END;
$$;
