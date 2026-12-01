"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BackCloseNav } from "@/components/layout/back-close-nav";
import { ActionJournalContent } from "@/components/quran/mushaf/mushaf-history-content";

import type {
  StatisticsAction,
  StatisticsClassificationBreakdownItem,
  StatisticsResult,
} from "@/application/statistics/statistics-types";

type LearnerOption = {
  id: string;
  name: string | null;
  childProfileId: string | null;
};

type AuthState = "loading" | "authenticated" | "guest" | "error";
type QuranDimension = "bySurah" | "byJuz" | "byHizb" | "byPage";

const ACTIVE_LEARNER_KEY = "irtaki.activeLearnerId";
const ACTIVE_LEARNER_EVENT = "irtaki:active-learner-changed";

const ACTION_META: Record<StatisticsAction, { label: string; color: string }> = {

  listen: { label: "استماع", color: "#0d9488" },
  recite: { label: "تلاوة", color: "#7c3aed" },
  memorize: { label: "حفظ", color: "#16a34a" },
  revise: { label: "مراجعة", color: "#d97706" },
  tajwid: { label: "تجويد", color: "#db2777" },
  tadabbur: { label: "تدبر", color: "#0891b2" },
  talkin: { label: "تلقين", color: "#65a30d" },
  tathbit: { label: "تثبيت", color: "#9333ea" },
  qiraa: { label: "قراءة", color: "#475569" },
  khatma: { label: "ختمة", color: "#ea580c" },
  tahajjud: { label: "تهجد", color: "#4f46e5" },
  tarteel1: { label: "ترتيل ١", color: "#f59e0b" },
  tarteel2: { label: "ترتيل ٢", color: "#06b6d4" },
};

const QURAN_DIMENSIONS: {
  id: QuranDimension;
  label: string;
}[] = [
  { id: "bySurah", label: "السور" },
  { id: "byJuz", label: "الأجزاء" },
  { id: "byHizb", label: "الأحزاب" },
  { id: "byPage", label: "الصفحات" },
];

function getTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "Africa/Algiers";
  } catch {
    return "Africa/Algiers";
  }
}

