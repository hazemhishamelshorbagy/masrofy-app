-- AlterTable
ALTER TABLE "bills" ADD COLUMN     "due_month" SMALLINT;

-- CreateTable
CREATE TABLE "budgets" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "month" CHAR(7) NOT NULL,
    "total_limit_minor" BIGINT,
    "notify_80" BOOLEAN NOT NULL DEFAULT true,
    "notify_exceed" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "budgets_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "budget_category_limits" (
    "budget_id" UUID NOT NULL,
    "category_id" TEXT NOT NULL,
    "limit_minor" BIGINT NOT NULL,

    CONSTRAINT "budget_category_limits_pkey" PRIMARY KEY ("budget_id","category_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "budgets_user_id_month_key" ON "budgets"("user_id", "month");

-- AddForeignKey
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_category_limits" ADD CONSTRAINT "budget_category_limits_budget_id_fkey" FOREIGN KEY ("budget_id") REFERENCES "budgets"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_category_limits" ADD CONSTRAINT "budget_category_limits_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "categories"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Safety rules the database itself enforces (zod checks the same on the API).
ALTER TABLE "bills" ADD CONSTRAINT "bills_due_month_range" CHECK ("due_month" IS NULL OR "due_month" BETWEEN 1 AND 12);
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_month_format" CHECK ("month" ~ '^\d{4}-(0[1-9]|1[0-2])$');
ALTER TABLE "budgets" ADD CONSTRAINT "budgets_total_positive" CHECK ("total_limit_minor" IS NULL OR "total_limit_minor" > 0);
ALTER TABLE "budget_category_limits" ADD CONSTRAINT "budget_category_limits_positive" CHECK ("limit_minor" > 0);
