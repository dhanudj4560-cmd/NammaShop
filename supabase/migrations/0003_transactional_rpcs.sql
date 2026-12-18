-- Phase 8A (Security Hardened v3): Transactional RPC Functions & Protected Projections

-- ---------------------------------------------------------------------------
-- Internal Helper: Atomic In-App Notification + Privacy-Safe Push Outbox
-- Revoked from PUBLIC, anon, and authenticated; callable only by trusted RPCs.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public._enqueue_notification(
  p_event_key text,
  p_recipient_type text,
  p_recipient_location_id uuid,
  p_recipient_shop_id uuid,
  p_recipient_user_id uuid,
  p_title text,
  p_message text,
  p_type text,
  p_related_order_id uuid,
  p_related_request_id uuid,
  p_push_title text,
  p_push_body text,
  p_target_url text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_notification_id uuid;
BEGIN
  INSERT INTO public.notifications (
    event_key,
    recipient_type,
    recipient_location_id,
    recipient_shop_id,
    recipient_user_id,
    title,
    message,
    type,
    related_order_id,
    related_request_id
  )
  VALUES (
    p_event_key,
    p_recipient_type,
    p_recipient_location_id,
    p_recipient_shop_id,
    p_recipient_user_id,
    p_title,
    p_message,
    p_type,
    p_related_order_id,
    p_related_request_id
  )
  ON CONFLICT (event_key) DO NOTHING
  RETURNING id INTO v_notification_id;

  IF v_notification_id IS NOT NULL THEN
    INSERT INTO public.notification_outbox (
      notification_id,
      recipient_type,
      recipient_location_id,
      recipient_shop_id,
      recipient_user_id,
      push_title,
      push_body,
      target_url
    )
    VALUES (
      v_notification_id,
      p_recipient_type,
      p_recipient_location_id,
      p_recipient_shop_id,
      p_recipient_user_id,
      p_push_title,
      p_push_body,
      COALESCE(NULLIF(p_target_url, ''), '/notifications')
    )
    ON CONFLICT (notification_id) DO NOTHING;
  END IF;

  RETURN v_notification_id;
END;
$$;

REVOKE ALL ON FUNCTION public._enqueue_notification(
  text, text, uuid, uuid, uuid, text, text, text, uuid, uuid, text, text, text
) FROM PUBLIC, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 1. Authenticated Buyer Discovery & Connected Store Projections (Privacy-Safe)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_discoverable_branches()
RETURNS TABLE (
  shop_id uuid,
  shop_name text,
  tagline text,
  pickup_hours text,
  delivery_radius_km numeric,
  specialties text[],
  branch_id uuid,
  branch_name text,
  branch_code text,
  area text,
  address text,
  phone text,
  operating_hours text,
  is_primary boolean,
  latitude double precision,
  longitude double precision,
  has_coordinates boolean,
  active_product_count bigint
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required to browse Nearby Shops';
  END IF;

  RETURN QUERY
  SELECT
    s.id AS shop_id,
    s.name AS shop_name,
    s.tagline,
    s.pickup_hours,
    s.delivery_radius_km,
    s.specialties,
    b.id AS branch_id,
    b.name AS branch_name,
    b.branch_code,
    b.area,
    b.address,
    b.phone,
    b.operating_hours,
    b.is_primary,
    b.latitude,
    b.longitude,
    (b.latitude IS NOT NULL AND b.longitude IS NOT NULL) AS has_coordinates,
    COALESCE(cnt.active_count, 0)::bigint AS active_product_count
  FROM public.shop_branches b
  JOIN public.shops s ON s.id = b.shop_id
  LEFT JOIN (
    SELECT
      inv.branch_id,
      COUNT(*) AS active_count
    FROM public.branch_inventory inv
    JOIN public.shop_products sp ON sp.id = inv.shop_product_id
    WHERE sp.is_active = true
    GROUP BY inv.branch_id
  ) cnt ON cnt.branch_id = b.id
  WHERE s.is_active = true
    AND b.is_active = true
    AND b.is_discoverable = true
  ORDER BY s.name ASC, b.is_primary DESC, b.name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_discoverable_branches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_discoverable_branches() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_connected_shops()
RETURNS TABLE (
  shop_id uuid,
  shop_name text,
  tagline text,
  area text,
  phone text,
  pickup_hours text,
  delivery_radius_km numeric,
  specialties text[],
  is_active boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    s.id AS shop_id,
    s.name AS shop_name,
    s.tagline,
    s.area,
    s.phone,
    s.pickup_hours,
    s.delivery_radius_km,
    s.specialties,
    s.is_active
  FROM public.shops s
  WHERE s.is_active = true
    AND public.is_buyer_connected_to_shop(s.id)
  ORDER BY s.name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_connected_shops() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_connected_shops() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_connected_shop_branches()
RETURNS TABLE (
  branch_id uuid,
  shop_id uuid,
  branch_name text,
  branch_code text,
  area text,
  address text,
  phone text,
  operating_hours text,
  latitude double precision,
  longitude double precision,
  is_discoverable boolean,
  is_primary boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  RETURN QUERY
  SELECT
    b.id AS branch_id,
    b.shop_id,
    b.name AS branch_name,
    b.branch_code,
    b.area,
    b.address,
    b.phone,
    b.operating_hours,
    b.latitude,
    b.longitude,
    b.is_discoverable,
    b.is_primary
  FROM public.shop_branches b
  JOIN public.shops s ON s.id = b.shop_id
  WHERE s.is_active = true
    AND b.is_active = true
    AND public.is_buyer_connected_to_shop(b.shop_id)
  ORDER BY b.shop_id ASC, b.is_primary DESC, b.name ASC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_connected_shop_branches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_connected_shop_branches() TO authenticated;

-- ---------------------------------------------------------------------------
-- 2. Shopkeeper Inventory Read Projection (Preserves reorder_threshold & legacy_client_id)
-- Accessible strictly to verified shop members via `is_shop_member()`.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_shopkeeper_branch_inventory(
  p_shop_id uuid,
  p_branch_id uuid DEFAULT NULL
)
RETURNS TABLE (
  inventory_id uuid,
  shop_id uuid,
  branch_id uuid,
  shop_product_id uuid,
  stock_quantity integer,
  reorder_threshold integer,
  legacy_client_id text,
  last_updated timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_shop_member(p_shop_id) THEN
    RAISE EXCEPTION 'Unauthorized access to shop inventory details';
  END IF;

  RETURN QUERY
  SELECT
    inv.id AS inventory_id,
    inv.shop_id,
    inv.branch_id,
    inv.shop_product_id,
    inv.stock_quantity,
    inv.reorder_threshold,
    inv.legacy_client_id,
    inv.last_updated
  FROM public.branch_inventory inv
  WHERE inv.shop_id = p_shop_id
    AND (p_branch_id IS NULL OR inv.branch_id = p_branch_id)
  ORDER BY inv.last_updated DESC;
END;
$$;

REVOKE ALL ON FUNCTION public.get_shopkeeper_branch_inventory(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_shopkeeper_branch_inventory(uuid, uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 3. Buyer-Only Plaintext Pickup Code Retrieval
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.get_buyer_order_pickup_code(p_order_id uuid)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_code text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF NOT (
    (v_order.location_id IS NOT NULL AND public.is_location_owner(v_order.location_id))
    OR v_order.created_by_user_id = v_uid
  ) THEN
    RAISE EXCEPTION 'Only the buyer who owns this order may retrieve the pickup code';
  END IF;

  SELECT ops.pickup_code INTO v_code
  FROM public.order_pickup_secrets ops
  WHERE ops.order_id = p_order_id;

  RETURN v_code;
END;
$$;

REVOKE ALL ON FUNCTION public.get_buyer_order_pickup_code(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_buyer_order_pickup_code(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 4. Recipient-Restricted Mark Notification Read RPC
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.mark_notification_read_tx(p_notification_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_updated integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.notifications n
  SET is_read = true
  WHERE n.id = p_notification_id
    AND (
      (n.recipient_type = 'buyer' AND n.recipient_location_id IS NOT NULL AND public.is_location_owner(n.recipient_location_id))
      OR (n.recipient_type = 'shopkeeper' AND n.recipient_shop_id IS NOT NULL AND public.is_shop_member(n.recipient_shop_id))
      OR (n.recipient_type = 'admin' AND public.is_platform_admin())
    );

  GET DIAGNOSTICS v_updated = ROW_COUNT;
  RETURN v_updated > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.mark_notification_read_tx(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_notification_read_tx(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 5. Cart Price Synchronization (Authoritative Live Pricing)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.sync_cart_prices_tx(p_cart_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cart public.branch_carts%ROWTYPE;
  v_updated integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Authentication required.');
  END IF;

  SELECT * INTO v_cart FROM public.branch_carts WHERE id = p_cart_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Cart not found.');
  END IF;

  IF NOT public.is_location_owner(v_cart.location_id) THEN
    RAISE EXCEPTION 'Unauthorized cart access';
  END IF;

  UPDATE public.cart_items ci
  SET
    unit_price_snapshot = sp.wholesale_price,
    mrp_snapshot = sp.mrp,
    updated_at = now()
  FROM public.shop_products sp
  WHERE ci.cart_id = v_cart.id
    AND ci.shop_product_id = sp.id
    AND sp.shop_id = v_cart.shop_id
    AND sp.is_active = true
    AND (ci.unit_price_snapshot IS DISTINCT FROM sp.wholesale_price OR ci.mrp_snapshot IS DISTINCT FROM sp.mrp);

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN jsonb_build_object('ok', true, 'updatedItems', v_updated);
END;
$$;

REVOKE ALL ON FUNCTION public.sync_cart_prices_tx(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_cart_prices_tx(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 6. Atomic Order Placement From a Branch Cart
-- Canonical deterministic lock order to eliminate check-time/commit-time races
-- and prevent deadlocks:
--   1) branch_carts (FOR UPDATE)
--   2) business_locations -> shops -> shop_branches -> buyer_shop_connections (FOR SHARE)
--   3) common_products (FOR SHARE), shop_products (FOR SHARE), branch_inventory (FOR UPDATE),
--      and cart_items (FOR UPDATE) ordered deterministically by
--      (cp.id ASC, sp.id ASC, inv.id ASC, ci.id ASC).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.place_order_from_cart(
  p_cart_id uuid,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_cart public.branch_carts%ROWTYPE;
  v_location public.business_locations%ROWTYPE;
  v_shop public.shops%ROWTYPE;
  v_branch public.shop_branches%ROWTYPE;
  v_conn public.buyer_shop_connections%ROWTYPE;
  v_item record;
  v_item_count integer := 0;
  v_total_units integer := 0;
  v_subtotal numeric(12,2) := 0;
  v_mrp_total numeric(12,2) := 0;
  v_total_savings numeric(12,2) := 0;
  v_order_id uuid;
  v_order_number text;
  v_pickup_code text;
  v_pickup_hash text;
  v_deducted_rows integer := 0;
  v_notification_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Authentication required.');
  END IF;

  SELECT * INTO v_cart
  FROM public.branch_carts
  WHERE id = p_cart_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Cart was not found or was already placed.');
  END IF;

  IF NOT public.is_location_owner(v_cart.location_id) THEN
    RAISE EXCEPTION 'Unauthorized cart access';
  END IF;

  SELECT * INTO v_location
  FROM public.business_locations
  WHERE id = v_cart.location_id
  FOR SHARE;

  SELECT * INTO v_shop
  FROM public.shops
  WHERE id = v_cart.shop_id AND is_active = true
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'The selected shop is no longer active.');
  END IF;

  SELECT * INTO v_branch
  FROM public.shop_branches
  WHERE id = v_cart.branch_id AND shop_id = v_cart.shop_id AND is_active = true
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'The selected shop branch is unavailable.');
  END IF;

  -- Lock the buyer-shop connection row FOR SHARE so a concurrent disconnect waits or fails safely
  SELECT * INTO v_conn
  FROM public.buyer_shop_connections c
  WHERE c.location_id = v_cart.location_id
    AND c.shop_id = v_cart.shop_id
  FOR SHARE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Your buyer location is disconnected from this shop.');
  END IF;

  -- Lock common_products & shop_products (FOR SHARE) and branch_inventory & cart_items (FOR UPDATE)
  -- simultaneously in deterministic UUID order so prices, listing active flags, approval flags,
  -- stock quantities, and cart quantities cannot race between validation and deduction.
  DROP TABLE IF EXISTS pg_temp.tmp_locked_checkout_items;
  CREATE TEMP TABLE tmp_locked_checkout_items ON COMMIT DROP AS
  SELECT
    ci.id AS cart_item_id,
    ci.shop_id AS ci_shop_id,
    ci.branch_id AS ci_branch_id,
    ci.inventory_id,
    ci.shop_product_id AS ci_shop_product_id,
    ci.common_product_id AS ci_common_product_id,
    ci.quantity,
    ci.unit_price_snapshot,
    inv.shop_id AS inv_shop_id,
    inv.branch_id AS inv_branch_id,
    inv.shop_product_id AS inv_shop_product_id,
    inv.stock_quantity,
    sp.shop_id AS sp_shop_id,
    sp.common_product_id AS sp_common_product_id,
    sp.sku,
    sp.wholesale_price,
    sp.mrp,
    sp.is_active AS listing_active,
    cp.name AS product_name,
    cp.brand,
    cp.category,
    cp.pack_size,
    cp.unit,
    cp.is_approved AS common_approved
  FROM public.cart_items ci
  JOIN public.branch_inventory inv ON inv.id = ci.inventory_id
  JOIN public.shop_products sp ON sp.id = inv.shop_product_id
  JOIN public.common_products cp ON cp.id = sp.common_product_id
  WHERE ci.cart_id = v_cart.id
  ORDER BY cp.id ASC, sp.id ASC, inv.id ASC, ci.id ASC
  FOR SHARE OF cp, sp
  FOR UPDATE OF inv, ci;

  FOR v_item IN SELECT * FROM tmp_locked_checkout_items LOOP
    v_item_count := v_item_count + 1;

    IF v_item.ci_shop_id <> v_cart.shop_id
       OR v_item.ci_branch_id <> v_cart.branch_id
       OR v_item.inv_shop_id <> v_cart.shop_id
       OR v_item.inv_branch_id <> v_cart.branch_id
       OR v_item.inv_shop_product_id <> v_item.ci_shop_product_id
       OR v_item.sp_shop_id <> v_cart.shop_id
       OR v_item.sp_common_product_id <> v_item.ci_common_product_id THEN
      RAISE EXCEPTION 'Cart item failed relational branch and catalogue integrity check';
    END IF;

    IF NOT v_item.common_approved OR NOT v_item.listing_active THEN
      RETURN jsonb_build_object(
        'ok', false,
        'message', format('"%s" is currently inactive or unapproved and cannot be ordered.', v_item.product_name)
      );
    END IF;

    IF v_item.stock_quantity < v_item.quantity THEN
      RETURN jsonb_build_object(
        'ok', false,
        'message', format('Insufficient stock for "%s" (available: %s, requested: %s).', v_item.product_name, v_item.stock_quantity, v_item.quantity)
      );
    END IF;

    IF v_item.wholesale_price <> v_item.unit_price_snapshot THEN
      RETURN jsonb_build_object(
        'ok', false,
        'message', format('Price changed for "%s". Review and sync updated cart prices before checkout.', v_item.product_name)
      );
    END IF;

    v_total_units := v_total_units + v_item.quantity;
    v_subtotal := v_subtotal + (v_item.wholesale_price * v_item.quantity);
    v_mrp_total := v_mrp_total + (GREATEST(v_item.mrp, v_item.wholesale_price) * v_item.quantity);
  END LOOP;

  IF v_item_count = 0 THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Your branch cart is empty.');
  END IF;

  v_total_savings := GREATEST(0, v_mrp_total - v_subtotal);
  v_order_number := public.generate_order_number();
  v_pickup_code := public.generate_secure_pickup_code();
  v_pickup_hash := crypt(v_pickup_code, gen_salt('bf', 8));

  INSERT INTO public.orders (
    order_number, pickup_code_hash, location_id, shop_id, branch_id, created_by_user_id,
    location_name, location_area, location_address, shop_name,
    branch_name, branch_code, branch_address, branch_phone,
    item_count, total_units, subtotal, mrp_total, total_savings,
    status, stock_deducted, stock_restored, notes
  )
  VALUES (
    v_order_number, v_pickup_hash, v_location.id, v_shop.id, v_branch.id, v_uid,
    v_location.name, v_location.area, v_location.address, v_shop.name,
    v_branch.name, v_branch.branch_code, v_branch.address, v_branch.phone,
    v_item_count, v_total_units, v_subtotal, v_mrp_total, v_total_savings,
    'pending_confirmation', true, false, COALESCE(NULLIF(trim(p_notes), ''), v_cart.notes)
  )
  RETURNING id INTO v_order_id;

  INSERT INTO public.order_pickup_secrets (order_id, location_id, buyer_user_id, pickup_code)
  VALUES (v_order_id, v_location.id, v_uid, v_pickup_code);

  INSERT INTO public.order_items (
    order_id, inventory_id, shop_product_id, common_product_id, sku, product_name,
    brand, category, pack_size, unit, quantity, unit_wholesale_price, unit_mrp,
    line_total, line_mrp_total
  )
  SELECT
    v_order_id, t.inventory_id, t.ci_shop_product_id, t.ci_common_product_id, t.sku, t.product_name,
    t.brand, t.category, t.pack_size, t.unit, t.quantity, t.wholesale_price, t.mrp,
    t.wholesale_price * t.quantity, GREATEST(t.mrp, t.wholesale_price) * t.quantity
  FROM tmp_locked_checkout_items t;

  UPDATE public.branch_inventory inv
  SET stock_quantity = inv.stock_quantity - t.quantity, last_updated = now()
  FROM tmp_locked_checkout_items t
  WHERE inv.id = t.inventory_id
    AND inv.shop_id = v_cart.shop_id
    AND inv.branch_id = v_cart.branch_id
    AND inv.stock_quantity >= t.quantity;

  GET DIAGNOSTICS v_deducted_rows = ROW_COUNT;
  IF v_deducted_rows <> v_item_count THEN
    RAISE EXCEPTION 'Stock deduction mismatch (% of % items deducted); transaction rolled back', v_deducted_rows, v_item_count;
  END IF;

  INSERT INTO public.inventory_ledger (order_id, inventory_id, inventory_ref_id, shop_id, branch_id, movement_type, quantity_delta)
  SELECT v_order_id, t.inventory_id, t.inventory_id, v_cart.shop_id, v_cart.branch_id, 'order_deduct', -t.quantity
  FROM tmp_locked_checkout_items t;

  DELETE FROM public.branch_carts WHERE id = v_cart.id;

  v_notification_id := public._enqueue_notification(
    'order_placed::shopkeeper::' || v_shop.id::text || '::' || v_order_id::text,
    'shopkeeper', NULL, v_shop.id, NULL,
    'New Branch Order Received',
    format('%s placed order %s for %s (%s).', v_location.name, v_order_number, v_branch.name, v_branch.branch_code),
    'order_placed', v_order_id, NULL,
    'New NammaShop Order',
    format('New order %s received for %s. Open NammaShop to review.', v_order_number, v_branch.name),
    '/shopkeeper/orders'
  );

  RETURN jsonb_build_object(
    'ok', true,
    'orderId', v_order_id,
    'orderNumber', v_order_number,
    'notificationId', v_notification_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.place_order_from_cart(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.place_order_from_cart(uuid, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 7. Atomic Order Cancellation & Verified Ledger-Backed Stock Restoration
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.cancel_order_tx(p_order_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_is_buyer boolean := false;
  v_is_shop boolean := false;
  v_expected_items integer := 0;
  v_lock_count integer := 0;
  v_restored_rows integer := 0;
  v_rec record;
  v_buyer_notif_id uuid;
  v_shop_notif_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Authentication required.');
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Order not found.');
  END IF;

  v_is_buyer := (v_order.location_id IS NOT NULL AND public.is_location_owner(v_order.location_id))
                OR v_order.created_by_user_id = v_uid;
  v_is_shop := v_order.shop_id IS NOT NULL AND public.is_shop_member(v_order.shop_id);

  IF NOT v_is_buyer AND NOT v_is_shop THEN
    RAISE EXCEPTION 'Unauthorized cancellation request';
  END IF;

  IF v_order.status = 'completed' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Completed orders cannot be cancelled.');
  END IF;

  IF v_order.status = 'cancelled' THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'orderId', v_order.id, 'status', 'cancelled');
  END IF;

  IF v_is_buyer AND NOT v_is_shop AND v_order.status NOT IN ('pending_confirmation', 'confirmed') THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Orders already packed or ready for pickup must be cancelled by the shopkeeper.');
  END IF;

  IF v_order.stock_deducted AND NOT v_order.stock_restored THEN
    SELECT COUNT(*) INTO v_expected_items
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id;

    v_lock_count := 0;
    FOR v_rec IN
      SELECT oi.id AS order_item_id, oi.inventory_id, oi.quantity
      FROM public.order_items oi
      JOIN public.branch_inventory inv ON inv.id = oi.inventory_id
      WHERE oi.order_id = v_order.id
        AND inv.shop_id = v_order.shop_id
        AND inv.branch_id = v_order.branch_id
      ORDER BY oi.inventory_id ASC
      FOR UPDATE OF inv
    LOOP
      v_lock_count := v_lock_count + 1;
    END LOOP;

    IF v_expected_items = 0 OR v_lock_count <> v_expected_items THEN
      RAISE EXCEPTION 'Cannot verify all branch inventory items for restoration (% of % found); cancellation rolled back', v_lock_count, v_expected_items;
    END IF;

    UPDATE public.branch_inventory inv
    SET stock_quantity = inv.stock_quantity + oi.quantity, last_updated = now()
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id
      AND oi.inventory_id = inv.id
      AND inv.shop_id = v_order.shop_id
      AND inv.branch_id = v_order.branch_id;

    GET DIAGNOSTICS v_restored_rows = ROW_COUNT;
    IF v_restored_rows <> v_expected_items THEN
      RAISE EXCEPTION 'Stock restoration mismatch (% of % items restored); cancellation rolled back', v_restored_rows, v_expected_items;
    END IF;

    INSERT INTO public.inventory_ledger (order_id, inventory_id, inventory_ref_id, shop_id, branch_id, movement_type, quantity_delta)
    SELECT v_order.id, oi.inventory_id, oi.inventory_id, v_order.shop_id, v_order.branch_id, 'order_restore', oi.quantity
    FROM public.order_items oi
    WHERE oi.order_id = v_order.id;
  END IF;

  UPDATE public.orders
  SET
    status = 'cancelled',
    stock_restored = CASE WHEN stock_deducted THEN true ELSE stock_restored END,
    cancelled_at = now()
  WHERE id = v_order.id;

  IF v_order.location_id IS NOT NULL THEN
    v_buyer_notif_id := public._enqueue_notification(
      'order_cancelled::buyer::' || v_order.location_id::text || '::' || v_order.id::text,
      'buyer', v_order.location_id, NULL, NULL,
      'Order Cancelled',
      format('Order %s (%s · %s) has been cancelled.', v_order.order_number, v_order.shop_name, v_order.branch_name),
      'order_cancelled', v_order.id, NULL,
      'Order Cancelled',
      format('Order %s has been cancelled. Open NammaShop for details.', v_order.order_number),
      '/buyer/orders'
    );
  END IF;

  IF v_order.shop_id IS NOT NULL THEN
    v_shop_notif_id := public._enqueue_notification(
      'order_cancelled::shopkeeper::' || v_order.shop_id::text || '::' || v_order.id::text,
      'shopkeeper', NULL, v_order.shop_id, NULL,
      'Order Cancelled',
      format('Order %s (%s · %s) was cancelled and branch stock was restored.', v_order.order_number, v_order.location_name, v_order.branch_name),
      'order_cancelled', v_order.id, NULL,
      'Order Cancelled',
      format('Order %s was cancelled. Open NammaShop for details.', v_order.order_number),
      '/shopkeeper/orders'
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true, 'orderId', v_order.id, 'status', 'cancelled',
    'buyerNotificationId', v_buyer_notif_id, 'shopNotificationId', v_shop_notif_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.cancel_order_tx(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cancel_order_tx(uuid) TO authenticated;

-- ---------------------------------------------------------------------------
-- 8. Atomic Shopkeeper Order Status Transitions, 6-Digit Validation & Rate Limit
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.transition_order_status(
  p_order_id uuid,
  p_next_status text,
  p_pickup_code text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_valid boolean := false;
  v_trimmed_code text;
  v_next_attempts integer;
  v_notif_type text;
  v_notif_title text;
  v_notif_message text;
  v_push_title text;
  v_push_body text;
  v_notif_id uuid;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Authentication required.');
  END IF;

  IF p_next_status = 'cancelled' THEN
    RETURN public.cancel_order_tx(p_order_id);
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Order not found.');
  END IF;

  IF v_order.shop_id IS NULL OR NOT public.is_shop_member(v_order.shop_id) THEN
    RAISE EXCEPTION 'Unauthorized shopkeeper status transition';
  END IF;

  IF v_order.status = 'completed' AND p_next_status = 'completed' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Order has already been completed.');
  END IF;

  IF v_order.status = p_next_status THEN
    RETURN jsonb_build_object('ok', true, 'idempotent', true, 'orderId', v_order.id, 'status', v_order.status);
  END IF;

  v_valid := (
    (v_order.status = 'pending_confirmation' AND p_next_status = 'confirmed')
    OR (v_order.status = 'confirmed' AND p_next_status IN ('packing', 'ready_for_pickup'))
    OR (v_order.status = 'packing' AND p_next_status = 'ready_for_pickup')
    OR (v_order.status = 'ready_for_pickup' AND p_next_status = 'completed')
  );

  IF NOT v_valid THEN
    RETURN jsonb_build_object('ok', false, 'message', format('Invalid order status transition from "%s" to "%s".', v_order.status, p_next_status));
  END IF;

  IF p_next_status = 'completed' THEN
    IF v_order.pickup_locked_until IS NOT NULL AND v_order.pickup_locked_until > now() THEN
      RETURN jsonb_build_object(
        'ok', false,
        'message', 'Too many incorrect pickup code attempts. Pickup verification is temporarily locked.'
      );
    END IF;

    v_trimmed_code := trim(COALESCE(p_pickup_code, ''));
    IF v_trimmed_code = '' THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Pickup code is required to complete this order.');
    END IF;

    -- Validate strict 6-digit format before invoking bcrypt hashing via pgcrypto crypt()
    IF v_trimmed_code !~ '^[0-9]{6}$' THEN
      RETURN jsonb_build_object('ok', false, 'message', 'Pickup code must be an exact 6-digit number.');
    END IF;

    -- Verify 6-digit pickup code against stored bcrypt hash via pgcrypto crypt()
    IF v_order.pickup_code_hash <> crypt(v_trimmed_code, v_order.pickup_code_hash) THEN
      v_next_attempts := v_order.pickup_attempts + 1;
      UPDATE public.orders
      SET
        pickup_attempts = v_next_attempts,
        pickup_last_failed_at = now(),
        pickup_locked_until = CASE
          WHEN v_next_attempts >= 5 THEN now() + interval '15 minutes'
          ELSE NULL
        END
      WHERE id = v_order.id;

      -- Return JSON so failed-attempt increment commits without rollback
      RETURN jsonb_build_object(
        'ok', false,
        'message', CASE
          WHEN v_next_attempts >= 5 THEN 'Too many incorrect pickup code attempts. Locked for 15 minutes.'
          ELSE format('Incorrect pickup code (%s of 5 attempts used).', v_next_attempts)
        END
      );
    END IF;
  END IF;

  UPDATE public.orders
  SET
    status = p_next_status,
    confirmed_at = CASE WHEN p_next_status = 'confirmed' THEN COALESCE(confirmed_at, now()) ELSE confirmed_at END,
    ready_at = CASE WHEN p_next_status = 'ready_for_pickup' THEN COALESCE(ready_at, now()) ELSE ready_at END,
    completed_at = CASE WHEN p_next_status = 'completed' THEN COALESCE(completed_at, now()) ELSE completed_at END,
    pickup_locked_until = CASE WHEN p_next_status = 'completed' THEN NULL ELSE pickup_locked_until END
  WHERE id = v_order.id;

  IF p_next_status = 'confirmed' THEN
    v_notif_type := 'order_confirmed';
    v_notif_title := 'Order Confirmed';
    v_notif_message := format('Order %s has been confirmed by %s (%s · %s).', v_order.order_number, v_order.shop_name, v_order.branch_name, v_order.branch_code);
    v_push_title := 'Order Confirmed';
    v_push_body := format('Order %s has been confirmed. Open NammaShop for status updates.', v_order.order_number);
  ELSIF p_next_status = 'ready_for_pickup' THEN
    v_notif_type := 'order_ready';
    v_notif_title := 'Order Ready for Pickup';
    v_notif_message := format('Order %s is ready for pickup at %s (%s). Open order details to view your pickup verification code.', v_order.order_number, v_order.shop_name, v_order.branch_name);
    v_push_title := 'Order Ready for Pickup';
    v_push_body := format('Order %s is ready for pickup. Open NammaShop to view pickup details.', v_order.order_number);
  ELSIF p_next_status = 'completed' THEN
    v_notif_type := 'order_completed';
    v_notif_title := 'Order Completed';
    v_notif_message := format('Pickup order %s from %s (%s) has been completed.', v_order.order_number, v_order.shop_name, v_order.branch_name);
    v_push_title := 'Order Completed';
    v_push_body := format('Order %s is marked completed. Open NammaShop to view your order history.', v_order.order_number);
  END IF;

  IF v_notif_type IS NOT NULL AND v_order.location_id IS NOT NULL THEN
    v_notif_id := public._enqueue_notification(
      v_notif_type || '::buyer::' || v_order.location_id::text || '::' || v_order.id::text,
      'buyer', v_order.location_id, NULL, NULL,
      v_notif_title, v_notif_message, v_notif_type, v_order.id, NULL,
      v_push_title, v_push_body, '/buyer/orders'
    );
  END IF;

  RETURN jsonb_build_object('ok', true, 'orderId', v_order.id, 'status', p_next_status, 'notificationId', v_notif_id);
END;
$$;

REVOKE ALL ON FUNCTION public.transition_order_status(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.transition_order_status(uuid, text, text) TO authenticated;

-- ---------------------------------------------------------------------------
-- 9. Platform-Admin-Only Product Request Review (Approves Existing Unapproved Matches)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.review_product_request(
  p_request_id uuid,
  p_decision text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_req public.product_requests%ROWTYPE;
  v_common_id uuid;
  v_common_approved boolean;
  v_notif_id uuid;
  v_notif_type text;
  v_notif_title text;
  v_notif_message text;
  v_push_body text;
BEGIN
  IF v_uid IS NULL OR NOT public.is_platform_admin() THEN
    RAISE EXCEPTION 'Only authenticated platform administrators can review product requests';
  END IF;

  IF p_decision NOT IN ('approved', 'rejected') THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Decision must be "approved" or "rejected".');
  END IF;

  SELECT * INTO v_req FROM public.product_requests WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'message', 'Product request not found.');
  END IF;

  IF v_req.status <> 'pending' THEN
    RETURN jsonb_build_object('ok', false, 'message', 'This product request has already been reviewed.');
  END IF;

  IF p_decision = 'approved' THEN
    SELECT cp.id, cp.is_approved
    INTO v_common_id, v_common_approved
    FROM public.common_products cp
    WHERE lower(trim(cp.name)) = lower(trim(v_req.name))
      AND COALESCE(lower(trim(cp.brand)), '') = COALESCE(lower(trim(v_req.brand)), '')
      AND cp.category = v_req.category
      AND lower(trim(cp.pack_size)) = lower(trim(v_req.pack_size))
      AND lower(trim(cp.unit)) = lower(trim(v_req.unit))
    FOR UPDATE
    LIMIT 1;

    IF v_common_id IS NULL THEN
      INSERT INTO public.common_products (
        name, brand, category, pack_size, unit, source, is_approved,
        created_by_shop_id, created_by_user_id
      )
      VALUES (
        trim(v_req.name), NULLIF(trim(COALESCE(v_req.brand, '')), ''),
        v_req.category, trim(v_req.pack_size), trim(v_req.unit),
        'request', true, v_req.requested_by_shop_id, v_req.requested_by_user_id
      )
      ON CONFLICT DO NOTHING
      RETURNING id INTO v_common_id;

      IF v_common_id IS NULL THEN
        SELECT cp.id, cp.is_approved
        INTO v_common_id, v_common_approved
        FROM public.common_products cp
        WHERE lower(trim(cp.name)) = lower(trim(v_req.name))
          AND COALESCE(lower(trim(cp.brand)), '') = COALESCE(lower(trim(v_req.brand)), '')
          AND cp.category = v_req.category
          AND lower(trim(cp.pack_size)) = lower(trim(v_req.pack_size))
          AND lower(trim(cp.unit)) = lower(trim(v_req.unit))
        FOR UPDATE
        LIMIT 1;
      ELSE
        v_common_approved := true;
      END IF;
    END IF;

    -- Ensure an existing matching common product with is_approved = false becomes approved
    IF v_common_id IS NOT NULL AND NOT COALESCE(v_common_approved, false) THEN
      UPDATE public.common_products
      SET is_approved = true
      WHERE id = v_common_id;
    END IF;
  END IF;

  UPDATE public.product_requests
  SET
    status = p_decision,
    resolved_common_product_id = COALESCE(v_common_id, resolved_common_product_id),
    reviewed_by_user_id = v_uid,
    reviewed_at = now()
  WHERE id = v_req.id;

  IF p_decision = 'approved' THEN
    v_notif_type := 'product_request_approved';
    v_notif_title := 'Product Request Approved';
    v_notif_message := format('"%s" (%s %s) was approved and added to the shared common catalogue.', v_req.name, v_req.pack_size, v_req.unit);
    v_push_body := 'A requested product was approved. Open NammaShop to view the shared catalogue.';
  ELSE
    v_notif_type := 'product_request_rejected';
    v_notif_title := 'Product Request Rejected';
    v_notif_message := format('"%s" (%s %s) was not approved.', v_req.name, v_req.pack_size, v_req.unit);
    v_push_body := 'A product request status was updated. Open NammaShop to view details.';
  END IF;

  IF v_req.requested_by_role = 'shopkeeper' AND v_req.requested_by_shop_id IS NOT NULL THEN
    v_notif_id := public._enqueue_notification(
      v_notif_type || '::shopkeeper::' || v_req.requested_by_shop_id::text || '::' || v_req.id::text,
      'shopkeeper',
      NULL,
      v_req.requested_by_shop_id,
      NULL,
      v_notif_title,
      v_notif_message,
      v_notif_type,
      NULL,
      v_req.id,
      v_notif_title,
      v_push_body,
      '/shopkeeper/products#product-requests'
    );
  ELSIF v_req.requested_by_role = 'buyer' AND v_req.requested_by_location_id IS NOT NULL THEN
    v_notif_id := public._enqueue_notification(
      v_notif_type || '::buyer::' || v_req.requested_by_location_id::text || '::' || v_req.id::text,
      'buyer',
      v_req.requested_by_location_id,
      NULL,
      NULL,
      v_notif_title,
      v_notif_message,
      v_notif_type,
      NULL,
      v_req.id,
      v_notif_title,
      v_push_body,
      '/buyer/catalogue'
    );
  END IF;

  RETURN jsonb_build_object(
    'ok', true,
    'requestId', v_req.id,
    'status', p_decision,
    'commonProductId', v_common_id,
    'notificationId', v_notif_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.review_product_request(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.review_product_request(uuid, text) TO authenticated;
