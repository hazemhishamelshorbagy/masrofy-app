-- CreateEnum
CREATE TYPE "AssetClass" AS ENUM ('gold', 'silver', 'fx', 'certificate', 'fund', 'stock', 'crypto');

-- CreateTable
CREATE TABLE "assets" (
    "id" UUID NOT NULL,
    "symbol" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "class" "AssetClass" NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "cost_bps" INTEGER,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asset_prices" (
    "asset_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "close" DECIMAL(20,8) NOT NULL,
    "source" TEXT NOT NULL,

    CONSTRAINT "asset_prices_pkey" PRIMARY KEY ("asset_id","date")
);

-- CreateTable
CREATE TABLE "strategies" (
    "key" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "description" TEXT NOT NULL,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "strategies_pkey" PRIMARY KEY ("key")
);

-- CreateTable
CREATE TABLE "backtest_runs" (
    "id" UUID NOT NULL,
    "strategy_key" TEXT NOT NULL,
    "strategy_version" INTEGER NOT NULL,
    "asset_id" UUID NOT NULL,
    "horizon_days" SMALLINT NOT NULL,
    "cost_bps" INTEGER NOT NULL,
    "from_date" DATE NOT NULL,
    "split_date" DATE NOT NULL,
    "to_date" DATE NOT NULL,
    "in_signals" INTEGER NOT NULL,
    "in_hit_rate_bps" INTEGER NOT NULL,
    "in_avg_net_bps" INTEGER NOT NULL,
    "out_signals" INTEGER NOT NULL,
    "out_hit_rate_bps" INTEGER NOT NULL,
    "out_avg_net_bps" INTEGER NOT NULL,
    "out_baseline_bps" INTEGER NOT NULL,
    "out_max_drawdown_bps" INTEGER NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "backtest_runs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "opportunities" (
    "id" UUID NOT NULL,
    "asset_id" UUID NOT NULL,
    "strategy_key" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "signal" TEXT NOT NULL,
    "horizon_days" SMALLINT NOT NULL,
    "p_up_bps" INTEGER NOT NULL,
    "median_bps" INTEGER NOT NULL,
    "p10_bps" INTEGER NOT NULL,
    "p90_bps" INTEGER NOT NULL,
    "n_matches" INTEGER NOT NULL,
    "cost_bps" INTEGER NOT NULL,
    "net_bps" INTEGER NOT NULL,
    "risk_level" SMALLINT NOT NULL,
    "reasons" JSONB NOT NULL,
    "expires_at" DATE NOT NULL,
    "outcome_bps" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "opportunities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "invest_profiles" (
    "user_id" UUID NOT NULL,
    "risk_level" TEXT NOT NULL,
    "max_percent" SMALLINT NOT NULL,
    "allowed_classes" "AssetClass"[],
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "invest_profiles_pkey" PRIMARY KEY ("user_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "assets_symbol_key" ON "assets"("symbol");

-- CreateIndex
CREATE INDEX "backtest_runs_strategy_key_asset_id_created_at_idx" ON "backtest_runs"("strategy_key", "asset_id", "created_at");

-- CreateIndex
CREATE INDEX "opportunities_expires_at_idx" ON "opportunities"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "opportunities_asset_id_strategy_key_date_key" ON "opportunities"("asset_id", "strategy_key", "date");

-- AddForeignKey
ALTER TABLE "asset_prices" ADD CONSTRAINT "asset_prices_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "backtest_runs" ADD CONSTRAINT "backtest_runs_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "invest_profiles" ADD CONSTRAINT "invest_profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Keep the engine's numbers sane.
ALTER TABLE "asset_prices" ADD CONSTRAINT "asset_prices_close_check" CHECK ("close" > 0);
ALTER TABLE "assets" ADD CONSTRAINT "assets_cost_check" CHECK ("cost_bps" IS NULL OR "cost_bps" BETWEEN 0 AND 5000);
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_signal_check" CHECK ("signal" IN ('buy', 'strong_buy'));
ALTER TABLE "opportunities" ADD CONSTRAINT "opportunities_risk_check" CHECK ("risk_level" BETWEEN 1 AND 3);
ALTER TABLE "invest_profiles" ADD CONSTRAINT "invest_profiles_risk_check" CHECK ("risk_level" IN ('low', 'medium', 'high'));
ALTER TABLE "invest_profiles" ADD CONSTRAINT "invest_profiles_max_percent_check" CHECK ("max_percent" BETWEEN 5 AND 100);
