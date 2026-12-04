-- The rules the Prisma schema cannot express. Every later migration must keep
-- them: prisma/README.md says how to check.
--
-- A CHECK passes when its result is NULL. Anything that may be empty is
-- therefore compared through COALESCE, IS NOT DISTINCT FROM or num_nonnulls.

-- ---------------------------------------------------------------------------
-- PRODUCTS
-- ---------------------------------------------------------------------------

ALTER TABLE "categories"
  ADD CONSTRAINT "categories_base_price_check" CHECK ("base_price" >= 0);

ALTER TABLE "variants"
  ADD CONSTRAINT "variants_price_check" CHECK ("price" >= 0),
  -- an own price exactly when the mode says so
  ADD CONSTRAINT "variants_price_mode_check"
    CHECK (("price_mode" = 'fixed') = ("price" IS NOT NULL)),
  -- this is what refuses to sell the last item twice
  ADD CONSTRAINT "variants_stock_qty_check" CHECK ("stock_qty" >= 0),
  ADD CONSTRAINT "variants_stock_mode_check"
    CHECK ("stock_mode" = 'tracked' OR "stock_qty" = 0);

ALTER TABLE "images"
  ADD CONSTRAINT "images_one_owner_check"
    CHECK (num_nonnulls("category_slug", "product_id", "artwork_id") = 1);

ALTER TABLE "image_files"
  ADD CONSTRAINT "image_files_path_check" CHECK ("path" LIKE '/%'),
  ADD CONSTRAINT "image_files_width_check" CHECK ("width" > 0),
  ADD CONSTRAINT "image_files_height_check" CHECK ("height" > 0);

ALTER TABLE "stock_movements"
  ADD CONSTRAINT "stock_movements_delta_check" CHECK (
    CASE
      WHEN "reason" = 'order' THEN "delta" < 0
      WHEN "reason" IN ('initial', 'restock', 'cancel') THEN "delta" > 0
      ELSE "delta" <> 0
    END
  ),
  ADD CONSTRAINT "stock_movements_order_line_check"
    CHECK ("reason" NOT IN ('order', 'cancel') OR "order_line_id" IS NOT NULL);

-- ---------------------------------------------------------------------------
-- STOCK
--
-- A movement is the only way to change a count. Adding one changes the count
-- in the same transaction, so the two always agree. The search_path is pinned
-- so that no other schema's tables can stand in for these.
--
-- The movement trigger says so through a setting that lasts one statement:
-- arpenart.stock_move is 'on' only while its own UPDATE runs. Any other
-- change to a count, from code or from another trigger, is refused. This
-- stops mistakes, not the database owner, who can switch triggers off.
-- ---------------------------------------------------------------------------

CREATE FUNCTION "apply_stock_movement"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE
  found_variant boolean;
BEGIN
  PERFORM set_config('arpenart.stock_move', 'on', true);
  UPDATE public.variants
     SET stock_qty = stock_qty + NEW.delta, updated_at = now()
   WHERE id = NEW.variant_id AND stock_mode = 'tracked';
  found_variant := FOUND;
  PERFORM set_config('arpenart.stock_move', '', true);
  IF NOT found_variant THEN
    RAISE EXCEPTION 'variant % does not track stock', NEW.variant_id
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END;
$$;

-- AFTER, not BEFORE: an insert that ON CONFLICT skips must change nothing
CREATE TRIGGER "stock_movements_apply"
  AFTER INSERT ON "stock_movements"
  FOR EACH ROW EXECUTE FUNCTION "apply_stock_movement"();

CREATE FUNCTION "refuse_stock_history_change"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  RAISE EXCEPTION 'stock movements cannot be changed or deleted; add a correction instead'
    USING ERRCODE = 'restrict_violation';
END;
$$;

CREATE TRIGGER "stock_movements_keep"
  BEFORE UPDATE OR DELETE ON "stock_movements"
  FOR EACH ROW EXECUTE FUNCTION "refuse_stock_history_change"();

CREATE TRIGGER "stock_movements_keep_all"
  BEFORE TRUNCATE ON "stock_movements"
  FOR EACH STATEMENT EXECUTE FUNCTION "refuse_stock_history_change"();

CREATE FUNCTION "refuse_direct_stock_change"() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  -- only apply_stock_movement turns arpenart.stock_move on
  IF (TG_OP = 'INSERT' AND NEW.stock_qty <> 0)
     OR (TG_OP = 'UPDATE' AND NEW.stock_qty IS DISTINCT FROM OLD.stock_qty
         AND COALESCE(current_setting('arpenart.stock_move', true), '') <> 'on')
  THEN
    RAISE EXCEPTION 'stock_qty cannot be set directly; add a stock movement instead'
      USING ERRCODE = 'restrict_violation';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "variants_stock_by_movement"
  BEFORE INSERT OR UPDATE ON "variants"
  FOR EACH ROW EXECUTE FUNCTION "refuse_direct_stock_change"();

