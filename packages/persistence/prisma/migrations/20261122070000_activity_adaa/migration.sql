ALTER TABLE "Activity"
  ADD COLUMN IF NOT EXISTS "adaa" TEXT;

CREATE INDEX IF NOT EXISTS "Activity_learnerId_adaa_startedAt_idx"
  ON "Activity"("learnerId", "adaa", "startedAt");
