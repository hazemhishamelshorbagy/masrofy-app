-- CreateEnum
CREATE TYPE "HoldingKind" AS ENUM ('gold', 'fx', 'crypto', 'certificate');

-- CreateEnum
CREATE TYPE "CertificatePayout" AS ENUM ('monthly', 'quarterly', 'yearly', 'maturity');

-- CreateTable
CREATE TABLE "holdings" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "kind" "HoldingKind" NOT NULL,
    "label" TEXT,
    "milligrams" INTEGER,
    "karat" INTEGER,
    "asset_symbol" TEXT,
    "quantity" DECIMAL(28,10),
    "cost_minor" BIGINT NOT NULL,
    "bought_on" DATE NOT NULL,
    "rate_bps" INTEGER,
    "term_months" INTEGER,
    "payout" "CertificatePayout",
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "holdings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "news_items" (
    "id" UUID NOT NULL,
    "asset_symbol" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "link" TEXT NOT NULL,
    "source" TEXT,
    "published_at" TIMESTAMPTZ NOT NULL,
    "tone" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "news_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "holdings_user_id_idx" ON "holdings"("user_id");

-- CreateIndex
CREATE INDEX "news_items_asset_symbol_published_at_idx" ON "news_items"("asset_symbol", "published_at");

-- CreateIndex
CREATE UNIQUE INDEX "news_items_asset_symbol_link_key" ON "news_items"("asset_symbol", "link");

-- AddForeignKey
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Checks the app relies on.
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_cost_check" CHECK ("cost_minor" >= 0);
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_gold_check" CHECK ("kind" <> 'gold' OR ("milligrams" > 0 AND "karat" IN (18, 21, 24)));
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_market_check" CHECK ("kind" NOT IN ('fx', 'crypto') OR ("asset_symbol" IS NOT NULL AND "quantity" > 0));
ALTER TABLE "holdings" ADD CONSTRAINT "holdings_certificate_check" CHECK ("kind" <> 'certificate' OR ("rate_bps" BETWEEN 1 AND 10000 AND "term_months" BETWEEN 1 AND 120 AND "payout" IS NOT NULL AND "cost_minor" > 0));
ALTER TABLE "news_items" ADD CONSTRAINT "news_items_tone_check" CHECK ("tone" IN (-1, 0, 1));
