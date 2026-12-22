-- CreateEnum
CREATE TYPE "ZakatAssetKind" AS ENUM ('gold', 'certificates', 'stocks', 'crypto', 'receivable', 'business', 'cash', 'other');

-- CreateTable
CREATE TABLE "zakat_profiles" (
    "user_id" UUID NOT NULL,
    "nisab_karat" INTEGER NOT NULL DEFAULT 21,
    "gold_price_21_minor" BIGINT NOT NULL,
    "gold_price_date" DATE NOT NULL,
    "hawl_start_date" DATE,
    "subtract_due_debts" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "zakat_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateTable
CREATE TABLE "zakat_assets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "ZakatAssetKind" NOT NULL,
    "label" TEXT,
    "milligrams" INTEGER,
    "karat" INTEGER,
    "currency" CHAR(3),
    "value_minor" BIGINT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zakat_assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "zakat_payments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "recipient" TEXT,
    "paid_at" TIMESTAMPTZ NOT NULL,
    "transaction_id" UUID,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "zakat_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "zakat_assets_user_id_idx" ON "zakat_assets"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "zakat_payments_transaction_id_key" ON "zakat_payments"("transaction_id");

-- CreateIndex
CREATE INDEX "zakat_payments_user_id_paid_at_idx" ON "zakat_payments"("user_id", "paid_at");

-- AddForeignKey
ALTER TABLE "zakat_profiles" ADD CONSTRAINT "zakat_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zakat_assets" ADD CONSTRAINT "zakat_assets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zakat_payments" ADD CONSTRAINT "zakat_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "zakat_payments" ADD CONSTRAINT "zakat_payments_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Safety rules the database itself enforces (zod checks the same on the API).
ALTER TABLE "zakat_profiles" ADD CONSTRAINT "zakat_profiles_karat" CHECK ("nisab_karat" IN (21, 24));
ALTER TABLE "zakat_profiles" ADD CONSTRAINT "zakat_profiles_price_positive" CHECK ("gold_price_21_minor" > 0);
-- Gold: grams + karat, no amount. Anything else: an amount and a currency, no grams.
ALTER TABLE "zakat_assets" ADD CONSTRAINT "zakat_assets_shape" CHECK (
  ("kind" = 'gold' AND "milligrams" > 0 AND "karat" IN (18, 21, 24) AND "value_minor" IS NULL AND "currency" IS NULL)
  OR ("kind" <> 'gold' AND "value_minor" > 0 AND "currency" IS NOT NULL AND "milligrams" IS NULL AND "karat" IS NULL)
);
ALTER TABLE "zakat_payments" ADD CONSTRAINT "zakat_payments_amount_positive" CHECK ("amount_minor" > 0);
