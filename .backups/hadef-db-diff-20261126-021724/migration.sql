-- CreateEnum
CREATE TYPE "HadefNachat" AS ENUM ('qiraa', 'listen', 'tartil', 'talkin', 'memorize', 'tathbit', 'revise', 'tadabbur', 'khatma', 'tahajjud');

-- CreateEnum
CREATE TYPE "HadefAdaa" AS ENUM ('silence', 'tarteel2', 'tarteel1');

-- CreateEnum
CREATE TYPE "HadefStatus" AS ENUM ('draft', 'active', 'paused', 'completed', 'cancelled', 'archived');

-- CreateEnum
CREATE TYPE "HadefTargetScope" AS ENUM ('quran', 'surah', 'surah_range', 'juz', 'hizb', 'nisf', 'roboa', 'page', 'page_range', 'ayah', 'ayah_range');

-- CreateEnum
CREATE TYPE "HadefDurationUnit" AS ENUM ('day', 'week', 'month', 'year');

-- CreateEnum
CREATE TYPE "HadefFrequencyPeriod" AS ENUM ('day', 'week', 'month', 'year');

-- CreateEnum
CREATE TYPE "HadefWeekday" AS ENUM ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday');

-- CreateEnum
CREATE TYPE "HadefQuantityUnit" AS ENUM ('ayah', 'page', 'surah', 'juz', 'hizb', 'nisf', 'roboa');

-- CreateEnum
CREATE TYPE "HadefOccurrenceStatus" AS ENUM ('pending', 'partial', 'completed', 'missed', 'skipped');

-- CreateEnum
CREATE TYPE "HadefEvidenceStatus" AS ENUM ('completed', 'partial');

-- CreateEnum
CREATE TYPE "HadefReminderChannel" AS ENUM ('in_app', 'push');

-- CreateTable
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

-- CreateTable
CREATE TABLE "MushafActionEventAyah" (
    "eventId" TEXT NOT NULL,
    "ayahId" INTEGER NOT NULL,

    CONSTRAINT "MushafActionEventAyah_pkey" PRIMARY KEY ("eventId","ayahId")
);

-- CreateTable
CREATE TABLE "Hadef" (
    "id" TEXT NOT NULL,
    "learnerId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "nachat" "HadefNachat" NOT NULL,
    "adaa" "HadefAdaa",
    "riwayaId" INTEGER,
    "tariqId" INTEGER,
    "wajhId" INTEGER,
    "allowRepeatedContent" BOOLEAN NOT NULL DEFAULT false,
    "startDate" DATE NOT NULL,
    "durationValue" INTEGER,
    "durationUnit" "HadefDurationUnit",
    "endDate" DATE,
    "status" "HadefStatus" NOT NULL DEFAULT 'active',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Hadef_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HadefTarget" (
    "id" TEXT NOT NULL,
    "hadefId" TEXT NOT NULL,
    "scope" "HadefTargetScope" NOT NULL,
    "startValue" TEXT,
    "endValue" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HadefTarget_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HadefTargetAyah" (
    "targetId" TEXT NOT NULL,
    "ayahId" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HadefTargetAyah_pkey" PRIMARY KEY ("targetId","ayahId")
);

