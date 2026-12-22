-- CreateEnum
CREATE TYPE "SinkingPreset" AS ENUM ('ramadan', 'eid', 'summer', 'back_to_school', 'car_license', 'insurance', 'gifts', 'other');

-- AlterTable
ALTER TABLE "debts" ADD COLUMN     "interest_rate_bps" INTEGER;

-- AlterTable
ALTER TABLE "transactions" ADD COLUMN     "goal_id" UUID,
ADD COLUMN     "sinking_fund_id" UUID;

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "inflation_rate_bps" INTEGER;

-- CreateTable
CREATE TABLE "sinking_funds" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "preset" "SinkingPreset" NOT NULL DEFAULT 'other',
    "amount_minor" BIGINT NOT NULL,
    "due_date" DATE NOT NULL,
    "repeats_yearly" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sinking_funds_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "savings_contributions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "goal_id" UUID,
    "sinking_fund_id" UUID,
    "amount_minor" BIGINT NOT NULL,
    "note" TEXT,
    "occurred_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "savings_contributions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "debt_payments" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "debt_id" UUID NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "transaction_id" UUID,
    "occurred_at" TIMESTAMPTZ NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "debt_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "sinking_funds_user_id_idx" ON "sinking_funds"("user_id");

-- CreateIndex
CREATE INDEX "savings_contributions_goal_id_idx" ON "savings_contributions"("goal_id");

-- CreateIndex
CREATE INDEX "savings_contributions_sinking_fund_id_idx" ON "savings_contributions"("sinking_fund_id");

-- CreateIndex
CREATE UNIQUE INDEX "debt_payments_transaction_id_key" ON "debt_payments"("transaction_id");

-- CreateIndex
CREATE INDEX "debt_payments_debt_id_idx" ON "debt_payments"("debt_id");

-- CreateIndex
CREATE INDEX "transactions_goal_id_idx" ON "transactions"("goal_id");

-- CreateIndex
CREATE INDEX "transactions_sinking_fund_id_idx" ON "transactions"("sinking_fund_id");

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_sinking_fund_id_fkey" FOREIGN KEY ("sinking_fund_id") REFERENCES "sinking_funds"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sinking_funds" ADD CONSTRAINT "sinking_funds_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_goal_id_fkey" FOREIGN KEY ("goal_id") REFERENCES "goals"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_sinking_fund_id_fkey" FOREIGN KEY ("sinking_fund_id") REFERENCES "sinking_funds"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "debt_payments" ADD CONSTRAINT "debt_payments_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "debt_payments" ADD CONSTRAINT "debt_payments_debt_id_fkey" FOREIGN KEY ("debt_id") REFERENCES "debts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "debt_payments" ADD CONSTRAINT "debt_payments_transaction_id_fkey" FOREIGN KEY ("transaction_id") REFERENCES "transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Safety rules the database itself enforces (zod checks the same on the API).
ALTER TABLE "sinking_funds" ADD CONSTRAINT "sinking_funds_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_one_pot" CHECK (num_nonnulls("goal_id", "sinking_fund_id") = 1);
ALTER TABLE "savings_contributions" ADD CONSTRAINT "savings_contributions_not_zero" CHECK ("amount_minor" <> 0);
ALTER TABLE "debt_payments" ADD CONSTRAINT "debt_payments_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "debts" ADD CONSTRAINT "debts_interest_range" CHECK ("interest_rate_bps" IS NULL OR "interest_rate_bps" BETWEEN 0 AND 10000);
ALTER TABLE "users" ADD CONSTRAINT "users_inflation_range" CHECK ("inflation_rate_bps" IS NULL OR "inflation_rate_bps" BETWEEN 0 AND 20000);
-- An expense is paid from one pot at most.
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_one_pot" CHECK (num_nonnulls("goal_id", "sinking_fund_id") <= 1);
