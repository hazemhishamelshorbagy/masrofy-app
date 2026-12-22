-- CreateTable
CREATE TABLE "chance_dismissals" (
    "user_id" UUID NOT NULL,
    "chance_id" TEXT NOT NULL,
    "until" DATE NOT NULL,

    CONSTRAINT "chance_dismissals_pkey" PRIMARY KEY ("user_id","chance_id")
);

-- AddForeignKey
ALTER TABLE "chance_dismissals" ADD CONSTRAINT "chance_dismissals_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ids are short keys like "overspend:eating_out:2026-12".
ALTER TABLE "chance_dismissals" ADD CONSTRAINT "chance_dismissals_chance_id_check" CHECK (length("chance_id") BETWEEN 1 AND 200);
