CREATE TABLE "MushafActionEvent" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "action" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "details" TEXT,
    "causeId" TEXT,
    "causeLabel" TEXT,
    "color" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MushafActionEvent_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "MushafActionEventAyah" (
    "eventId" TEXT NOT NULL,
    "ayahId" INTEGER NOT NULL,

    CONSTRAINT "MushafActionEventAyah_pkey"
        PRIMARY KEY ("eventId", "ayahId")
);

CREATE INDEX "MushafActionEvent_learnerId_occurredAt_idx"
ON "MushafActionEvent"("learnerId", "occurredAt");

CREATE INDEX "MushafActionEvent_learnerId_action_idx"
ON "MushafActionEvent"("learnerId", "action");

CREATE INDEX "MushafActionEvent_causeId_idx"
ON "MushafActionEvent"("causeId");

CREATE INDEX "MushafActionEventAyah_ayahId_idx"
ON "MushafActionEventAyah"("ayahId");

ALTER TABLE "MushafActionEvent"
ADD CONSTRAINT "MushafActionEvent_learnerId_fkey"
FOREIGN KEY ("learnerId") REFERENCES "Learner"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MushafActionEventAyah"
ADD CONSTRAINT "MushafActionEventAyah_eventId_fkey"
FOREIGN KEY ("eventId") REFERENCES "MushafActionEvent"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "MushafActionEventAyah"
ADD CONSTRAINT "MushafActionEventAyah_ayahId_fkey"
FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
