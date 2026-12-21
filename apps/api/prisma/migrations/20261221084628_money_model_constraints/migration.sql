-- Safety net: amounts are always positive; direction comes from the type.
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_amount_positive" CHECK ("amount_minor" > 0);
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_to_amount_positive" CHECK ("to_amount_minor" IS NULL OR "to_amount_minor" > 0);
ALTER TABLE "fx_rates" ADD CONSTRAINT "fx_rates_rate_positive" CHECK ("rate" > 0);
-- A transfer must name a destination account; other types must not.
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_transfer_shape" CHECK (
  ("type" = 'transfer' AND "to_account_id" IS NOT NULL AND "to_amount_minor" IS NOT NULL)
  OR ("type" <> 'transfer' AND "to_account_id" IS NULL AND "to_amount_minor" IS NULL)
);