-- ---------------------------------------------------------------------------
-- ORDERS AND MESSAGES
--
-- Nothing here may refuse an order that /api/order accepts. There are no
-- minimum lengths beyond "not empty" and no email or phone patterns: the
-- route owns those rules.
-- ---------------------------------------------------------------------------

ALTER TABLE "customers"
  ADD CONSTRAINT "customers_email_check" CHECK ("email" <> '' AND "email" = lower("email"));

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_amounts_check" CHECK (
    "delivery_price" >= 0 AND "goods_total" >= 0 AND "unpriced_lines" >= 0
    AND COALESCE("confirmed_total", 0) >= 0
  ),
  ADD CONSTRAINT "orders_site_total_check"
    CHECK ("site_total" = "goods_total" + "delivery_price"),
  -- a live order has its buyer, and an address when its delivery needs one;
  -- an anonymised order has nothing personal left
  ADD CONSTRAINT "orders_personal_check" CHECK (
    CASE WHEN "anonymised_at" IS NULL THEN
      COALESCE("name", '') <> '' AND COALESCE("email", '') <> '' AND COALESCE("phone", '') <> ''
      AND (
        NOT "delivery_needs_address"
        OR (COALESCE("address", '') <> '' AND COALESCE("city", '') <> '' AND COALESCE("country", '') <> '')
      )
    ELSE
      num_nonnulls(
        "customer_id", "name", "email", "phone", "note", "address", "city",
        "postcode", "country", "tracking_number", "admin_note"
      ) = 0
    END
  );

ALTER TABLE "order_lines"
  ADD CONSTRAINT "order_lines_position_check" CHECK ("position" >= 0),
  ADD CONSTRAINT "order_lines_qty_check" CHECK ("qty" BETWEEN 1 AND 99),
  ADD CONSTRAINT "order_lines_unit_price_check" CHECK ("unit_price" >= 0),
  -- both empty, or the total is the price times the quantity
  ADD CONSTRAINT "order_lines_line_total_check"
    CHECK ("line_total" IS NOT DISTINCT FROM "unit_price" * "qty");

ALTER TABLE "order_events"
  ADD CONSTRAINT "order_events_actor_check" CHECK ("actor" <> '' AND strpos("actor", '@') = 0),
  ADD CONSTRAINT "order_events_amount_check" CHECK ("amount" >= 0);

ALTER TABLE "contact_messages"
  ADD CONSTRAINT "contact_messages_personal_check" CHECK (
    CASE WHEN "anonymised_at" IS NULL THEN
      COALESCE("name", '') <> '' AND COALESCE("email", '') <> '' AND COALESCE("message", '') <> ''
    ELSE
      num_nonnulls("customer_id", "name", "email", "message") = 0
    END
  );

ALTER TABLE "notifications"
  ADD CONSTRAINT "notifications_one_parent_check"
    CHECK (num_nonnulls("order_id", "contact_message_id") = 1),
  ADD CONSTRAINT "notifications_attempts_check" CHECK ("attempts" >= 0);

-- ---------------------------------------------------------------------------
-- DELIVERY AND SHOPS
-- ---------------------------------------------------------------------------

ALTER TABLE "delivery_options"
  ADD CONSTRAINT "delivery_options_price_check" CHECK ("price" >= 0);

ALTER TABLE "towns"
  ADD CONSTRAINT "towns_position_check"
    CHECK ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180);

ALTER TABLE "stockists"
  ADD CONSTRAINT "stockists_position_check"
    CHECK ("latitude" BETWEEN -90 AND 90 AND "longitude" BETWEEN -180 AND 180),
  ADD CONSTRAINT "stockists_logo_path_check" CHECK ("logo_path" LIKE '/%');

-- ---------------------------------------------------------------------------
-- EACH VARIANT'S FINAL PRICE AND AVAILABILITY, worked out in one place.
--
-- A NULL price means "Price in Arpine's reply". 'on_sale' says that at least
-- one can be ordered. Whoever confirms an order must still check its quantity.
-- ---------------------------------------------------------------------------

CREATE VIEW "sellable_variants" AS
SELECT
  v.id AS variant_id,
  v.sku,
  v.category_slug,
  v.product_id,
  p.code AS product_code,
  v.option_value,
  v.cart_art,
  v.cart_variant,
  CASE v.price_mode
    WHEN 'fixed' THEN v.price
    WHEN 'category' THEN c.base_price
  END AS price,
  CASE
    WHEN c.status = 'hidden' OR p.status <> 'active' OR v.status <> 'active' THEN 'hidden'
    WHEN c.status = 'soon' THEN 'soon'
    WHEN v.sold_out OR (v.stock_mode = 'tracked' AND v.stock_qty = 0) THEN 'sold_out'
    ELSE 'on_sale'
  END AS availability
FROM "variants" v
JOIN "products" p ON p.id = v.product_id
JOIN "categories" c ON c.slug = v.category_slug;
