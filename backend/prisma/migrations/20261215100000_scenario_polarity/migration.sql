-- Scenario polarity: POSITIVE (happy path) vs NEGATIVE (invalid/error path)
ALTER TABLE "scenarios" ADD COLUMN IF NOT EXISTS "polarity" TEXT NOT NULL DEFAULT 'POSITIVE';
