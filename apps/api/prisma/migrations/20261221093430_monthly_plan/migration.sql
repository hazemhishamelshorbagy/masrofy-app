-- CreateEnum
CREATE TYPE "IncomeType" AS ENUM ('salary', 'freelance', 'rent', 'remittance', 'pension', 'other');

-- CreateEnum
CREATE TYPE "DebtKind" AS ENUM ('installment', 'bnpl', 'loan', 'credit_card', 'personal');

-- CreateEnum
CREATE TYPE "GoalType" AS ENUM ('emergency', 'car', 'wedding', 'travel', 'hajj_umrah', 'home', 'education', 'other');

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "onboarded_at" TIMESTAMPTZ,
ADD COLUMN     "safe_to_spend_floor_minor" BIGINT,
ADD COLUMN     "starting_balance_minor" BIGINT;

-- CreateTable
CREATE TABLE "income_sources" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" "IncomeType" NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "pay_day" SMALLINT,
    "is_variable" BOOLEAN NOT NULL DEFAULT false,
    "paid_early_on_weekend" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "income_sources_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bills" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "template_id" TEXT,
    "name" TEXT NOT NULL,
    "provider" TEXT,
    "category_id" TEXT NOT NULL,
    "amount_minor" BIGINT NOT NULL,
    "frequency" "BillFrequency" NOT NULL,
    "due_day" SMALLINT NOT NULL,
    "is_prepaid" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bills_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "debts" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "lender" TEXT,
    "kind" "DebtKind" NOT NULL,
    "instalment_minor" BIGINT NOT NULL,
    "remaining_minor" BIGINT NOT NULL,
    "due_day" SMALLINT NOT NULL,
    "end_date" DATE,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "debts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gameyas" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "members_count" SMALLINT NOT NULL,
    "monthly_minor" BIGINT NOT NULL,
    "start_month" CHAR(7) NOT NULL,
    "my_turn_month" CHAR(7) NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "gameyas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "goals" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "type" "GoalType" NOT NULL,
    "name" TEXT NOT NULL,
    "target_minor" BIGINT NOT NULL,
    "target_date" DATE,
    "auto_save_minor" BIGINT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "goals_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "income_sources_user_id_idx" ON "income_sources"("user_id");

-- CreateIndex
CREATE INDEX "bills_user_id_idx" ON "bills"("user_id");

-- CreateIndex
CREATE INDEX "debts_user_id_idx" ON "debts"("user_id");

-- CreateIndex
CREATE INDEX "gameyas_user_id_idx" ON "gameyas"("user_id");

-- CreateIndex
CREATE INDEX "goals_user_id_idx" ON "goals"("user_id");

-- AddForeignKey
ALTER TABLE "income_sources" ADD CONSTRAINT "income_sources_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "income_sources" ADD CONSTRAINT "income_sources_currency_fkey" FOREIGN KEY ("currency") REFERENCES "currencies"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bills" ADD CONSTRAINT "bills_template_id_fkey" FOREIGN KEY ("template_id") REFERENCES "bill_templates"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "debts" ADD CONSTRAINT "debts_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gameyas" ADD CONSTRAINT "gameyas_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "goals" ADD CONSTRAINT "goals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Safety rules the database itself enforces (zod checks the same on the API).
ALTER TABLE "income_sources" ADD CONSTRAINT "income_sources_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "income_sources" ADD CONSTRAINT "income_sources_pay_day_range" CHECK ("pay_day" IS NULL OR "pay_day" BETWEEN 1 AND 31);
ALTER TABLE "bills" ADD CONSTRAINT "bills_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "bills" ADD CONSTRAINT "bills_due_day_range" CHECK ("due_day" BETWEEN 1 AND 31);
ALTER TABLE "debts" ADD CONSTRAINT "debts_amounts_valid" CHECK ("instalment_minor" > 0 AND "remaining_minor" >= 0);
ALTER TABLE "debts" ADD CONSTRAINT "debts_due_day_range" CHECK ("due_day" BETWEEN 1 AND 31);
ALTER TABLE "gameyas" ADD CONSTRAINT "gameyas_valid" CHECK ("monthly_minor" > 0 AND "members_count" >= 2);
ALTER TABLE "goals" ADD CONSTRAINT "goals_amounts_positive" CHECK ("target_minor" > 0 AND ("auto_save_minor" IS NULL OR "auto_save_minor" > 0));
ALTER TABLE "users" ADD CONSTRAINT "users_floor_positive" CHECK ("safe_to_spend_floor_minor" IS NULL OR "safe_to_spend_floor_minor" > 0);
