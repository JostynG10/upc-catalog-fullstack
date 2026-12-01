-- CreateEnum
CREATE TYPE "Role" AS ENUM ('admin', 'manager');

-- CreateEnum
CREATE TYPE "LoadStatus" AS ENUM ('loaded', 'rejected', 'duplicate');

-- CreateTable
CREATE TABLE "categories" (
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100),

    CONSTRAINT "categories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "subcategories" (
    "code" VARCHAR(20) NOT NULL,
    "category_code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100),

    CONSTRAINT "subcategories_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "products" (
    "id" SERIAL NOT NULL,
    "upc_code" CHAR(12) NOT NULL,
    "upc_description" TEXT,
    "subcategory_code" VARCHAR(20) NOT NULL,
    "date_added" TIMESTAMPTZ(0) NOT NULL,
    "updated_date" TIMESTAMPTZ(0) NOT NULL,
    "added_by" VARCHAR(255) NOT NULL,
    "modified_by" VARCHAR(255) NOT NULL,
    "source_id" INTEGER,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" SERIAL NOT NULL,
    "username" VARCHAR(255) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "Role" NOT NULL,
    "created_at" TIMESTAMPTZ(0) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "raw_productos" (
    "line_number" INTEGER NOT NULL,
    "raw_line" TEXT NOT NULL,
    "source_id" TEXT,
    "upc_description" TEXT,
    "upc_code" TEXT,
    "category_code" TEXT,
    "sub_category_code" TEXT,
    "date_added" TEXT,
    "updated_date" TEXT,
    "added_by" TEXT,
    "modified_by" TEXT,
    "load_status" "LoadStatus" NOT NULL,
    "reject_reason" TEXT,
    "product_id" INTEGER,
    "processed_at" TIMESTAMPTZ(0) NOT NULL,

    CONSTRAINT "raw_productos_pkey" PRIMARY KEY ("line_number")
);

-- CreateIndex
CREATE INDEX "subcategories_category_code_idx" ON "subcategories"("category_code");

-- CreateIndex
CREATE UNIQUE INDEX "products_upc_code_key" ON "products"("upc_code");

-- CreateIndex
CREATE INDEX "products_subcategory_code_idx" ON "products"("subcategory_code");

-- CreateIndex
CREATE UNIQUE INDEX "users_username_key" ON "users"("username");

-- CreateIndex
CREATE INDEX "raw_productos_load_status_idx" ON "raw_productos"("load_status");

-- AddForeignKey
ALTER TABLE "subcategories" ADD CONSTRAINT "subcategories_category_code_fkey" FOREIGN KEY ("category_code") REFERENCES "categories"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "products" ADD CONSTRAINT "products_subcategory_code_fkey" FOREIGN KEY ("subcategory_code") REFERENCES "subcategories"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "raw_productos" ADD CONSTRAINT "raw_productos_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Restricciones añadidas a mano (Prisma no modela CHECK). Ver ia/planes/00-analisis-inicial.md
-- ---------------------------------------------------------------------------

-- D1: el UPC son exactamente 12 dígitos (texto, para conservar ceros a la izquierda).
ALTER TABLE "products"
  ADD CONSTRAINT "products_upc_code_format_chk" CHECK ("upc_code" ~ '^[0-9]{12}$');

-- Auditoría coherente: la fecha de modificación no puede ser anterior a la de alta.
ALTER TABLE "products"
  ADD CONSTRAINT "products_dates_chk" CHECK ("updated_date" >= "date_added");

-- Los códigos de categoría y subcategoría se normalizan a mayúsculas.
ALTER TABLE "categories"
  ADD CONSTRAINT "categories_code_upper_chk" CHECK ("code" = upper("code"));
ALTER TABLE "subcategories"
  ADD CONSTRAINT "subcategories_code_upper_chk" CHECK ("code" = upper("code"));
