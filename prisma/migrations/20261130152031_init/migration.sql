-- CreateEnum
CREATE TYPE "category_status" AS ENUM ('open', 'soon', 'hidden');

-- CreateEnum
CREATE TYPE "item_status" AS ENUM ('active', 'hidden', 'archived');

-- CreateEnum
CREATE TYPE "price_mode" AS ENUM ('category', 'fixed', 'on_request');

-- CreateEnum
CREATE TYPE "stock_mode" AS ENUM ('made_to_order', 'tracked');

-- CreateEnum
CREATE TYPE "image_role" AS ENUM ('main', 'gallery', 'back', 'worn', 'wall', 'strip', 'mockup', 'cutout');

-- CreateEnum
CREATE TYPE "image_size" AS ENUM ('xs', 'sm', 'md', 'full', 'lg');

-- CreateEnum
CREATE TYPE "stock_reason" AS ENUM ('initial', 'restock', 'order', 'cancel', 'correction');

-- CreateEnum
CREATE TYPE "catalogue_entity" AS ENUM ('category', 'product', 'variant', 'delivery_option', 'stockist');

-- CreateEnum
CREATE TYPE "order_status" AS ENUM ('received', 'confirmed', 'paid', 'sent', 'collected', 'done', 'cancelled');

-- CreateEnum
CREATE TYPE "order_event_kind" AS ENUM ('created', 'status', 'price', 'note', 'resend');

-- CreateEnum
CREATE TYPE "message_status" AS ENUM ('new', 'replied', 'archived');

-- CreateEnum
CREATE TYPE "notification_channel" AS ENUM ('owner_email', 'buyer_email', 'webhook');

-- CreateEnum
CREATE TYPE "notification_status" AS ENUM ('pending', 'sent', 'failed', 'skipped');

-- CreateTable
CREATE TABLE "categories" (
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" "category_status" NOT NULL DEFAULT 'hidden',
    "option_label" TEXT,
    "base_price" INTEGER,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "categories_pkey" PRIMARY KEY ("slug")
);

