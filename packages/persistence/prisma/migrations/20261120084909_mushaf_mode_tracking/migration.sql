ALTER TABLE "Activity"
  ADD COLUMN IF NOT EXISTS "mushafMode" TEXT,
  ADD COLUMN IF NOT EXISTS "rangeStartSurah" INTEGER,
  ADD COLUMN IF NOT EXISTS "rangeStartAyah" INTEGER,
  ADD COLUMN IF NOT EXISTS "rangeEndSurah" INTEGER,
  ADD COLUMN IF NOT EXISTS "rangeEndAyah" INTEGER,
  ADD COLUMN IF NOT EXISTS "nachat" TEXT,
  ADD COLUMN IF NOT EXISTS "tikrar" INTEGER;

CREATE INDEX IF NOT EXISTS "Activity_learnerId_mushafMode_startedAt_idx"
  ON "Activity"("learnerId", "mushafMode", "startedAt");
