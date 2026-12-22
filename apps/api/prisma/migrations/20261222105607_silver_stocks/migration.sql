-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "HoldingKind" ADD VALUE 'silver';
ALTER TYPE "HoldingKind" ADD VALUE 'stock';

-- AlterTable
ALTER TABLE "holdings" ADD COLUMN     "fineness" INTEGER;

-- Checks (new enum values compared as text: Postgres can't use a value added in the same migration).
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_silver_check" CHECK ("kind"::text <> 'silver' OR ("milligrams" > 0 AND "fineness" IN (999, 925, 800)));
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_stock_check" CHECK ("kind"::text <> 'stock' OR ("asset_symbol" IS NOT NULL AND "quantity" > 0));
