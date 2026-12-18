-- Phase 8A (Security Hardened v3): Row Level Security (RLS) Helpers, Column Grants & Policies

-- ---------------------------------------------------------------------------
-- Revoke All Default Table, Sequence & Function Privileges
-- ---------------------------------------------------------------------------

REVOKE ALL ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_order_number() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.generate_secure_pickup_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_allowed_push_endpoint(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_profile_admin_privilege() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.auto_add_shop_owner_member() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_shop_ownership() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_approved_common_product() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_cart_item_integrity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_inventory_delete_with_open_orders() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_notification_immutability() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_push_subscription_row() FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Column-Level & Minimal Table Grants for `authenticated`
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_locations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shops TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_branches TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.buyer_shop_connections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.common_products TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shop_products TO authenticated;

-- `branch_inventory`: buyers only receive SELECT on catalogue/cart fields;
-- `reorder_threshold` and `legacy_client_id` are excluded from direct SELECT and
-- returned strictly to verified shopkeepers via `get_shopkeeper_branch_inventory()`.
GRANT SELECT (id, shop_id, branch_id, shop_product_id, stock_quantity, last_updated)
  ON public.branch_inventory TO authenticated;
GRANT INSERT, UPDATE (stock_quantity, reorder_threshold), DELETE
  ON public.branch_inventory TO authenticated;

GRANT SELECT, INSERT, UPDATE ON public.product_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.branch_carts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cart_items TO authenticated;

-- `orders`: explicit column-level SELECT EXCLUDES `pickup_code_hash`, `pickup_attempts`,
-- `pickup_last_failed_at`, and `pickup_locked_until`.
GRANT SELECT (
  id,
  order_number,
  location_id,
  shop_id,
  branch_id,
  created_by_user_id,
  location_name,
  location_area,
  location_address,
  shop_name,
  branch_name,
  branch_code,
  branch_address,
  branch_phone,
  item_count,
  total_units,
  subtotal,
  mrp_total,
  total_savings,
  status,
  stock_deducted,
  stock_restored,
  notes,
  legacy_client_id,
  created_at,
  updated_at,
  confirmed_at,
  ready_at,
  completed_at,
  cancelled_at
) ON public.orders TO authenticated;

GRANT SELECT ON public.order_items TO authenticated;

-- `notifications`: strictly `SELECT` + column-level `UPDATE (is_read)`.
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO authenticated;

-- Zero authenticated/public/anon access to internal security tables
REVOKE ALL ON public.notification_outbox FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.order_pickup_secrets FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.inventory_ledger FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Security Helper Functions (SECURITY DEFINER + pinned search_path)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_location_owner(p_location_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.business_locations l
    WHERE l.id = p_location_id
      AND l.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_shop_member(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.shop_members sm
    WHERE sm.shop_id = p_shop_id
      AND sm.user_id = auth.uid()
      AND sm.member_role IN ('owner', 'manager', 'staff')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_shop_manager_or_owner(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.shop_members sm
    WHERE sm.shop_id = p_shop_id
      AND sm.user_id = auth.uid()
      AND sm.member_role IN ('owner', 'manager')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_shop_owner(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.shops s
    WHERE s.id = p_shop_id
      AND s.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_buyer_connected_to_shop(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.buyer_shop_connections c
    JOIN public.business_locations l ON l.id = c.location_id
    WHERE c.shop_id = p_shop_id
      AND l.owner_user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_shop_active_for_buyer(p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.shops s
    WHERE s.id = p_shop_id
      AND s.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_branch_of_shop(p_branch_id uuid, p_shop_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.shop_branches b
    JOIN public.shops s ON s.id = b.shop_id
    WHERE b.id = p_branch_id
      AND b.shop_id = p_shop_id
      AND b.is_active = true
      AND s.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_valid_buyer_cart_item(
  p_cart_id uuid,
  p_shop_id uuid,
  p_branch_id uuid,
  p_inventory_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.branch_carts bc
    JOIN public.business_locations l ON l.id = bc.location_id
    JOIN public.buyer_shop_connections c
      ON c.location_id = bc.location_id AND c.shop_id = bc.shop_id
    JOIN public.shops s ON s.id = bc.shop_id
    JOIN public.shop_branches b ON b.id = bc.branch_id AND b.shop_id = bc.shop_id
    JOIN public.branch_inventory inv
      ON inv.id = p_inventory_id
      AND inv.shop_id = bc.shop_id
      AND inv.branch_id = bc.branch_id
    JOIN public.shop_products sp ON sp.id = inv.shop_product_id
    JOIN public.common_products cp ON cp.id = sp.common_product_id
    WHERE bc.id = p_cart_id
      AND bc.shop_id = p_shop_id
      AND bc.branch_id = p_branch_id
      AND l.owner_user_id = auth.uid()
      AND s.is_active = true
      AND b.is_active = true
      AND sp.is_active = true
      AND cp.is_approved = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_platform_admin = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_location_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_shop_member(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_shop_manager_or_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_shop_owner(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_buyer_connected_to_shop(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_shop_active_for_buyer(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_active_branch_of_shop(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_valid_buyer_cart_item(uuid, uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.is_location_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_shop_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_shop_manager_or_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_shop_owner(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_buyer_connected_to_shop(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_shop_active_for_buyer(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_branch_of_shop(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_valid_buyer_cart_item(uuid, uuid, uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- ---------------------------------------------------------------------------
-- Enable RLS Across All 19 Tables
-- ---------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shops ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_branches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.buyer_shop_connections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.common_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shop_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.branch_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_pickup_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_outbox ENABLE ROW LEVEL SECURITY;

-- ---------------------------------------------------------------------------
-- 1. profiles
-- ---------------------------------------------------------------------------

CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY profiles_insert_own
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (id = auth.uid() AND is_platform_admin = false);

CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ---------------------------------------------------------------------------
-- 2. business_locations
-- ---------------------------------------------------------------------------

CREATE POLICY locations_select_own
  ON public.business_locations FOR SELECT
  TO authenticated
  USING (owner_user_id = auth.uid());

CREATE POLICY locations_insert_own
  ON public.business_locations FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY locations_update_own
  ON public.business_locations FOR UPDATE
  TO authenticated
  USING (owner_user_id = auth.uid())
  WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY locations_delete_own
  ON public.business_locations FOR DELETE
  TO authenticated
  USING (owner_user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. shops, shop_members & shop_branches
-- ---------------------------------------------------------------------------

CREATE POLICY shops_select_member_only
  ON public.shops FOR SELECT
  TO authenticated
  USING (public.is_shop_member(id));

CREATE POLICY shops_insert_own
  ON public.shops FOR INSERT
  TO authenticated
  WITH CHECK (owner_user_id = auth.uid());

CREATE POLICY shops_update_owner_only
  ON public.shops FOR UPDATE
  TO authenticated
  USING (public.is_shop_owner(id))
  WITH CHECK (public.is_shop_owner(id) AND owner_user_id = auth.uid());

CREATE POLICY shops_delete_owner_only
  ON public.shops FOR DELETE
  TO authenticated
  USING (public.is_shop_owner(id));

CREATE POLICY shop_members_select_own_or_owner
  ON public.shop_members FOR SELECT
  TO authenticated
  USING (user_id = auth.uid() OR public.is_shop_owner(shop_id));

-- Only shop owners can add/manage manager and staff members (primary owner enforced by trigger/unique index).
CREATE POLICY shop_members_insert_owner_only
  ON public.shop_members FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_shop_owner(shop_id)
    AND member_role IN ('manager', 'staff')
  );

CREATE POLICY shop_members_update_owner_only
  ON public.shop_members FOR UPDATE
  TO authenticated
  USING (public.is_shop_owner(shop_id))
  WITH CHECK (
    public.is_shop_owner(shop_id)
    AND member_role IN ('manager', 'staff')
  );

CREATE POLICY shop_members_delete_owner_only
  ON public.shop_members FOR DELETE
  TO authenticated
  USING (public.is_shop_owner(shop_id));

CREATE POLICY shop_branches_select_member_only
  ON public.shop_branches FOR SELECT
  TO authenticated
  USING (public.is_shop_member(shop_id));

CREATE POLICY shop_branches_insert_manager_or_owner
  ON public.shop_branches FOR INSERT
  TO authenticated
  WITH CHECK (public.is_shop_manager_or_owner(shop_id));

CREATE POLICY shop_branches_update_manager_or_owner
  ON public.shop_branches FOR UPDATE
  TO authenticated
  USING (public.is_shop_manager_or_owner(shop_id))
  WITH CHECK (public.is_shop_manager_or_owner(shop_id));

CREATE POLICY shop_branches_delete_manager_or_owner
  ON public.shop_branches FOR DELETE
  TO authenticated
  USING (public.is_shop_manager_or_owner(shop_id));

-- ---------------------------------------------------------------------------
-- 4. buyer_shop_connections
-- ---------------------------------------------------------------------------

CREATE POLICY connections_select_buyer_or_shop
  ON public.buyer_shop_connections FOR SELECT
  TO authenticated
  USING (
    public.is_location_owner(location_id)
    OR public.is_shop_member(shop_id)
  );

CREATE POLICY connections_insert_location_owner
  ON public.buyer_shop_connections FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_location_owner(location_id)
    AND connected_by_user_id = auth.uid()
    AND public.is_shop_active_for_buyer(shop_id)
  );

CREATE POLICY connections_delete_location_owner
  ON public.buyer_shop_connections FOR DELETE
  TO authenticated
  USING (public.is_location_owner(location_id));

-- ---------------------------------------------------------------------------
-- 5. common_products, shop_products, branch_inventory & product_requests
-- ---------------------------------------------------------------------------

CREATE POLICY common_products_select_approved_or_admin
  ON public.common_products FOR SELECT
  TO authenticated
  USING (is_approved = true OR public.is_platform_admin());

CREATE POLICY common_products_insert_admin_only
  ON public.common_products FOR INSERT
  TO authenticated
  WITH CHECK (public.is_platform_admin());

CREATE POLICY common_products_update_admin_only
  ON public.common_products FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

CREATE POLICY common_products_delete_admin_only
  ON public.common_products FOR DELETE
  TO authenticated
  USING (public.is_platform_admin());

CREATE POLICY shop_products_select_member_or_connected_buyer
  ON public.shop_products FOR SELECT
  TO authenticated
  USING (
    public.is_shop_member(shop_id)
    OR public.is_buyer_connected_to_shop(shop_id)
  );

CREATE POLICY shop_products_insert_manager_or_owner
  ON public.shop_products FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_shop_manager_or_owner(shop_id)
    AND EXISTS (
      SELECT 1 FROM public.common_products cp
      WHERE cp.id = common_product_id AND cp.is_approved = true
    )
  );

CREATE POLICY shop_products_update_manager_or_owner
  ON public.shop_products FOR UPDATE
  TO authenticated
  USING (public.is_shop_manager_or_owner(shop_id))
  WITH CHECK (
    public.is_shop_manager_or_owner(shop_id)
    AND EXISTS (
      SELECT 1 FROM public.common_products cp
      WHERE cp.id = common_product_id AND cp.is_approved = true
    )
  );

CREATE POLICY shop_products_delete_manager_or_owner
  ON public.shop_products FOR DELETE
  TO authenticated
  USING (public.is_shop_manager_or_owner(shop_id));

CREATE POLICY branch_inventory_select_member_or_connected_buyer
  ON public.branch_inventory FOR SELECT
  TO authenticated
  USING (
    public.is_shop_member(shop_id)
    OR public.is_buyer_connected_to_shop(shop_id)
  );

CREATE POLICY branch_inventory_insert_manager_or_owner
  ON public.branch_inventory FOR INSERT
  TO authenticated
  WITH CHECK (public.is_shop_manager_or_owner(shop_id));

CREATE POLICY branch_inventory_update_manager_or_owner
  ON public.branch_inventory FOR UPDATE
  TO authenticated
  USING (public.is_shop_manager_or_owner(shop_id))
  WITH CHECK (public.is_shop_manager_or_owner(shop_id));

CREATE POLICY branch_inventory_delete_manager_or_owner
  ON public.branch_inventory FOR DELETE
  TO authenticated
  USING (public.is_shop_manager_or_owner(shop_id));

CREATE POLICY product_requests_select_requester_or_admin
  ON public.product_requests FOR SELECT
  TO authenticated
  USING (
    public.is_platform_admin()
    OR requested_by_user_id = auth.uid()
    OR (requested_by_shop_id IS NOT NULL AND public.is_shop_member(requested_by_shop_id))
    OR (requested_by_location_id IS NOT NULL AND public.is_location_owner(requested_by_location_id))
  );

CREATE POLICY product_requests_insert_own
  ON public.product_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    requested_by_user_id = auth.uid()
    AND status = 'pending'
    AND resolved_common_product_id IS NULL
    AND reviewed_by_user_id IS NULL
    AND reviewed_at IS NULL
    AND (
      (
        requested_by_role = 'shopkeeper'
        AND requested_by_shop_id IS NOT NULL
        AND requested_by_location_id IS NULL
        AND public.is_shop_member(requested_by_shop_id)
      )
      OR (
        requested_by_role = 'buyer'
        AND requested_by_location_id IS NOT NULL
        AND requested_by_shop_id IS NULL
        AND public.is_location_owner(requested_by_location_id)
      )
    )
  );

CREATE POLICY product_requests_update_admin_only
  ON public.product_requests FOR UPDATE
  TO authenticated
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- ---------------------------------------------------------------------------
-- 6. branch_carts & cart_items
-- ---------------------------------------------------------------------------

CREATE POLICY branch_carts_manage_location_owner
  ON public.branch_carts FOR ALL
  TO authenticated
  USING (public.is_location_owner(location_id))
  WITH CHECK (
    public.is_location_owner(location_id)
    AND public.is_active_branch_of_shop(branch_id, shop_id)
    AND EXISTS (
      SELECT 1 FROM public.buyer_shop_connections c
      WHERE c.location_id = branch_carts.location_id
        AND c.shop_id = branch_carts.shop_id
    )
  );

CREATE POLICY cart_items_manage_location_owner
  ON public.cart_items FOR ALL
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.branch_carts bc
      WHERE bc.id = cart_items.cart_id
        AND public.is_location_owner(bc.location_id)
    )
  )
  WITH CHECK (
    public.is_valid_buyer_cart_item(cart_id, shop_id, branch_id, inventory_id)
  );

-- ---------------------------------------------------------------------------
-- 7. orders, order_items, order_pickup_secrets & inventory_ledger
-- ---------------------------------------------------------------------------

CREATE POLICY orders_select_buyer_or_shop
  ON public.orders FOR SELECT
  TO authenticated
  USING (
    (location_id IS NOT NULL AND public.is_location_owner(location_id))
    OR created_by_user_id = auth.uid()
    OR (shop_id IS NOT NULL AND public.is_shop_member(shop_id))
  );

CREATE POLICY order_items_select_buyer_or_shop
  ON public.order_items FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_items.order_id
        AND (
          (o.location_id IS NOT NULL AND public.is_location_owner(o.location_id))
          OR o.created_by_user_id = auth.uid()
          OR (o.shop_id IS NOT NULL AND public.is_shop_member(o.shop_id))
        )
    )
  );

-- ---------------------------------------------------------------------------
-- 8. notifications, push_subscriptions & notification_outbox
-- ---------------------------------------------------------------------------

CREATE POLICY notifications_select_recipient
  ON public.notifications FOR SELECT
  TO authenticated
  USING (
    (recipient_type = 'buyer' AND recipient_location_id IS NOT NULL AND public.is_location_owner(recipient_location_id))
    OR (recipient_type = 'shopkeeper' AND recipient_shop_id IS NOT NULL AND public.is_shop_member(recipient_shop_id))
    OR (recipient_type = 'admin' AND public.is_platform_admin())
  );

CREATE POLICY notifications_update_mark_read
  ON public.notifications FOR UPDATE
  TO authenticated
  USING (
    (recipient_type = 'buyer' AND recipient_location_id IS NOT NULL AND public.is_location_owner(recipient_location_id))
    OR (recipient_type = 'shopkeeper' AND recipient_shop_id IS NOT NULL AND public.is_shop_member(recipient_shop_id))
    OR (recipient_type = 'admin' AND public.is_platform_admin())
  )
  WITH CHECK (
    (recipient_type = 'buyer' AND recipient_location_id IS NOT NULL AND public.is_location_owner(recipient_location_id))
    OR (recipient_type = 'shopkeeper' AND recipient_shop_id IS NOT NULL AND public.is_shop_member(recipient_shop_id))
    OR (recipient_type = 'admin' AND public.is_platform_admin())
  );

CREATE POLICY push_subscriptions_manage_own
  ON public.push_subscriptions FOR ALL
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_allowed_push_endpoint(endpoint)
  );
