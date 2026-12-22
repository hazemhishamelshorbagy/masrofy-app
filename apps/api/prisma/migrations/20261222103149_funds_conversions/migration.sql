-- AlterEnum
ALTER TYPE "HoldingKind" ADD VALUE 'fund';

-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "TransactionType" ADD VALUE 'invest';
ALTER TYPE "TransactionType" ADD VALUE 'divest';

-- AlterTable
ALTER TABLE "holdings" ADD COLUMN     "price_on" DATE,
ADD COLUMN     "sold_for_minor" BIGINT,
ADD COLUMN     "sold_on" DATE,
ADD COLUMN     "unit_price_minor" BIGINT;

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "holding_id" UUID;

-- CreateIndex
CREATE INDEX "transactions_holding_id_idx" ON "transactions"("holding_id");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_holding_id_fkey" FOREIGN KEY ("holding_id") REFERENCES "holdings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Checks (the new enum values are compared as text: Postgres can't use a value added in the same migration).
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_fund_check" CHECK ("kind"::text <> 'fund' OR ("label" IS NOT NULL AND "quantity" > 0 AND "unit_price_minor" > 0 AND "price_on" IS NOT NULL));
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_sold_check" CHECK (("sold_on" IS NULL) = ("sold_for_minor" IS NULL) AND ("sold_for_minor" IS NULL OR "sold_for_minor" >= 0));
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_holding_shape" CHECK (("type"::text IN ('invest', 'divest')) = ("holding_id" IS NOT NULL));