-- CreateTable
CREATE TABLE "HadefSchedule" (
    "id" TEXT NOT NULL,
    "hadefId" TEXT NOT NULL,
    "recurring" BOOLEAN NOT NULL DEFAULT false,
    "repeatEvery" INTEGER NOT NULL DEFAULT 1,
    "repeatPeriod" "HadefFrequencyPeriod",
    "weekdays" "HadefWeekday"[] DEFAULT ARRAY[]::"HadefWeekday"[],
    "timeOfDay" TEXT,
    "dailyTargetQuantity" DECIMAL(10,2),
    "dailyTargetUnit" "HadefQuantityUnit",
    "catchUpAllowed" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HadefSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HadefOccurrence" (
    "id" TEXT NOT NULL,
    "hadefId" TEXT NOT NULL,
    "scheduledFor" DATE NOT NULL,
    "targetAyahCount" INTEGER,
    "status" "HadefOccurrenceStatus" NOT NULL DEFAULT 'pending',
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HadefOccurrence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HadefAyahProgress" (
    "id" TEXT NOT NULL,
    "hadefId" TEXT NOT NULL,
    "ayahId" INTEGER NOT NULL,
    "firstRecordedAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HadefAyahProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HadefActivityAyah" (
    "id" TEXT NOT NULL,
    "hadefId" TEXT NOT NULL,
    "activityAyahTraceId" TEXT NOT NULL,
    "ayahId" INTEGER NOT NULL,
    "occurrenceId" TEXT,
    "recordedAt" TIMESTAMP(3) NOT NULL,
    "evidenceStatus" "HadefEvidenceStatus" NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HadefActivityAyah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "HadefReminder" (
    "id" TEXT NOT NULL,
    "hadefId" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "timeOfDay" TEXT NOT NULL,
    "weekdays" "HadefWeekday"[] DEFAULT ARRAY[]::"HadefWeekday"[],
    "channel" "HadefReminderChannel" NOT NULL DEFAULT 'in_app',
    "message" TEXT,
    "lastSentAt" TIMESTAMP(3),
    "nextTriggerAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HadefReminder_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MushafActionEvent_learnerId_occurredAt_idx" ON "MushafActionEvent"("learnerId", "occurredAt");

-- CreateIndex
CREATE INDEX "MushafActionEvent_learnerId_action_idx" ON "MushafActionEvent"("learnerId", "action");

-- CreateIndex
CREATE INDEX "MushafActionEvent_causeId_idx" ON "MushafActionEvent"("causeId");

-- CreateIndex
CREATE INDEX "MushafActionEventAyah_ayahId_idx" ON "MushafActionEventAyah"("ayahId");

-- CreateIndex
CREATE INDEX "Hadef_learnerId_status_idx" ON "Hadef"("learnerId", "status");

-- CreateIndex
CREATE INDEX "Hadef_learnerId_startDate_endDate_idx" ON "Hadef"("learnerId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "Hadef_riwayaId_idx" ON "Hadef"("riwayaId");

-- CreateIndex
CREATE INDEX "Hadef_tariqId_idx" ON "Hadef"("tariqId");

-- CreateIndex
CREATE INDEX "Hadef_wajhId_idx" ON "Hadef"("wajhId");

-- CreateIndex
CREATE INDEX "HadefTarget_hadefId_idx" ON "HadefTarget"("hadefId");

-- CreateIndex
CREATE INDEX "HadefTarget_scope_idx" ON "HadefTarget"("scope");

-- CreateIndex
CREATE INDEX "HadefTargetAyah_ayahId_idx" ON "HadefTargetAyah"("ayahId");

-- CreateIndex
CREATE UNIQUE INDEX "HadefSchedule_hadefId_key" ON "HadefSchedule"("hadefId");

-- CreateIndex
CREATE INDEX "HadefOccurrence_scheduledFor_status_idx" ON "HadefOccurrence"("scheduledFor", "status");

-- CreateIndex
CREATE UNIQUE INDEX "HadefOccurrence_hadefId_scheduledFor_key" ON "HadefOccurrence"("hadefId", "scheduledFor");

-- CreateIndex
CREATE INDEX "HadefAyahProgress_hadefId_firstRecordedAt_idx" ON "HadefAyahProgress"("hadefId", "firstRecordedAt");

-- CreateIndex
CREATE INDEX "HadefAyahProgress_ayahId_idx" ON "HadefAyahProgress"("ayahId");

-- CreateIndex
CREATE UNIQUE INDEX "HadefAyahProgress_hadefId_ayahId_key" ON "HadefAyahProgress"("hadefId", "ayahId");

-- CreateIndex
CREATE INDEX "HadefActivityAyah_hadefId_recordedAt_idx" ON "HadefActivityAyah"("hadefId", "recordedAt");

-- CreateIndex
CREATE INDEX "HadefActivityAyah_hadefId_ayahId_recordedAt_idx" ON "HadefActivityAyah"("hadefId", "ayahId", "recordedAt");

-- CreateIndex
CREATE INDEX "HadefActivityAyah_occurrenceId_idx" ON "HadefActivityAyah"("occurrenceId");

-- CreateIndex
CREATE UNIQUE INDEX "HadefActivityAyah_hadefId_activityAyahTraceId_key" ON "HadefActivityAyah"("hadefId", "activityAyahTraceId");

-- CreateIndex
CREATE INDEX "HadefReminder_hadefId_enabled_idx" ON "HadefReminder"("hadefId", "enabled");

-- CreateIndex
CREATE INDEX "HadefReminder_enabled_nextTriggerAt_idx" ON "HadefReminder"("enabled", "nextTriggerAt");

-- AddForeignKey
ALTER TABLE "MushafActionEvent" ADD CONSTRAINT "MushafActionEvent_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "Learner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MushafActionEventAyah" ADD CONSTRAINT "MushafActionEventAyah_eventId_fkey" FOREIGN KEY ("eventId") REFERENCES "MushafActionEvent"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MushafActionEventAyah" ADD CONSTRAINT "MushafActionEventAyah_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hadef" ADD CONSTRAINT "Hadef_learnerId_fkey" FOREIGN KEY ("learnerId") REFERENCES "Learner"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hadef" ADD CONSTRAINT "Hadef_riwayaId_fkey" FOREIGN KEY ("riwayaId") REFERENCES "Riwaya"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hadef" ADD CONSTRAINT "Hadef_tariqId_fkey" FOREIGN KEY ("tariqId") REFERENCES "Tariq"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hadef" ADD CONSTRAINT "Hadef_wajhId_fkey" FOREIGN KEY ("wajhId") REFERENCES "Wajh"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefTarget" ADD CONSTRAINT "HadefTarget_hadefId_fkey" FOREIGN KEY ("hadefId") REFERENCES "Hadef"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefTargetAyah" ADD CONSTRAINT "HadefTargetAyah_targetId_fkey" FOREIGN KEY ("targetId") REFERENCES "HadefTarget"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefTargetAyah" ADD CONSTRAINT "HadefTargetAyah_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefSchedule" ADD CONSTRAINT "HadefSchedule_hadefId_fkey" FOREIGN KEY ("hadefId") REFERENCES "Hadef"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefOccurrence" ADD CONSTRAINT "HadefOccurrence_hadefId_fkey" FOREIGN KEY ("hadefId") REFERENCES "Hadef"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefAyahProgress" ADD CONSTRAINT "HadefAyahProgress_hadefId_fkey" FOREIGN KEY ("hadefId") REFERENCES "Hadef"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefAyahProgress" ADD CONSTRAINT "HadefAyahProgress_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefActivityAyah" ADD CONSTRAINT "HadefActivityAyah_hadefId_fkey" FOREIGN KEY ("hadefId") REFERENCES "Hadef"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefActivityAyah" ADD CONSTRAINT "HadefActivityAyah_activityAyahTraceId_fkey" FOREIGN KEY ("activityAyahTraceId") REFERENCES "ActivityAyahTrace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefActivityAyah" ADD CONSTRAINT "HadefActivityAyah_ayahId_fkey" FOREIGN KEY ("ayahId") REFERENCES "Ayah"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefActivityAyah" ADD CONSTRAINT "HadefActivityAyah_occurrenceId_fkey" FOREIGN KEY ("occurrenceId") REFERENCES "HadefOccurrence"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HadefReminder" ADD CONSTRAINT "HadefReminder_hadefId_fkey" FOREIGN KEY ("hadefId") REFERENCES "Hadef"("id") ON DELETE CASCADE ON UPDATE CASCADE;
