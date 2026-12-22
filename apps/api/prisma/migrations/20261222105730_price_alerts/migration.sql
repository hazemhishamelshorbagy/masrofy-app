-- CreateEnum
CREATE TYPE "AlertDirection" AS ENUM ('above', 'below');

-- CreateTable
CREATE TABLE "price_alerts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "asset_symbol" TEXT NOT NULL,
    "direction" "AlertDirection" NOT NULL,
    "target" DECIMAL(20,8) NOT NULL,
    "hit_on" DATE,
    "hit_price" DECIMAL(20,8),
    "seen_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "price_alerts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "price_alerts_user_id_idx" ON "price_alerts"("user_id");

-- CreateIndex
CREATE INDEX "price_alerts_hit_on_idx" ON "price_alerts"("hit_on");

-- AddForeignKey
ALTER TABLE "price_alerts" ADD CONSTRAINT "price_alerts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Checks
ALTER TABLE "price_alerts" ADD CONSTRAINT "price_alerts_target_check" CHECK ("target" > 0);
ALTER TABLE "price_alerts" ADD CONSTRAINT "price_alerts_hit_check" CHECK (("hit_on" IS NULL) = ("hit_price" IS NULL) AND ("seen_at" IS NULL OR "hit_on" IS NOT NULL));