-- CreateTable
CREATE TABLE "artworks" (
    "id" TEXT NOT NULL,
    "title" TEXT,
    "description" TEXT,

    CONSTRAINT "artworks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "category_slug" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kind" TEXT,
    "name" TEXT,
    "artwork_id" TEXT,
    "status" "item_status" NOT NULL DEFAULT 'active',
    "sort" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "variants" (
    "id" SERIAL NOT NULL,
    "product_id" INTEGER NOT NULL,
    "category_slug" TEXT NOT NULL,
    "sku" TEXT NOT NULL,
    "option_value" TEXT NOT NULL DEFAULT '',
    "cart_art" TEXT NOT NULL DEFAULT '',
    "cart_variant" TEXT NOT NULL DEFAULT '',
    "price_mode" "price_mode" NOT NULL DEFAULT 'category',
    "price" INTEGER,
    "stock_mode" "stock_mode" NOT NULL DEFAULT 'made_to_order',
    "stock_qty" INTEGER NOT NULL DEFAULT 0,
    "sold_out" BOOLEAN NOT NULL DEFAULT false,
    "status" "item_status" NOT NULL DEFAULT 'active',
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "variants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "images" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "category_slug" TEXT,
    "product_id" INTEGER,
    "artwork_id" TEXT,
    "role" "image_role" NOT NULL,
    "average_color" TEXT,
    "has_alpha" BOOLEAN,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "image_files" (
    "image_id" INTEGER NOT NULL,
    "size" "image_size" NOT NULL,
    "path" TEXT NOT NULL,
    "width" INTEGER,
    "height" INTEGER,

    CONSTRAINT "image_files_pkey" PRIMARY KEY ("image_id","size")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" SERIAL NOT NULL,
    "variant_id" INTEGER NOT NULL,
    "order_line_id" INTEGER,
    "delta" INTEGER NOT NULL,
    "reason" "stock_reason" NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "actor" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalogue_changes" (
    "id" SERIAL NOT NULL,
    "entity" "catalogue_entity" NOT NULL,
    "entity_key" TEXT NOT NULL,
    "field" TEXT NOT NULL,
    "old_value" TEXT,
    "new_value" TEXT,
    "actor" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalogue_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "customers" (
    "id" SERIAL NOT NULL,
    "email" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "customers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "orders" (
    "id" SERIAL NOT NULL,
    "ref" TEXT NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "customer_id" INTEGER,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "note" TEXT,
    "consent_at" TIMESTAMPTZ(3),
    "delivery_id" TEXT NOT NULL,
    "delivery_label" TEXT NOT NULL,
    "delivery_eta" TEXT NOT NULL,
    "delivery_price" INTEGER NOT NULL,
    "delivery_needs_address" BOOLEAN NOT NULL,
    "address" TEXT,
    "city" TEXT,
    "postcode" TEXT,
    "country" TEXT,
    "currency" CHAR(3) NOT NULL DEFAULT 'AMD',
    "goods_total" INTEGER NOT NULL,
    "site_total" INTEGER NOT NULL,
    "unpriced_lines" INTEGER NOT NULL DEFAULT 0,
    "confirmed_total" INTEGER,
    "status" "order_status" NOT NULL DEFAULT 'received',
    "confirmed_at" TIMESTAMPTZ(3),
    "paid_at" TIMESTAMPTZ(3),
    "payment_method" TEXT,
    "sent_at" TIMESTAMPTZ(3),
    "tracking_number" TEXT,
    "admin_note" TEXT,
    "anonymised_at" TIMESTAMPTZ(3),

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_lines" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "position" INTEGER NOT NULL,
    "category_slug" TEXT NOT NULL,
    "item_code" TEXT NOT NULL DEFAULT '',
    "option_label" TEXT NOT NULL DEFAULT '',
    "variant_id" INTEGER,
    "qty" INTEGER NOT NULL,
    "unit_price" INTEGER,
    "line_total" INTEGER,
    "name" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "source_file" TEXT,
    "picture_url" TEXT,
    "page_url" TEXT NOT NULL,

    CONSTRAINT "order_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "order_events" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER NOT NULL,
    "kind" "order_event_kind" NOT NULL,
    "from_status" "order_status",
    "to_status" "order_status",
    "amount" INTEGER,
    "actor" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "order_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contact_messages" (
    "id" SERIAL NOT NULL,
    "customer_id" INTEGER,
    "name" TEXT,
    "email" TEXT,
    "message" TEXT,
    "consent_at" TIMESTAMPTZ(3) NOT NULL,
    "status" "message_status" NOT NULL DEFAULT 'new',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "anonymised_at" TIMESTAMPTZ(3),

    CONSTRAINT "contact_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" SERIAL NOT NULL,
    "order_id" INTEGER,
    "contact_message_id" INTEGER,
    "channel" "notification_channel" NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "status" "notification_status" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "last_error_code" VARCHAR(40),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "next_attempt_at" TIMESTAMPTZ(3),
    "sent_at" TIMESTAMPTZ(3),

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delivery_options" (
    "id" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "eta" TEXT NOT NULL,
    "price" INTEGER NOT NULL,
    "price_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "needs_address" BOOLEAN NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delivery_options_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "towns" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "region" TEXT NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "towns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stockists" (
    "id" TEXT NOT NULL,
    "town_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address_hy" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DECIMAL(10,7) NOT NULL,
    "longitude" DECIMAL(10,7) NOT NULL,
    "pin_is_approximate" BOOLEAN NOT NULL DEFAULT false,
    "logo_path" TEXT,
    "logo_for_dark" BOOLEAN NOT NULL DEFAULT false,
    "phone" TEXT,
    "hours" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "sort" INTEGER NOT NULL DEFAULT 0,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stockists_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "used_links" (
    "jti" TEXT NOT NULL,
    "used_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "used_links_pkey" PRIMARY KEY ("jti")
);

-- CreateIndex
CREATE INDEX "products_artwork_id_idx" ON "products"("artwork_id");

-- CreateIndex
CREATE UNIQUE INDEX "products_category_slug_code_key" ON "products"("category_slug", "code");

-- CreateIndex
CREATE UNIQUE INDEX "products_id_category_slug_key" ON "products"("id", "category_slug");

-- CreateIndex
CREATE UNIQUE INDEX "variants_sku_key" ON "variants"("sku");

-- CreateIndex
CREATE UNIQUE INDEX "variants_product_id_option_value_key" ON "variants"("product_id", "option_value");

-- CreateIndex
CREATE UNIQUE INDEX "variants_category_slug_cart_art_cart_variant_key" ON "variants"("category_slug", "cart_art", "cart_variant");

-- CreateIndex
CREATE UNIQUE INDEX "images_key_key" ON "images"("key");

-- CreateIndex
CREATE INDEX "images_category_slug_idx" ON "images"("category_slug");

-- CreateIndex
CREATE INDEX "images_product_id_idx" ON "images"("product_id");

-- CreateIndex
CREATE INDEX "images_artwork_id_idx" ON "images"("artwork_id");

-- CreateIndex
CREATE UNIQUE INDEX "stock_movements_idempotency_key_key" ON "stock_movements"("idempotency_key");

-- CreateIndex
CREATE INDEX "stock_movements_variant_id_created_at_idx" ON "stock_movements"("variant_id", "created_at");

-- CreateIndex
CREATE INDEX "stock_movements_order_line_id_idx" ON "stock_movements"("order_line_id");

-- CreateIndex
CREATE INDEX "catalogue_changes_entity_entity_key_created_at_idx" ON "catalogue_changes"("entity", "entity_key", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "customers_email_key" ON "customers"("email");

-- CreateIndex
CREATE UNIQUE INDEX "orders_ref_key" ON "orders"("ref");

-- CreateIndex
CREATE UNIQUE INDEX "orders_idempotency_key_key" ON "orders"("idempotency_key");

-- CreateIndex
CREATE INDEX "orders_created_at_idx" ON "orders"("created_at" DESC);

-- CreateIndex
CREATE INDEX "orders_status_created_at_idx" ON "orders"("status", "created_at" DESC);

-- CreateIndex
CREATE INDEX "orders_customer_id_idx" ON "orders"("customer_id");

-- CreateIndex
CREATE INDEX "order_lines_variant_id_idx" ON "order_lines"("variant_id");

-- CreateIndex
CREATE UNIQUE INDEX "order_lines_order_id_position_key" ON "order_lines"("order_id", "position");

-- CreateIndex
CREATE UNIQUE INDEX "order_lines_order_id_category_slug_item_code_option_label_key" ON "order_lines"("order_id", "category_slug", "item_code", "option_label");

-- CreateIndex
CREATE UNIQUE INDEX "order_lines_id_variant_id_key" ON "order_lines"("id", "variant_id");

-- CreateIndex
CREATE INDEX "order_events_order_id_created_at_idx" ON "order_events"("order_id", "created_at");

-- CreateIndex
CREATE INDEX "contact_messages_created_at_idx" ON "contact_messages"("created_at" DESC);

-- CreateIndex
CREATE INDEX "contact_messages_customer_id_idx" ON "contact_messages"("customer_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_idempotency_key_key" ON "notifications"("idempotency_key");

-- CreateIndex
CREATE INDEX "notifications_status_next_attempt_at_idx" ON "notifications"("status", "next_attempt_at");

-- CreateIndex
CREATE INDEX "notifications_order_id_idx" ON "notifications"("order_id");

-- CreateIndex
CREATE INDEX "notifications_contact_message_id_idx" ON "notifications"("contact_message_id");

-- CreateIndex
CREATE INDEX "stockists_town_id_idx" ON "stockists"("town_id");

-- CreateIndex
CREATE INDEX "used_links_expires_at_idx" ON "used_links"("expires_at");

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_category_slug_fkey" FOREIGN KEY ("category_slug") REFERENCES "categories"("slug") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "artworks"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "variants" ADD CONSTRAINT "variants_product_id_category_slug_fkey" FOREIGN KEY ("product_id", "category_slug") REFERENCES "products"("id", "category_slug") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "images" ADD CONSTRAINT "images_category_slug_fkey" FOREIGN KEY ("category_slug") REFERENCES "categories"("slug") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "images" ADD CONSTRAINT "images_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "images" ADD CONSTRAINT "images_artwork_id_fkey" FOREIGN KEY ("artwork_id") REFERENCES "artworks"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "image_files" ADD CONSTRAINT "image_files_image_id_fkey" FOREIGN KEY ("image_id") REFERENCES "images"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "variants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_order_line_id_variant_id_fkey" FOREIGN KEY ("order_line_id", "variant_id") REFERENCES "order_lines"("id", "variant_id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "variants"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "order_events" ADD CONSTRAINT "order_events_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "contact_messages" ADD CONSTRAINT "contact_messages_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "customers"("id") ON DELETE SET NULL ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_contact_message_id_fkey" FOREIGN KEY ("contact_message_id") REFERENCES "contact_messages"("id") ON DELETE CASCADE ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "stockists" ADD CONSTRAINT "stockists_town_id_fkey" FOREIGN KEY ("town_id") REFERENCES "towns"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