function dateKeyInZone(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const values = Object.fromEntries(
    parts.map((part) => [part.type, part.value]),
  );

  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDateKey(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function formatNumber(value: number): string {
  return new Intl.NumberFormat("ar-DZ", {
    maximumFractionDigits: 0,
  }).format(value);
}

function formatDuration(value: number): string {
  const safe = Math.max(0, Math.floor(value));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;

  if (hours > 0) {
    return `${formatNumber(hours)} س ${formatNumber(minutes)} د`;
  }

  if (minutes > 0) {
    return `${formatNumber(minutes)} د`;
  }

  return `${formatNumber(seconds)} ث`;
}

function formatDate(value: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;

  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(`${value}T12:00:00.000Z`));
}

function formatPeriod(value: string): string {
  if (/^\d{4}-\d{2}$/.test(value)) {
    return new Intl.DateTimeFormat("ar-DZ", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(`${value}-01T12:00:00.000Z`));
  }

  return formatDate(value);
}

function StatCard({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) {
  return (
    <article className="min-w-0 rounded-2xl border border-[var(--border)] bg-[var(--background)] p-4 shadow-sm">
      <p className="text-sm text-[var(--muted)]">{label}</p>
      <p className="mt-2 break-words text-2xl font-bold tabular-nums sm:text-3xl">
        {value}
      </p>
      {detail ? (
        <p className="mt-1 text-xs text-[var(--muted)]">{detail}</p>
      ) : null}
    </article>
  );
}


type ClassificationMeasure =
  | "sessions"
  | "duration"
  | "ayahs"
  | "traces"
  | QuranDimension;

type QuranClassificationMethod = "unique" | "traces";

const CLASSIFICATION_MEASURES: {
  id: ClassificationMeasure;
  label: string;
}[] = [
  { id: "sessions", label: "الجلسات" },
  { id: "duration", label: "المدة" },
  { id: "ayahs", label: "الآيات المتميزة" },
  { id: "traces", label: "سجلات الآيات" },
  { id: "bySurah", label: "السور" },
  { id: "byJuz", label: "الأجزاء" },
  { id: "byHizb", label: "الأحزاب" },
  { id: "byPage", label: "الصفحات" },
];

const CLASSIFICATION_COLORS = [
  "#0d9488",
  "#7c3aed",
  "#d97706",
  "#2563eb",
  "#db2777",
  "#16a34a",
  "#0891b2",
  "#9333ea",
  "#ea580c",
  "#4f46e5",
];

function getClassificationMeasureValue(
  item: StatisticsClassificationBreakdownItem,
  measure: ClassificationMeasure,
  quranMethod: QuranClassificationMethod,
): number {
  switch (measure) {
    case "sessions":
      return item.activityCount;
    case "duration":
      return item.durationSec;
    case "ayahs":
      return item.uniqueAyahCount;
    case "traces":
      return item.traceCount;
    case "bySurah":
    case "byJuz":
    case "byHizb":
    case "byPage": {
      const entries = item.quran[measure];

      if (quranMethod === "unique") {
        return entries.length;
      }

      return entries.reduce(
        (sum, entry) => sum + entry.traceCount,
        0,
      );
    }
  }
}

function formatClassificationPercentage(value: number): string {
  return new Intl.NumberFormat("ar-DZ", {
    maximumFractionDigits: 1,
    minimumFractionDigits: 0,
  }).format(value);
}

function ClassificationStatisticsSection({
  title,
  description,
  crossTitle,
  items,
}: {
  title: string;
  description: string;
  crossTitle: string;
  items: StatisticsClassificationBreakdownItem[];
}) {
  const [dimension, setDimension] = useState<QuranDimension>("bySurah");
  const [measure, setMeasure] =
    useState<ClassificationMeasure>("sessions");
  const [quranMethod, setQuranMethod] =
    useState<QuranClassificationMethod>("unique");

  const dimensionLabels: Record<QuranDimension, string> = {
    bySurah: "السور",
    byJuz: "الأجزاء",
    byHizb: "الأحزاب",
    byPage: "الصفحات",
  };

  const isQuranMeasure =
    measure === "bySurah" ||
    measure === "byJuz" ||
    measure === "byHizb" ||
    measure === "byPage";

  const total = items.reduce(
    (sum, item) =>
      sum + getClassificationMeasureValue(item, measure, quranMethod),
    0,
  );

  const circumference = 2 * Math.PI * 48;

  let accumulated = 0;

  const segments = items.map((item, index) => {
    const value = getClassificationMeasureValue(
      item,
      measure,
      quranMethod,
    );
    const percentage = total > 0 ? (value / total) * 100 : 0;
    const length = total > 0
      ? (percentage / 100) * circumference
      : 0;

    const segment = {
      key: item.key,
      label: item.label,
      value,
      percentage,
      color: CLASSIFICATION_COLORS[index % CLASSIFICATION_COLORS.length],
      length,
      offset: accumulated,
    };

    accumulated += length;
    return segment;
  });

  const dimensionNames: Record<QuranDimension, string> = {
    bySurah: "سورة",
    byJuz: "جزء",
    byHizb: "حزب",
    byPage: "صفحة",
  };

  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
      <div>
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="mt-1 text-xs text-[var(--muted)]">{description}</p>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--background)] p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-semibold">نسبة التوزيع</h3>
            <p className="mt-1 text-xs text-[var(--muted)]">
              اختر المقياس وطريقة احتساب التوزيع بين الفئات.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs">
              <span className="text-[var(--muted)]">المقياس</span>
              <select
                value={measure}
                onChange={(event) =>
                  setMeasure(event.target.value as ClassificationMeasure)
                }
                className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
              >
                {CLASSIFICATION_MEASURES.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>

            {isQuranMeasure ? (
              <label className="flex items-center gap-2 text-xs">
                <span className="text-[var(--muted)]">طريقة الاحتساب</span>
                <select
                  value={quranMethod}
                  onChange={(event) =>
                    setQuranMethod(
                      event.target.value as QuranClassificationMethod,
                    )
                  }
                  className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 text-sm"
                >
                  <option value="unique">العناصر القرآنية المختلفة</option>
                  <option value="traces">عدد سجلات الآيات</option>
                </select>
              </label>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid min-w-0 items-center gap-5 md:grid-cols-[auto_minmax(0,1fr)]">
          <div className="flex justify-center">
            <div className="relative h-40 w-40 shrink-0">
              <svg
                viewBox="0 0 120 120"
                className="h-full w-full"
                role="img"
                aria-label={`التوزيع حسب ${CLASSIFICATION_MEASURES.find((option) => option.id === measure)?.label ?? ""}`}
              >
                <circle
                  cx="60"
                  cy="60"
                  r="48"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.12"
                  strokeWidth="15"
                />

                {total > 0
                  ? segments.map((segment) =>
                      segment.length > 0 ? (
                        <circle
                          key={segment.key}
                          cx="60"
                          cy="60"
                          r="48"
                          fill="none"
                          stroke={segment.color}
                          strokeWidth="15"
                          strokeDasharray={`${segment.length} ${circumference - segment.length}`}
                          strokeDashoffset={-segment.offset}
                          transform="rotate(-90 60 60)"
                        />
                      ) : null,
                    )
                  : null}
              </svg>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                <span className="text-2xl font-bold tabular-nums">
                  {total > 0 ? "100%" : "0%"}
                </span>
                <span className="mt-1 max-w-24 text-[10px] text-[var(--muted)]">
                  {CLASSIFICATION_MEASURES.find(
                    (option) => option.id === measure,
                  )?.label}
                </span>
                <span className="mt-1 text-xs font-semibold tabular-nums">
                  {formatNumber(total)}
                </span>
              </div>
            </div>
          </div>

          <div className="grid min-w-0 gap-2 sm:grid-cols-2">
            {segments.map((segment) => (
              <div
                key={segment.key}
                className="flex min-w-0 items-center justify-between gap-3 rounded-lg bg-[var(--surface)] p-2.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-sm"
                    style={{ backgroundColor: segment.color }}
                  />
                  <span className="truncate text-sm font-medium">
                    {segment.label}
                  </span>
                </div>

                <div className="shrink-0 text-end">
                  <p className="text-sm font-bold tabular-nums">
                    {formatClassificationPercentage(segment.percentage)}%
                  </p>
                  <p className="text-[10px] text-[var(--muted)] tabular-nums">
                    {formatNumber(segment.value)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {total === 0 ? (
          <p className="mt-3 text-center text-xs text-[var(--muted)]">
            لا توجد بيانات كافية لحساب النسب في هذا المقياس.
          </p>
        ) : null}

        {measure === "duration" ? (
          <p className="mt-3 text-center text-xs text-[var(--muted)]">
            المدة الإجمالية: {formatDuration(total)}
          </p>
        ) : null}

        {isQuranMeasure ? (
          <p className="mt-3 text-center text-xs text-[var(--muted)]">
            {quranMethod === "unique"
              ? "الاحتساب حسب عدد العناصر القرآنية المختلفة."
              : "الاحتساب حسب مجموع سجلات الآيات."}
          </p>
        ) : null}
      </div>

      {items.every((item) => item.activityCount === 0) ? (
        <p className="text-sm text-[var(--muted)]">
          لا توجد جلسات مصنفة في هذه الفترة.
        </p>
      ) : (
        <div className="grid min-w-0 gap-3 xl:grid-cols-2">
          {items
            .filter((item) => item.activityCount > 0)
            .map((item) => {
              const quranItems = item.quran[dimension];
              const quranMax = Math.max(
                1,
                ...quranItems.map((entry) => entry.traceCount),
              );

              return (
                <article
                  key={item.key}
                  className="min-w-0 rounded-xl border border-[var(--border)] p-3 sm:p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="font-bold">{item.label}</h3>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {formatNumber(item.activityCount)} جلسة ·{" "}
                        {formatNumber(item.finishedActivityCount)} منتهية
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="font-bold tabular-nums">
                        {formatDuration(item.durationSec)}
                      </p>
                      <p className="text-[10px] text-[var(--muted)]">
                        المدة المسجلة
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                    <div className="rounded-lg bg-[var(--surface)] p-2">
                      <p className="text-xs text-[var(--muted)]">الآيات</p>
                      <p className="mt-1 font-semibold tabular-nums">
                        {formatNumber(item.uniqueAyahCount)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface)] p-2">
                      <p className="text-xs text-[var(--muted)]">السجلات</p>
                      <p className="mt-1 font-semibold tabular-nums">
                        {formatNumber(item.traceCount)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-[var(--surface)] p-2">
                      <p className="text-xs text-[var(--muted)]">الموثقة</p>
                      <p className="mt-1 font-semibold tabular-nums">
                        {formatNumber(item.validatedUniqueAyahCount)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4">
                    <p className="text-xs font-semibold">التوزيع القرآني</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(Object.keys(dimensionLabels) as QuranDimension[]).map(
                        (key) => (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={dimension === key}
                            onClick={() => setDimension(key)}
                            className={`min-h-8 rounded-lg border px-2.5 text-xs ${
                              dimension === key
                                ? "border-[var(--foreground)] bg-[var(--surface)]"
                                : "border-[var(--border)]"
                            }`}
                          >
                            {dimensionLabels[key]}
                          </button>
                        ),
                      )}
                    </div>

                    {quranItems.length === 0 ? (
                      <p className="mt-3 text-xs text-[var(--muted)]">
                        لا توجد سجلات آيات مصنفة هنا.
                      </p>
                    ) : (
                      <>
                        <p className="mt-2 text-[10px] text-[var(--muted)]">
                          عدد {dimensionNames[dimension]} المختلفة · عدد الآيات
                          المسجلة
                        </p>
                        <div className="mt-3 max-h-40 space-y-2 overflow-y-auto">
                          {quranItems.map((entry) => (
                            <div
                              key={entry.key}
                              className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-2"
                            >
                              <span className="text-xs tabular-nums">
                                {formatNumber(entry.key)}
                              </span>
                              <div className="h-2 overflow-hidden rounded-full bg-[var(--surface)]">
                                <div
                                  className="h-full rounded-full bg-teal-600"
                                  style={{
                                    width: `${(entry.traceCount / quranMax) * 100}%`,
                                  }}
                                />
                              </div>
                              <span className="text-xs tabular-nums">
                                {formatNumber(entry.uniqueAyahCount)}
                              </span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {item.crossBreakdown.length > 0 ? (
                    <div className="mt-4 border-t border-[var(--border)] pt-3">
                      <p className="text-xs font-semibold">{crossTitle}</p>
                      {(() => {
                        const crossTotal = item.crossBreakdown.reduce(
                          (sum, cross) => sum + cross.activityCount,
                          0,
                        );
                        const crossCircumference = 2 * Math.PI * 40;
                        let crossAccumulated = 0;

                        const crossSegments = item.crossBreakdown.map(
                          (cross, index) => {
                            const percentage =
                              crossTotal > 0
                                ? (cross.activityCount / crossTotal) * 100
                                : 0;
                            const length =
                              (percentage / 100) * crossCircumference;

                            const segment = {
                              ...cross,
                              percentage,
                              length,
                              offset: crossAccumulated,
                              color:
                                CLASSIFICATION_COLORS[
                                  index % CLASSIFICATION_COLORS.length
                                ],
                            };

                            crossAccumulated += length;
                            return segment;
                          },
                        );

                        return (
                          <div className="mt-3 grid min-w-0 grid-cols-[112px_minmax(0,1fr)] items-center gap-3">
                            <div className="relative h-28 w-28 shrink-0">
                              <svg
                                viewBox="0 0 100 100"
                                className="h-full w-full"
                                role="img"
                                aria-label={`${crossTitle} : ${formatNumber(crossTotal)} جلسة`}
                              >
                                <circle
                                  cx="50"
                                  cy="50"
                                  r="40"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeOpacity="0.12"
                                  strokeWidth="12"
                                />

                                {crossTotal > 0
                                  ? crossSegments.map((segment) => (
                                      <circle
                                        key={segment.key}
                                        cx="50"
                                        cy="50"
                                        r="40"
                                        fill="none"
                                        stroke={segment.color}
                                        strokeWidth="12"
                                        strokeDasharray={`${segment.length} ${crossCircumference - segment.length}`}
                                        strokeDashoffset={-segment.offset}
                                        transform="rotate(-90 50 50)"
                                      />
                                    ))
                                  : null}
                              </svg>

                              <div className="absolute inset-0 flex flex-col items-center justify-center">
                                <span className="text-lg font-bold tabular-nums">
                                  {formatNumber(crossTotal)}
                                </span>
                                <span className="text-[10px] text-[var(--muted)]">
                                  جلسة
                                </span>
                              </div>
                            </div>

                            <div className="min-w-0 space-y-2">
                              {crossSegments.map((segment) => (
                                <div
                                  key={segment.key}
                                  className="flex min-w-0 items-start gap-2 text-xs"
                                >
                                  <span
                                    className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-sm"
                                    style={{
                                      backgroundColor: segment.color,
                                    }}
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                                      <span className="font-medium">
                                        {segment.label}
                                      </span>
                                      <span className="tabular-nums text-[var(--muted)]">
                                        {formatClassificationPercentage(
                                          segment.percentage,
                                        )}%
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[var(--muted)] tabular-nums">
                                      {formatNumber(segment.activityCount)} جلسة
                                      {" · "}
                                      {formatDuration(segment.durationSec)}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  ) : null}
                </article>
              );
            })}
        </div>
      )}
    </section>
  );
}


export default function StatisticsPage() {
  const [authState, setAuthState] = useState<AuthState>("loading");
  const [learners, setLearners] = useState<LearnerOption[]>([]);
  const [learnerId, setLearnerId] = useState<string | null>(null);

  const [dateRange, setDateRange] = useState(() => {
    const zone = getTimeZone();
    const today = dateKeyInZone(new Date(), zone);

    return {
      timeZone: zone,
      from: shiftDateKey(today, -29),
      to: today,
    };
  });

  const { timeZone, from, to } = dateRange;

  const setFrom = (value: string) =>
    setDateRange((current) => ({ ...current, from: value }));

  const setTo = (value: string) =>
    setDateRange((current) => ({ ...current, to: value }));

  const [groupBy, setGroupBy] = useState<"day" | "week" | "month">("day");
  const [stats, setStats] = useState<StatisticsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [selectedTimelineKey, setSelectedTimelineKey] = useState<string | null>(null);
  const [quranDimension, setQuranDimension] =
    useState<QuranDimension>("byHizb");

  const [filterRiwayaId, setFilterRiwayaId] = useState<number | null>(null);
  const [filterTariqId, setFilterTariqId] = useState<number | null>(null);
  const [filterWajhId, setFilterWajhId] = useState<number | null>(null);
  const [riwayaOptions, setRiwayaOptions] = useState<
    {
      id: number;
      shortName: string;
      fullName: string;
      turuqCount?: number;
    }[]
  >([]);
  const [riwayaFilterQuery, setRiwayaFilterQuery] = useState("");
  const [riwayaFilterOpen, setRiwayaFilterOpen] = useState(false);
  const [tariqOptions, setTariqOptions] = useState<
    { id: number; name: string }[]
  >([]);
  const [wajhOptions, setWajhOptions] = useState<
    { id: number; name: string }[]
  >([]);
  const [axisTab, setAxisTab] = useState<
    "combination" | "riwaya" | "tariq" | "wajh"
  >("combination");



  // Authentification et synchronisation du profil actuel.
  useEffect(() => {
    let alive = true;

    function readRememberedLearner(): string | null {
      try {
        return window.localStorage.getItem(ACTIVE_LEARNER_KEY);
      } catch {
        return null;
      }
    }

    function handleActiveLearner(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;

      setLearnerId(
        typeof detail === "string" && detail.length > 0
          ? detail
          : readRememberedLearner(),
      );
    }

    function handleStorage(event: StorageEvent) {
      if (event.key === ACTIVE_LEARNER_KEY || event.key === null) {
        setLearnerId(readRememberedLearner());
      }
    }

    window.addEventListener(ACTIVE_LEARNER_EVENT, handleActiveLearner);
    window.addEventListener("storage", handleStorage);

    async function loadAccount() {
      try {
        const sessionResponse = await fetch("/api/auth/session", {
          cache: "no-store",
        });

        if (!sessionResponse.ok) {
          throw new Error("تعذر التحقق من جلسة الحساب.");
        }

        const sessionPayload = (await sessionResponse.json()) as {
          user?: unknown;
        };

        if (!sessionPayload.user) {
          if (alive) {
            setAuthState("guest");
            setLearners([]);
            setLearnerId(null);
          }
          return;
        }

        const historyResponse = await fetch("/api/history", {
          cache: "no-store",
        });

        if (historyResponse.status === 401) {
          if (alive) setAuthState("guest");
          return;
        }

        if (!historyResponse.ok) {
          throw new Error("تعذر تحميل المستخدمين المرتبطين بالحساب.");
        }

        const payload = (await historyResponse.json()) as {
          learners?: LearnerOption[];
        };

        const available = Array.isArray(payload.learners)
          ? payload.learners.filter(
              (item) =>
                item &&
                typeof item.id === "string" &&
                item.id.length > 0,
            )
          : [];

        if (!alive) return;

        const rememberedId = readRememberedLearner();

        const current =
          available.find((item) => item.id === rememberedId) ??
          available.find((item) => item.childProfileId === null) ??
          available[0] ??
          null;

        setLearners(available);
        setLearnerId(current?.id ?? null);
        setAuthState("authenticated");

        if (current) {
          try {
            window.localStorage.setItem(ACTIVE_LEARNER_KEY, current.id);
          } catch {
            // Le profil reste sélectionné en mémoire.
          }
        }
      } catch (loadError) {
        if (!alive) return;

        setAuthState("error");
        setError(
          loadError instanceof Error
            ? loadError.message
            : "تعذر تحميل بيانات الحساب.",
        );
      }
    }

    void loadAccount();

    return () => {
      alive = false;
      window.removeEventListener(ACTIVE_LEARNER_EVENT, handleActiveLearner);
      window.removeEventListener("storage", handleStorage);
    };
  }, []);

  // Chargement des listes pour les filtres (رواية / طريق / وجه).
  useEffect(() => {
    void fetch("/api/riwayat")
      .then((r) => r.json())
      .then((p) => {
        if (Array.isArray(p?.data)) {
          setRiwayaOptions(
            p.data.map(
              (r: {
                id: number;
                shortName: string;
                fullName: string;
                turuqCount?: number;
              }) => ({
                id: r.id,
                shortName: r.shortName,
                fullName: r.fullName,
                turuqCount: r.turuqCount,
              }),
            ),
          );
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (filterRiwayaId === null) {
      setTariqOptions([]);
      return;
    }
    void fetch(`/api/turuq?riwayaId=${filterRiwayaId}`)
      .then((r) => r.json())
      .then((p) => {
        if (Array.isArray(p?.data)) {
          setTariqOptions(
            p.data.map((t: { id: number; name: string }) => ({
              id: t.id,
              name: t.name,
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [filterRiwayaId]);

  useEffect(() => {
    if (filterTariqId === null) {
      setWajhOptions([]);
      return;
    }
    void fetch(`/api/turuq/${filterTariqId}/wujuh`)
      .then((r) => r.json())
      .then((p) => {
        if (Array.isArray(p?.data)) {
          setWajhOptions(
            p.data.map((w: { id: number; name: string }) => ({
              id: w.id,
              name: w.name,
            })),
          );
        }
      })
      .catch(() => undefined);
  }, [filterTariqId]);

  // Chargement des statistiques du profil actuel.
  useEffect(() => {
    if (authState !== "authenticated" || !learnerId || !from || !to) {
      return;
    }

    const controller = new AbortController();

    const params = new URLSearchParams({
      learnerId,
      from,
      to,
      timeZone,
      groupBy,
    });
    if (filterRiwayaId !== null) params.set("riwayaId", String(filterRiwayaId));
    if (filterTariqId !== null) params.set("tariqId", String(filterTariqId));
    if (filterWajhId !== null) params.set("wajhId", String(filterWajhId));

    async function loadStatistics() {
      setStats(null);
      setLoading(true);
      setError(null);
      setSelectedTimelineKey(null);

      try {
        const response = await fetch(
          `/api/learning/statistics?${params.toString()}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        const payload = (await response.json().catch(() => null)) as
          | (StatisticsResult & { error?: string })
          | null;

        if (response.status === 401) {
          setAuthState("guest");
          setStats(null);
          return;
        }

        if (!response.ok) {
          throw new Error(
            payload?.error === "LEARNER_NOT_FOUND"
              ? "المستخدم الحالي غير مرتبط بهذا الحساب. اختر مستخدماً آخر."
              : payload?.error ?? "تعذر تحميل الإحصائيات.",
          );
        }

        if (!payload) {
          throw new Error("استجابة الإحصائيات غير صالحة.");
        }

        setStats(payload);
      } catch (loadError) {
        if (controller.signal.aborted) return;

        setStats(null);
        setError(
          loadError instanceof Error
            ? loadError.message
            : "تعذر تحميل الإحصائيات.",
        );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    void loadStatistics();

    return () => controller.abort();
  }, [authState, learnerId, from, to, timeZone, groupBy, filterRiwayaId, filterTariqId, filterWajhId]);

  const activeLearner =
    learners.find((item) => item.id === learnerId) ?? null;

  const modeItems = useMemo(
    () => (stats?.byAction ?? []).filter((item) => item.activityCount > 0),
    [stats],
  );

  const modeTotal = modeItems.reduce(
    (total, item) => total + item.activityCount,
    0,
  );

  const modeGradient = useMemo(() => {
    if (modeTotal === 0) {
      return "conic-gradient(var(--border) 0% 100%)";
    }

    let cursor = 0;

    const segments = modeItems.map((item) => {
      const color = ACTION_META[item.action].color;
      const start = cursor;

      cursor += (item.activityCount / modeTotal) * 100;

      return `${color} ${start}% ${cursor}%`;
    });

    return `conic-gradient(${segments.join(", ")})`;
  }, [modeItems, modeTotal]);

  const selectedTimeline =
    stats?.timeline.find((item) => item.key === selectedTimelineKey) ?? null;

  const axisItems = useMemo(() => {
    if (!stats?.byAxis) return [];
    switch (axisTab) {
      case "combination": return stats.byAxis.byCombination;
      case "riwaya": return stats.byAxis.byRiwaya;
      case "tariq": return stats.byAxis.byTariq;
      case "wajh": return stats.byAxis.byWajh;
      default: return [];
    }
  }, [stats, axisTab]);

  const axisMax = Math.max(1, ...axisItems.map((i) => i.traceCount));

  const quranItems = stats?.quran[quranDimension] ?? [];

  const quranMax = Math.max(
    1,
    ...quranItems.map((item) => item.traceCount),
  );

  const timelineMax = Math.max(
    1,
    ...(stats?.timeline.map((item) => item.activityCount) ?? [0]),
  );

  function selectLearner(id: string) {
    setLearnerId(id);

    try {
      window.localStorage.setItem(ACTIVE_LEARNER_KEY, id);
    } catch {
      // Le profil reste sélectionné en mémoire.
    }

    window.dispatchEvent(
      new CustomEvent(ACTIVE_LEARNER_EVENT, { detail: id }),
    );
  }

  return (
    <div
      className="mx-auto w-full min-w-0 max-w-6xl space-y-5"
      dir="rtl"
    >
      <BackCloseNav />
      <header className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold sm:text-3xl">
              الإحصائيات
            </h1>          </div>

                  </div>
      </header>

      {authState === "loading" ? (
        <div
          className="rounded-2xl border border-[var(--border)] p-5 text-sm text-[var(--muted)]"
          aria-live="polite"
        >
          جارٍ تحميل الحساب...
        </div>
      ) : null}

      {authState === "guest" ? (
        <section className="rounded-2xl border border-[var(--border)] p-6 text-center">
          <h2 className="font-semibold">
            الإحصائيات الشخصية تتطلب تسجيل الدخول
          </h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            سجّل الدخول لعرض أنشطتك وبيانات المستخدم الحالي.
          </p>
          <Link
            href="/"
            className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-medium"
          >
            العودة إلى الرئيسية
          </Link>
        </section>
      ) : null}

      {authState === "error" ? (
        <div
          className="rounded-2xl border border-[var(--border)] p-4 text-sm"
          role="alert"
        >
          {error ?? "تعذر تحميل الحساب."}
        </div>
      ) : null}

      {authState === "authenticated" ? (
        <>
          <section className="grid min-w-0 gap-3 rounded-2xl border border-[var(--border)] p-3 sm:grid-cols-2 sm:p-4">
            {learners.length > 0 ? (null) : (
              <p className="self-center text-sm text-[var(--muted)]">
                لا يوجد مستخدم مرتبط بهذا الحساب.
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="min-w-0 space-y-1.5 text-sm">
                <span className="font-medium">من تاريخ</span>
                <input
                  type="date"
                  value={from}
                  max={to || undefined}
                  onChange={(event) => setFrom(event.target.value)}
                  className="min-h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm"
                />
              </label>

              <label className="min-w-0 space-y-1.5 text-sm">
                <span className="font-medium">إلى تاريخ</span>
                <input
                  type="date"
                  value={to}
                  min={from || undefined}
                  max={dateKeyInZone(new Date(), timeZone)}
                  onChange={(event) => setTo(event.target.value)}
                  className="min-h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
              <span className="text-sm font-medium">التجميع:</span>

              {([
                ["day", "يومي"],
                ["week", "أسبوعي"],
                ["month", "شهري"],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={groupBy === value}
                  onClick={() => setGroupBy(value)}
                  className={`min-h-10 rounded-lg border px-4 text-sm font-medium transition ${
                    groupBy === value
                      ? "border-[var(--foreground)] bg-[var(--surface)]"
                      : "border-[var(--border)] hover:bg-[var(--surface)]"
                  }`}
                >
                  {label}
                </button>
              ))}

              <span className="me-auto text-xs text-[var(--muted)]">
                {timeZone}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-2 sm:col-span-2 sm:grid-cols-3">
              <label className="min-w-0 space-y-1.5 text-sm">
                <span className="font-medium">الرواية</span>
                <div className="relative">
                  <input
                    id="filter-riwaya"
                    type="text"
                    autoComplete="off"
                    dir="rtl"
                    placeholder="ابحث أو اختر رواية..."
                    className="min-h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm placeholder:text-[var(--muted)]"
                    value={riwayaFilterQuery}
                    onFocus={() => setRiwayaFilterOpen(true)}
                    onBlur={() =>
                      window.setTimeout(() => setRiwayaFilterOpen(false), 150)
                    }
                    onChange={(event) => {
                      const v = event.target.value;
                      setRiwayaFilterQuery(v);
                      setRiwayaFilterOpen(true);
                      if (v.trim() === "" && filterRiwayaId !== null) {
                        setFilterRiwayaId(null);
                        setFilterTariqId(null);
                        setFilterWajhId(null);
                      }
                    }}
                  />
                  {riwayaFilterOpen ? (() => {
                    const q = riwayaFilterQuery.trim().toLowerCase();
                    const base = q
                      ? riwayaOptions.filter(
                          (r) =>
                            r.shortName.toLowerCase().includes(q) ||
                            r.fullName.toLowerCase().includes(q),
                        )
                      : riwayaOptions;
                    const hasCountInfo = riwayaOptions.some(
                      (r) => typeof r.turuqCount === "number",
                    );
                    const available = hasCountInfo
                      ? base.filter((r) => (r.turuqCount ?? 0) > 0)
                      : base;
                    const unavailable = hasCountInfo
                      ? base.filter((r) => (r.turuqCount ?? 0) === 0)
                      : [];

                    const selectRiwaya = (r: {
                      id: number;
                      shortName: string;
                      fullName: string;
                    }) => {
                      if (r.id !== filterRiwayaId) {
                        setFilterTariqId(null);
                        setFilterWajhId(null);
                      }
                      setFilterRiwayaId(r.id);
                      setRiwayaFilterQuery(
                        `${r.shortName} — ${r.fullName}`,
                      );
                      setRiwayaFilterOpen(false);
                    };

                    return (
                      <ul
                        role="listbox"
                        className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--background)] shadow-lg"
                      >
                        <li
                          role="option"
                          aria-selected={filterRiwayaId === null}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setFilterRiwayaId(null);
                            setRiwayaFilterQuery("");
                            setFilterTariqId(null);
                            setFilterWajhId(null);
                            setRiwayaFilterOpen(false);
                          }}
                          className="cursor-pointer px-3 py-2 text-sm text-[var(--muted)] hover:bg-[var(--surface)]"
                        >
                          الكل
                        </li>

                        {available.length > 0 ? (
                          <li className="px-3 pb-1 pt-2 text-xs font-semibold text-[var(--muted)]">
                            متوفرة
                          </li>
                        ) : null}
                        {available.map((r) => (
                          <li
                            key={r.id}
                            role="option"
                            aria-selected={filterRiwayaId === r.id}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => selectRiwaya(r)}
                            className="cursor-pointer px-3 py-2 text-sm font-bold text-[var(--foreground)] hover:bg-[var(--surface)]"
                          >
                            {r.shortName} — {r.fullName}
                          </li>
                        ))}

                        {unavailable.length > 0 ? (
                          <li className="px-3 pb-1 pt-2 text-xs font-semibold text-[var(--muted)]">
                            غير متوفرة
                          </li>
                        ) : null}
                        {unavailable.map((r) => (
                          <li
                            key={r.id}
                            role="option"
                            aria-selected={filterRiwayaId === r.id}
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => selectRiwaya(r)}
                            className="cursor-pointer px-3 py-2 text-sm text-[var(--muted)] hover:bg-[var(--surface)]"
                          >
                            {r.shortName} — {r.fullName}
                          </li>
                        ))}
                      </ul>
                    );
                  })() : null}
                </div>
              </label>

              <label className="min-w-0 space-y-1.5 text-sm">
                <span className="font-medium">الطريق</span>
                <select
                  id="filter-tariq"
                  className="min-h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm"
                  value={filterTariqId ?? ""}
                  disabled={filterRiwayaId === null || tariqOptions.length === 0}
                  onChange={(event) => {
                    const v = event.target.value;
                    setFilterTariqId(v ? Number(v) : null);
                    setFilterWajhId(null);
                  }}
                >
                  <option value="">الكل</option>
                  {tariqOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="min-w-0 space-y-1.5 text-sm">
                <span className="font-medium">الوجه</span>
                <select
                  id="filter-wajh"
                  className="min-h-11 w-full min-w-0 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2 text-sm"
                  value={filterWajhId ?? ""}
                  disabled={filterTariqId === null || wajhOptions.length === 0}
                  onChange={(event) => {
                    const v = event.target.value;
                    setFilterWajhId(v ? Number(v) : null);
                  }}
                >
                  <option value="">الكل</option>
                  {wajhOptions.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {error ? (
            <div
              className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3 text-sm"
              role="alert"
            >
              {error}
            </div>
          ) : null}

          {loading ? (
            <div
              className="rounded-xl border border-[var(--border)] p-4 text-sm text-[var(--muted)]"
              aria-live="polite"
            >
              جارٍ تحميل الإحصائيات...
            </div>
          ) : null}

          {stats && learnerId ? (
            <>
              <section className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-bold">النظرة العامة</h2>
                  <span className="text-xs text-[var(--muted)]">
                    {formatDate(stats.period.from)} — {formatDate(stats.period.to)}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:grid-cols-4">
                  <StatCard
                    label="إجمالي الجلسات"
                    value={formatNumber(stats.summary.activityCount)}
                    detail={`${formatNumber(stats.summary.finishedActivityCount)} جلسة منتهية`}
                  />
                  <StatCard
                    label="أيام النشاط"
                    value={formatNumber(stats.summary.activeDayCount)}
                  />
                  <StatCard
                    label="المدة المسجلة"
                    value={formatDuration(stats.summary.durationSec)}
                    detail={`${formatNumber(stats.summary.activitiesWithDuration)} جلسة لها مدة مسجلة`}
                  />
                  <StatCard
                    label="آيات لها سجلات"
                    value={formatNumber(stats.summary.uniqueAyahCount)}
                    detail={`${formatNumber(stats.summary.validatedUniqueAyahCount)} مكتملة أو جزئية`}
                  />
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <StatCard
                    label="سجلات الآيات"
                    value={formatNumber(stats.summary.traceCount)}
                  />
                  <StatCard
                    label="سجلات مكتملة أو جزئية"
                    value={formatNumber(stats.summary.validatedTraceCount)}
                  />
                  <StatCard
                    label="متوسط مدة الجلسة المسجلة"
                    value={formatDuration(stats.summary.averageDurationSec)}
                  />
                </div>
              </section>

              <section className="grid min-w-0 gap-4 lg:grid-cols-2">
                <article className="min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
                  <h2 className="font-bold">
                    توزيع الأنشطة حسب النشاط
                  </h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    عدد الجلسات المسجلة لكل وضع تعلم.
                  </p>

                  <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-center sm:justify-around">
                    <div
                      className="relative h-44 w-44 shrink-0 rounded-full"
                      role="img"
                      aria-label="توزيع الجلسات حسب وضع التعلم"
                      style={{ background: modeGradient }}
                    >
                      <div className="absolute inset-7 flex flex-col items-center justify-center rounded-full border border-[var(--border)] bg-[var(--background)]">
                        <span className="text-3xl font-bold tabular-nums">
                          {formatNumber(modeTotal)}
                        </span>
                        <span className="mt-1 text-xs text-[var(--muted)]">
                          جلسة
                        </span>
                      </div>
                    </div>

                    <div className="grid w-full min-w-0 gap-2">
                      {modeItems.length === 0 ? (
                        <p className="text-sm text-[var(--muted)]">
                          لا توجد أنشطة في هذه الفترة.
                        </p>
                      ) : (
                        modeItems.map((item) => (
                          <div
                            key={item.action}
                            className="flex min-w-0 items-center justify-between gap-3 text-sm"
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <span
                                className="h-3 w-3 shrink-0 rounded-full"
                                style={{
                                  backgroundColor: ACTION_META[item.action].color,
                                }}
                              />
                              <span className="truncate">
                                {ACTION_META[item.action].label}
                              </span>
                            </span>

                            <span className="shrink-0 font-semibold tabular-nums">
                              {formatNumber(item.activityCount)}
                              <span className="text-xs font-normal text-[var(--muted)]">
                                {" "}
                                (
                                {Math.round(
                                  (item.activityCount / modeTotal) * 100,
                                )}
                                %)
                              </span>
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </article>

                <article className="min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
                  <h2 className="font-bold">النشاط عبر الزمن</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    اختر عموداً لعرض تفاصيل الفترة.
                  </p>

                  {stats.timeline.length > 0 ? (
                    <div className="mt-4 flex min-w-0 items-end gap-1.5 overflow-x-auto pb-2 sm:gap-2">
                      {stats.timeline.map((item) => {
                        const height =
                          item.activityCount === 0
                            ? 2
                            : Math.max(
                                5,
                                (item.activityCount / timelineMax) * 112,
                              );

                        const selected = item.key === selectedTimelineKey;

                        return (
                          <button
                            key={item.key}
                            type="button"
                            title={`${formatPeriod(item.key)}: ${formatNumber(item.activityCount)} جلسة`}
                            aria-label={`${formatPeriod(item.key)}، ${formatNumber(item.activityCount)} جلسة، ${formatNumber(item.traceCount)} سجل آية`}
                            aria-pressed={selected}
                            onClick={() =>
                              setSelectedTimelineKey(
                                selected ? null : item.key,
                              )
                            }
                            className="flex min-w-9 flex-1 flex-col items-center gap-1 rounded-lg px-1 py-2 hover:bg-[var(--surface)]"
                          >
                            <span className="text-xs tabular-nums">
                              {item.activityCount
                                ? formatNumber(item.activityCount)
                                : ""}
                            </span>

                            <span className="flex h-28 w-full items-end justify-center rounded-md bg-[var(--surface)] p-1">
                              <span
                                className="w-full rounded-sm transition-all"
                                style={{
                                  height: `${height}px`,
                                  backgroundColor: selected
                                    ? "var(--foreground)"
                                    : "#0d9488",
                                }}
                              />
                            </span>

                            <span className="max-w-16 truncate text-[10px] text-[var(--muted)]">
                              {item.key}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="mt-4 text-sm text-[var(--muted)]">
                      لا توجد بيانات لهذه الفترة.
                    </p>
                  )}

                  {selectedTimeline ? (
                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface)] p-3 text-center sm:grid-cols-3">
                      <div>
                        <p className="text-xs text-[var(--muted)]">الجلسات</p>
                        <p className="mt-1 font-bold tabular-nums">
                          {formatNumber(selectedTimeline.activityCount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[var(--muted)]">المدة</p>
                        <p className="mt-1 font-bold tabular-nums">
                          {formatDuration(selectedTimeline.durationSec)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-[var(--muted)]">
                          سجلات الآيات
                        </p>
                        <p className="mt-1 font-bold tabular-nums">
                          {formatNumber(selectedTimeline.traceCount)}
                        </p>
                      </div>
                    </div>
                  ) : null}
                </article>
              </section>

              <ClassificationStatisticsSection
                title="التوزيع حسب الأداء (Adaa)"
                description="عدد الجلسات ومدتها والآيات المسجلة حسب طريقة الأداء."
                crossTitle="توزيع Nachat حسب Adaa"
                items={stats.byAdaa}
              />

              <ClassificationStatisticsSection
                title="التوزيع حسب النشاط (Nachat)"
                description="عدد الجلسات ومدتها والآيات المسجلة حسب النشاط."
                crossTitle="توزيع Adaa حسب Nachat"
                items={stats.byNachat}
              />

              {groupBy === "day" ? (
                <section className="rounded-2xl border border-[var(--border)] p-4 sm:p-5">
                  <h2 className="font-bold">تقويم النشاط</h2>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    كل مربع يمثل يوماً؛ يزداد اللون مع عدد الجلسات المسجلة.
                  </p>

                  <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-2">
                    {stats.timeline.map((item) => {
                      const intensity =
                        item.activityCount === 0
                          ? 0
                          : Math.min(
                              1,
                              0.25 +
                                (item.activityCount / timelineMax) * 0.75,
                            );

                      return (
                        <button
                          key={item.key}
                          type="button"
                          title={`${formatDate(item.key)}: ${formatNumber(item.activityCount)} جلسة`}
                          onClick={() => setSelectedTimelineKey(item.key)}
                          className="flex aspect-square min-w-0 flex-col items-center justify-center rounded-md border border-[var(--border)] text-xs transition hover:scale-105"
                          style={{
                            backgroundColor:
                              intensity === 0
                                ? "var(--surface)"
                                : `rgba(13, 148, 136, ${intensity})`,
                            color:
                              intensity > 0.55 ? "white" : "var(--foreground)",
                          }}
                        >
                          <span>{item.key.slice(8)}</span>
                          {item.activityCount > 0 ? (
                            <span className="text-[10px]">
                              {formatNumber(item.activityCount)}
                            </span>
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              <section className="min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold">
                      التوزيع حسب أجزاء القرآن
                    </h2>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      عدد سجلات الآيات والآيات المميزة في كل قسم.
                    </p>
                  </div>

                  <div className="flex max-w-full flex-wrap gap-1.5">
                    {QURAN_DIMENSIONS.map((dimension) => (
                      <button
                        key={dimension.id}
                        type="button"
                        aria-pressed={quranDimension === dimension.id}
                        onClick={() => setQuranDimension(dimension.id)}
                        className={`min-h-9 rounded-lg border px-3 text-xs font-medium ${
                          quranDimension === dimension.id
                            ? "border-[var(--foreground)] bg-[var(--surface)]"
                            : "border-[var(--border)]"
                        }`}
                      >
                        {dimension.label}
                      </button>
                    ))}
                  </div>
                </div>

                {quranItems.length === 0 ? (
                  <p className="mt-5 text-sm text-[var(--muted)]">
                    لا توجد سجلات قرآنية في هذا القسم خلال الفترة المحددة.
                  </p>
                ) : (
                  <div className="mt-5 max-h-96 space-y-3 overflow-y-auto pe-1">
                    {quranItems.map((item) => (
                      <div
                        key={item.key}
                        className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3"
                      >
                        <span className="text-sm font-semibold tabular-nums">
                          {formatNumber(item.key)}
                        </span>

                        <div className="min-w-0">
                          <div className="h-3 overflow-hidden rounded-full bg-[var(--surface)]">
                            <div
                              className="h-full rounded-full bg-teal-600"
                              style={{
                                width: `${(item.traceCount / quranMax) * 100}%`,
                              }}
                            />
                          </div>

                          <p className="mt-1 text-[10px] text-[var(--muted)]">
                            {formatNumber(item.uniqueAyahCount)} آية مميزة ·{" "}
                            {formatNumber(item.validatedUniqueAyahCount)} مكتملة أو جزئية
                          </p>
                        </div>

                        <span className="text-xs font-semibold tabular-nums">
                          {formatNumber(item.traceCount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="min-w-0 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-bold">
                      التوزيع حسب الرواية / الطريق / الوجه
                    </h2>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      عدد سجلات الآيات لكل مجموعة، والأسهم المكتملة أو الجزئية.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      ["combination", "الكل"],
                      ["riwaya", "بالرواية"],
                      ["tariq", "بالطريق"],
                      ["wajh", "بالوجه"],
                    ] as const).map(([id, label]) => (
                      <button
                        key={id}
                        type="button"
                        aria-pressed={axisTab === id}
                        onClick={() => setAxisTab(id)}
                        className={`min-h-9 rounded-lg border px-3 text-xs font-medium ${
                          axisTab === id
                            ? "border-[var(--foreground)] bg-[var(--surface)]"
                            : "border-[var(--border)]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {axisItems.length === 0 ? (
                  <p className="mt-5 text-sm text-[var(--muted)]">
                    لا توجد سجلات قرآنية في هذه الفترة.
                  </p>
                ) : (
                  <div className="mt-5 max-h-96 space-y-3 overflow-y-auto pe-1">
                    {axisItems.map((item) => (
                      <div
                        key={item.key}
                        className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold">
                            {item.label}
                          </p>
                          <div className="mt-1 h-3 overflow-hidden rounded-full bg-[var(--surface)]">
                            <div
                              className="h-full rounded-full bg-teal-600"
                              style={{
                                width: `${(item.traceCount / axisMax) * 100}%`,
                              }}
                            />
                          </div>
                          <p className="mt-1 text-[10px] text-[var(--muted)]">
                            {formatNumber(item.uniqueAyahCount)} آية مميزة ·{" "}
                            {formatNumber(item.validatedUniqueAyahCount)} مكتملة أو جزئية
                          </p>
                        </div>
                        <span className="text-xs font-semibold tabular-nums">
                          {formatNumber(item.traceCount)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-4 rounded-2xl border border-[var(--border)] p-4 sm:p-5">
                <div>
                  <h2 className="text-lg font-bold">الإجراء</h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    سجل إجراءات المصحف: التلوين والتسطير والتظليل والتعليق.
                  </p>
                </div>
                <ActionJournalContent surahs={[]} learnerId={learnerId} />
              </section>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
