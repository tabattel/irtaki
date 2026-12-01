"use client";

import Link from "next/link";
import { BackCloseNav } from "@/components/layout/back-close-nav";
import { useEffect, useRef, useState, type FormEvent } from "react";

type HadefTargetSummary = {
  scope?: string;
  _count?: {
    ayahs?: number;
  };
};

type HadefItem = {
  id: string;
  title: string;
  description?: string | null;
  nachat?: string | null;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  targets?: HadefTargetSummary[] | null;
};


type HadefTargetScope =
  | "quran"
  | "surah"
  | "surah_range"
  | "juz"
  | "hizb"
  | "nisf"
  | "roboa"
  | "page"
  | "page_range"
  | "ayah"
  | "ayah_range";

type HadefAdaa = "silence" | "tarteel2" | "tarteel1";
const CREATE_DURATION_UNIT_OPTIONS = ["day", "week", "month", "year"] as const;
const CREATE_QUANTITY_UNIT_OPTIONS = ["ayah", "page", "surah", "juz", "hizb", "nisf", "roboa"] as const;

const HADEF_UNIT_LABELS: Record<string, string> = {
  ayah: "آية",
  ayahs: "آيات",
  page: "صفحة",
  pages: "صفحات",
  surah: "سورة",
  surahs: "سور",
  juz: "جزء",
  juzs: "أجزاء",
  hizb: "حزب",
  hizbs: "أحزاب",
  nisf: "نصف حزب",
  roboa: "ربع حزب",
  day: "يوم",
  days: "أيام",
  week: "أسبوع",
  weeks: "أسابيع",
  month: "شهر",
  months: "أشهر",
  year: "سنة",
  years: "سنوات",
  hour: "ساعة",
  hours: "ساعات",
  minute: "دقيقة",
  minutes: "دقائق",
};


type HadefCatalogAyah = {
  id: number;
  surahNumber: number;
  pageNumber: number;
  juz: number;
  hizb: number;
};

const TARGET_SCOPE_OPTIONS: Array<{
  value: HadefTargetScope;
  label: string;
}> = [
  { value: "quran", label: "القرآن كاملاً" },
  { value: "surah", label: "سورة واحدة" },
  { value: "surah_range", label: "مجموعة سور" },
  { value: "juz", label: "جزء" },
  { value: "hizb", label: "حزب" },
  { value: "nisf", label: "نصف حزب" },
  { value: "roboa", label: "ربع حزب" },
  { value: "page", label: "صفحة" },
  { value: "page_range", label: "مجموعة صفحات" },
  { value: "ayah", label: "آية واحدة (بالرقم العام)" },
  { value: "ayah_range", label: "مجموعة آيات (بالرقم العام)" },
];

const TARGET_SCOPE_LIMITS: Record<HadefTargetScope, number> = {
  quran: 0,
  surah: 114,
  surah_range: 114,
  juz: 30,
  hizb: 60,
  nisf: 120,
  roboa: 240,
  page: 604,
  page_range: 604,
  ayah: 6236,
  ayah_range: 6236,
};

const TARGET_START_LABELS: Record<HadefTargetScope, string> = {
  quran: "",
  surah: "رقم السورة",
  surah_range: "بداية السور",
  juz: "رقم الجزء",
  hizb: "رقم الحزب",
  nisf: "رقم نصف الحزب",
  roboa: "رقم الربع",
  page: "رقم الصفحة",
  page_range: "بداية الصفحات",
  ayah: "رقم الآية العام",
  ayah_range: "رقم الآية الأولى",
};

const ADAA_LABELS: Record<HadefAdaa, string> = {
  silence: "صمت",
  tarteel2: "ترتيل محكم",
  tarteel1: "ترتيل سريع",
};

function parseHadefCatalogAyah(
  value: unknown,
): HadefCatalogAyah | null {
  if (!isRecord(value)) return null;

  if (
    typeof value.id !== "number" ||
    !Number.isSafeInteger(value.id) ||
    value.id < 1 ||
    typeof value.surahNumber !== "number" ||
    !Number.isInteger(value.surahNumber) ||
    value.surahNumber < 1 ||
    value.surahNumber > 114 ||
    typeof value.pageNumber !== "number" ||
    !Number.isInteger(value.pageNumber) ||
    value.pageNumber < 1 ||
    value.pageNumber > 604 ||
    typeof value.juz !== "number" ||
    !Number.isInteger(value.juz) ||
    value.juz < 1 ||
    value.juz > 30 ||
    typeof value.hizb !== "number" ||
    !Number.isInteger(value.hizb) ||
    value.hizb < 1 ||
    value.hizb > 240
  ) {
    return null;
  }

  return {
    id: value.id,
    surahNumber: value.surahNumber,
    pageNumber: value.pageNumber,
    juz: value.juz,
    hizb: value.hizb,
  };
}

function getHadefTargetAyahIds(
  catalog: HadefCatalogAyah[],
  scope: HadefTargetScope,
  start: number | null,
  end: number | null,
): number[] {
  return catalog
    .filter((ayah) => {
      switch (scope) {
        case "quran":
          return true;
        case "surah":
          return ayah.surahNumber === start;
        case "surah_range":
          return ayah.surahNumber >= start! && ayah.surahNumber <= end!;
        case "juz":
          return ayah.juz === start;
        case "hizb":
          return (
            ayah.hizb >= (start! - 1) * 4 + 1 &&
            ayah.hizb <= start! * 4
          );
        case "nisf":
          return (
            ayah.hizb >= (start! - 1) * 2 + 1 &&
            ayah.hizb <= start! * 2
          );
        case "roboa":
          return ayah.hizb === start;
        case "page":
          return ayah.pageNumber === start;
        case "page_range":
          return ayah.pageNumber >= start! && ayah.pageNumber <= end!;
        case "ayah":
          return ayah.id === start;
        case "ayah_range":
          return ayah.id >= start! && ayah.id <= end!;
      }
    })
    .map((ayah) => ayah.id)
    .sort((a, b) => a - b);
}


function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isHadef(value: unknown): value is HadefItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string"
  );
}

const NACHAT_LABELS: Record<string, string> = {
  qiraa: "القراءة",
  listen: "الاستماع",
  tartil: "الترتيل",
  talkin: "التلقين",
  memorize: "الحفظ",
  tathbit: "التثبيت",
  revise: "المراجعة",
  tadabbur: "التدبر",
  khatma: "الختمة",
  tahajjud: "التهجد",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  active: "نشط",
  paused: "متوقف مؤقتًا",
  completed: "مكتمل",
  cancelled: "ملغى",
  archived: "مؤرشف",
};

const ERROR_LABELS: Record<string, string> = {
  UNAUTHORIZED: "يرجى تسجيل الدخول أولاً.",
  LEARNER_NOT_FOUND: "المستخدم الحالي غير موجود أو لا تملك صلاحية الوصول إليه.",
  LEARNER_ID_REQUIRED: "يرجى اختيار المستخدم الحالي من قائمة الحساب.",
  INTERNAL_SERVER_ERROR: "تعذر تحميل الأهداف بسبب خطأ في الخادم.",
};

function formatDate(value?: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("ar", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function getTargetAyahCount(hadef: HadefItem): number {
  return (hadef.targets ?? []).reduce(
    (total, target) => total + (target._count?.ayahs ?? 0),
    0,
  );
}


type HadefProgressSummaryData = {
  targetAyahCount: number;
  completedUniqueAyahCount: number;
  globalPercent: number;
};

type HadefQuantityUnit =
  | "ayah"
  | "page"
  | "surah"
  | "juz"
  | "hizb"
  | "nisf"
  | "roboa";

type HadefDailyProgressConfig = {
  targetQuantity: number;
  unit: HadefQuantityUnit;
  allowRepeatedContent: boolean;
};

type HadefPartialProgressData = {
  completedQuantity: number;
  targetQuantity: number;
  percent: number;
  unit: HadefQuantityUnit;
};

const HADEF_QUANTITY_UNITS: HadefQuantityUnit[] = [
  "ayah",
  "page",
  "surah",
  "juz",
  "hizb",
  "nisf",
  "roboa",
];

function parseHadefProgressSummary(
  value: unknown,
): HadefProgressSummaryData | null {
  if (!isRecord(value)) return null;

  const targetAyahCount = value.targetAyahCount;
  const completedUniqueAyahCount = value.completedUniqueAyahCount;
  const globalPercent = value.globalPercent;

  if (
    typeof targetAyahCount !== "number" ||
    !Number.isSafeInteger(targetAyahCount) ||
    targetAyahCount <= 0 ||
    typeof completedUniqueAyahCount !== "number" ||
    !Number.isSafeInteger(completedUniqueAyahCount) ||
    completedUniqueAyahCount < 0 ||
    typeof globalPercent !== "number" ||
    !Number.isFinite(globalPercent) ||
    globalPercent < 0 ||
    globalPercent > 100
  ) {
    return null;
  }

  return {
    targetAyahCount,
    completedUniqueAyahCount,
    globalPercent,
  };
}

function parseHadefDailyProgressConfig(
  value: unknown,
): HadefDailyProgressConfig | null {
  if (!isRecord(value) || !isRecord(value.schedule)) {
    return null;
  }

  const schedule = value.schedule;
  const rawQuantity = schedule.dailyTargetQuantity;
  const unit = schedule.dailyTargetUnit;
  const allowRepeatedContent = value.allowRepeatedContent;

  if (
    rawQuantity === null ||
    rawQuantity === undefined ||
    typeof rawQuantity !== "number" && typeof rawQuantity !== "string" ||
    typeof unit !== "string" ||
    !HADEF_QUANTITY_UNITS.includes(unit as HadefQuantityUnit) ||
    typeof allowRepeatedContent !== "boolean"
  ) {
    return null;
  }

  const targetQuantity = Number(rawQuantity);

  if (!Number.isFinite(targetQuantity) || targetQuantity <= 0) {
    return null;
  }

  return {
    targetQuantity,
    unit: unit as HadefQuantityUnit,
    allowRepeatedContent,
  };
}

/**
 * Détermine l'unité de contenu réalisée à partir des preuves enregistrées.
 *
 * Ayah.hizb correspond à la numérotation des 240 rubu'.
 * Un hizb = 4 rubu', un nisf = 2 rubu'.
 */
function getHadefEvidenceUnitValue(
  entry: unknown,
  unit: HadefQuantityUnit,
): number | null {
  if (!isRecord(entry) || !isRecord(entry.ayah)) {
    return null;
  }

  const ayah = entry.ayah;

  switch (unit) {
    case "ayah": {
      const value = entry.ayahId;

      return typeof value === "number" &&
        Number.isSafeInteger(value) &&
        value > 0
        ? value
        : null;
    }

    case "page":
      return typeof ayah.pageNumber === "number"
        ? ayah.pageNumber
        : null;

    case "surah":
      return typeof ayah.surahNumber === "number"
        ? ayah.surahNumber
        : null;

    case "juz":
      return typeof ayah.juz === "number"
        ? ayah.juz
        : null;

    case "hizb": {
      const rubo = ayah.hizb;

      return typeof rubo === "number" &&
        Number.isInteger(rubo) &&
        rubo >= 1 &&
        rubo <= 240
        ? Math.floor((rubo - 1) / 4) + 1
        : null;
    }

    case "nisf": {
      const rubo = ayah.hizb;

      return typeof rubo === "number" &&
        Number.isInteger(rubo) &&
        rubo >= 1 &&
        rubo <= 240
        ? Math.floor((rubo - 1) / 2) + 1
        : null;
    }

    case "roboa": {
      const rubo = ayah.hizb;

      return typeof rubo === "number" &&
        Number.isInteger(rubo) &&
        rubo >= 1 &&
        rubo <= 240
        ? rubo
        : null;
    }
  }
}

function calculateHadefPartialProgress(
  evidence: unknown[],
  config: HadefDailyProgressConfig,
): number {
  const completedUnits = new Set<string>();

  for (const entry of evidence) {
    if (!isRecord(entry) || !isRecord(entry.trace)) {
      continue;
    }

    const activityId = entry.trace.activityId;

    if (typeof activityId !== "string" || !activityId) {
      continue;
    }

    const unitValue = getHadefEvidenceUnitValue(
      entry,
      config.unit,
    );

    if (unitValue === null) {
      continue;
    }

    const contentKey = String(unitValue);

    const key = config.allowRepeatedContent
      ? `${activityId}:${contentKey}`
      : contentKey;

    completedUnits.add(key);
  }

  return completedUnits.size;
}

function HadefProgressSummary({
  hadefId,
  learnerId,
  refreshKey,
}: {
  hadefId: string;
  learnerId: string;
  refreshKey: number;
}) {
  const [summary, setSummary] =
    useState<HadefProgressSummaryData | null>(null);

  const [partial, setPartial] =
    useState<HadefPartialProgressData | null>(null);

  const [globalUnavailable, setGlobalUnavailable] = useState(false);
  const [partialMessage, setPartialMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    async function loadProgress(): Promise<void> {
      setLoading(true);
      setSummary(null);
      setPartial(null);
      setGlobalUnavailable(false);
      setPartialMessage(null);

      const query = new URLSearchParams({ learnerId });

      // 1. Synchroniser les traces puis récupérer la progression globale.
      try {
        const response = await fetch(
          `/api/hadefs/${encodeURIComponent(hadefId)}/progress/synchronize?${query.toString()}`,
          {
            method: "POST",
            cache: "no-store",
            credentials: "include",
          },
        );

        const payload: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          throw new Error("GLOBAL_PROGRESS_UNAVAILABLE");
        }

        const result = isRecord(payload)
          ? parseHadefProgressSummary(payload.result)
          : null;

        if (!result) {
          throw new Error("INVALID_GLOBAL_PROGRESS");
        }

        if (!cancelled) {
          setSummary(result);
        }
      } catch {
        if (!cancelled) {
          setGlobalUnavailable(true);
        }
      }

      // 2. Charger la configuration du programme quotidien.
      try {
        const detailResponse = await fetch(
          `/api/hadefs/${encodeURIComponent(hadefId)}?${query.toString()}`,
          {
            method: "GET",
            cache: "no-store",
            credentials: "include",
          },
        );

        const detailPayload: unknown = await detailResponse.json().catch(() => null);

        if (
          !detailResponse.ok ||
          !isRecord(detailPayload) ||
          !isRecord(detailPayload.hadef)
        ) {
          throw new Error("HADEF_DETAILS_UNAVAILABLE");
        }

        const config = parseHadefDailyProgressConfig(
          detailPayload.hadef,
        );

        if (!config) {
          if (!cancelled) {
            setPartialMessage(
              "لم يتم تحديد كمية يومية لهذا الهدف.",
            );
          }
          return;
        }

        // 3. Délimiter la journée selon le fuseau horaire local du navigateur.
        const now = new Date();

        const from = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
        );

        const to = new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate() + 1,
        );

        const evidenceQuery = new URLSearchParams({
          learnerId,
          from: from.toISOString(),
          to: to.toISOString(),
        });

        // 4. Charger les preuves réellement enregistrées aujourd'hui.
        const evidenceResponse = await fetch(
          `/api/hadefs/${encodeURIComponent(hadefId)}/evidence?${evidenceQuery.toString()}`,
          {
            method: "GET",
            cache: "no-store",
            credentials: "include",
          },
        );

        const evidencePayload: unknown =
          await evidenceResponse.json().catch(() => null);

        if (
          !evidenceResponse.ok ||
          !isRecord(evidencePayload) ||
          !Array.isArray(evidencePayload.evidence)
        ) {
          throw new Error("DAILY_EVIDENCE_UNAVAILABLE");
        }

        const completedQuantity = calculateHadefPartialProgress(
          evidencePayload.evidence,
          config,
        );

        const percent =
          (completedQuantity / config.targetQuantity) * 100;

        if (!cancelled) {
          setPartial({
            completedQuantity,
            targetQuantity: config.targetQuantity,
            percent,
            unit: config.unit,
          });
        }
      } catch {
        if (!cancelled) {
          setPartialMessage(
            "تعذر تحميل التقدم الجزئي حالياً.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProgress();

    return () => {
      cancelled = true;
    };
  }, [hadefId, learnerId, refreshKey]);

  const globalPercent = summary
    ? Math.min(100, Math.max(0, summary.globalPercent))
    : 0;

  const partialPercent = partial
    ? Math.max(0, partial.percent)
    : 0;

  const partialBarWidth = Math.min(100, partialPercent);

  return (
    <div className="space-y-3">

      {/* التقدم الإجمالي */}
      <section className="space-y-2 rounded-lg border border-[var(--border)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">
            التقدم الإجمالي
          </span>

          {summary ? (
            <span
              className="text-sm font-bold tabular-nums text-[var(--jannah-green)]"
              dir="ltr"
            >
              {globalPercent.toFixed(2)}%
            </span>
          ) : null}
        </div>

        {summary ? (
          <>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface)]"
              role="progressbar"
              aria-label="التقدم الإجمالي"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={globalPercent}
            >
              <div
                className="h-full rounded-full bg-[var(--jannah-green)] transition-[width] duration-500"
                style={{ width: `${globalPercent}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
              <span>
                الآيات المكتملة:{" "}
                {summary.completedUniqueAyahCount} / {summary.targetAyahCount}
              </span>

              {summary.completedUniqueAyahCount >= summary.targetAyahCount ? (
                <span className="font-semibold text-[var(--jannah-green)]">
                  اكتمل الهدف
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-xs text-[var(--muted)]" role="status">
            {globalUnavailable
              ? "تعذر تحميل التقدم الإجمالي حالياً."
              : "جارٍ حساب التقدم الإجمالي..."}
          </p>
        )}
      </section>

      {/* التقدم الجزئي اليومي */}
      <section className="space-y-2 rounded-lg border border-[var(--border)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-semibold">
            التقدم الجزئي (اليومي)
          </span>

          {partial ? (
            <span
              className="text-sm font-bold tabular-nums text-[var(--jannah-green)]"
              dir="ltr"
            >
              {partialPercent.toFixed(2)}%
            </span>
          ) : null}
        </div>

        {partial ? (
          <>
            <div
              className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface)]"
              role="progressbar"
              aria-label="التقدم الجزئي اليومي"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={partialBarWidth}
              aria-valuetext={`${partialPercent.toFixed(2)}%`}
            >
              <div
                className="h-full rounded-full bg-[var(--jannah-green)] transition-[width] duration-500"
                style={{ width: `${partialBarWidth}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--muted)]">
              <span>
                الإنجاز اليومي:{" "}
                {partial.completedQuantity.toLocaleString("ar")} /{" "}
                {partial.targetQuantity.toLocaleString("ar", {
                  maximumFractionDigits: 2,
                })}{" "}
                {HADEF_UNIT_LABELS[partial.unit] ?? partial.unit}
              </span>

              {partialPercent >= 100 ? (
                <span className="font-semibold text-[var(--jannah-green)]">
                  تم تحقيق الهدف اليومي
                </span>
              ) : null}
            </div>
          </>
        ) : (
          <p className="text-xs text-[var(--muted)]" role="status">
            {partialMessage ??
              (loading
                ? "جارٍ حساب التقدم الجزئي..."
                : "لا توجد بيانات تقدم يومي متاحة.")}
          </p>
        )}
      </section>

    </div>
  );
}

export default function HadefsPage() {
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [hadefs, setHadefs] = useState<HadefItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [showHadefDetails, setShowHadefDetails] = useState(false);
  const [selectedHadef, setSelectedHadef] =
    useState<Record<string, unknown> | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [deletingHadefId, setDeletingHadefId] = useState<string | null>(null);


  const [showCreateForm, setShowCreateForm] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const [createTitle, setCreateTitle] = useState("");
  const [createDescription, setCreateDescription] = useState("");
  const [createNachat, setCreateNachat] =
    useState<keyof typeof NACHAT_LABELS>("memorize");
  const [createAdaa, setCreateAdaa] = useState<HadefAdaa | "">("");
const [createDurationValue, setCreateDurationValue] = useState("");
const [createDurationUnit, setCreateDurationUnit] = useState("");
const [createDailyTargetQuantity, setCreateDailyTargetQuantity] = useState("");
const [createDailyTargetUnit, setCreateDailyTargetUnit] = useState("");

  const [createAllowRepeatedContent, setCreateAllowRepeatedContent] =
    useState(false);
  const [createStartDate, setCreateStartDate] = useState("");
  const [createEndDate, setCreateEndDate] = useState("");

  const [createTargetScope, setCreateTargetScope] =
    useState<HadefTargetScope>("surah");
  const [createTargetStart, setCreateTargetStart] = useState("");
  const [createTargetEnd, setCreateTargetEnd] = useState("");

  const activeLearnerIdRef = useRef<string | null>(null);

  useEffect(() => {
    const ACTIVE_LEARNER_KEY = "irtaki.activeLearnerId";
    const ACTIVE_LEARNER_EVENT = "irtaki:active-learner-changed";

    function readActiveLearner(): string | null {
      try {
        return (
          window.localStorage.getItem(ACTIVE_LEARNER_KEY)?.trim() || null
        );
      } catch {
        return null;
      }
    }

    function syncInitialLearner() {
      const nextId = readActiveLearner();

      activeLearnerIdRef.current = nextId;
      setLearnerId(nextId);
    }

    function refreshWhenLearnerChanges(nextId: string | null) {
      const previousId = activeLearnerIdRef.current;

      if (nextId === previousId) return;

      activeLearnerIdRef.current = nextId;

      // Premier chargement : mettre à jour l'état sans provoquer
      // un rechargement supplémentaire.
      if (previousId === null) {
        setLearnerId(nextId);
        return;
      }

      // Un autre Learner est réellement sélectionné.
      window.location.reload();
    }

    function handleActiveLearnerChanged(event: Event) {
      const detail = (event as CustomEvent<unknown>).detail;

      const nextId =
        typeof detail === "string" && detail.trim().length > 0
          ? detail.trim()
          : readActiveLearner();

      refreshWhenLearnerChanges(nextId);
    }

    function handleStorage(event: StorageEvent) {
      if (
        event.key !== ACTIVE_LEARNER_KEY &&
        event.key !== null
      ) {
        return;
      }

      refreshWhenLearnerChanges(readActiveLearner());
    }

    syncInitialLearner();

    window.addEventListener("storage", handleStorage);
    window.addEventListener(
      ACTIVE_LEARNER_EVENT,
      handleActiveLearnerChanged,
    );

    // Compatibilité avec l'ancien nom d'événement.
    window.addEventListener(
      "irtaki:learner-changed",
      handleActiveLearnerChanged,
    );

    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener(
        ACTIVE_LEARNER_EVENT,
        handleActiveLearnerChanged,
      );
      window.removeEventListener(
        "irtaki:learner-changed",
        handleActiveLearnerChanged,
      );
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadHadefs() {
      setHadefs([]);
      setError(null);

      if (!learnerId) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const query = new URLSearchParams({ learnerId });

        const response = await fetch(`/api/hadefs?${query.toString()}`, {
          method: "GET",
          cache: "no-store",
          credentials: "include",
        });

        const payload: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          const code =
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "INTERNAL_SERVER_ERROR";

          throw new Error(
            ERROR_LABELS[code] ?? "تعذر تحميل الأهداف.",
          );
        }

        const items =
          isRecord(payload) && Array.isArray(payload.hadefs)
            ? payload.hadefs.filter(isHadef)
            : [];

        if (!cancelled) {
          setHadefs(items);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "تعذر الاتصال بالخادم.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadHadefs();

    return () => {
      cancelled = true;
    };
  }, [learnerId, reloadVersion]);


  async function handleViewHadef(hadef: HadefItem): Promise<void> {
    if (!learnerId) return;

    setShowHadefDetails(true);
    setSelectedHadef(null);
    setDetailError(null);
    setDetailLoading(true);

    try {
      const query = new URLSearchParams({ learnerId });

      const response = await fetch(
        `/api/hadefs/${encodeURIComponent(hadef.id)}?${query.toString()}`,
        {
          method: "GET",
          cache: "no-store",
          credentials: "include",
        },
      );

      const payload: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const code =
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "INTERNAL_SERVER_ERROR";

        const messages: Record<string, string> = {
          UNAUTHORIZED: "يرجى تسجيل الدخول أولاً.",
          LEARNER_NOT_FOUND:
            "المستخدم الحالي غير موجود أو لا تملك صلاحية الوصول إليه.",
          HADEF_NOT_FOUND: "هذا الهدف غير موجود أو لم يعد متاحاً.",
          INTERNAL_SERVER_ERROR: "تعذر تحميل تفاصيل الهدف.",
        };

        throw new Error(messages[code] ?? "تعذر تحميل تفاصيل الهدف.");
      }

      if (!isRecord(payload) || !isRecord(payload.hadef)) {
        throw new Error("استجابة تفاصيل الهدف غير صالحة.");
      }

      setSelectedHadef(payload.hadef);
    } catch (cause) {
      setDetailError(
        cause instanceof Error
          ? cause.message
          : "تعذر تحميل تفاصيل الهدف.",
      );
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleDeleteSelectedHadef(): Promise<void> {
    if (
      !learnerId ||
      !selectedHadef ||
      typeof selectedHadef.id !== "string"
    ) {
      return;
    }

    const hadefId = selectedHadef.id;

    const confirmed = window.confirm(
      "هل أنت متأكد من حذف هذا الهدف؟ سيتم حذف بياناته المرتبطة ولا يمكن التراجع عن هذا الإجراء.",
    );

    if (!confirmed) return;

    setDeletingHadefId(hadefId);
    setDetailError(null);

    try {
      const query = new URLSearchParams({ learnerId });

      const response = await fetch(
        `/api/hadefs/${encodeURIComponent(hadefId)}?${query.toString()}`,
        {
          method: "DELETE",
          credentials: "include",
        },
      );

      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);

        const code =
          isRecord(payload) && typeof payload.error === "string"
            ? payload.error
            : "INTERNAL_SERVER_ERROR";

        const messages: Record<string, string> = {
          UNAUTHORIZED: "يرجى تسجيل الدخول أولاً.",
          LEARNER_NOT_FOUND:
            "المستخدم الحالي غير موجود أو لا تملك صلاحية الوصول إليه.",
          HADEF_NOT_FOUND: "هذا الهدف غير موجود أو سبق حذفه.",
          INTERNAL_SERVER_ERROR: "تعذر حذف الهدف.",
        };

        throw new Error(messages[code] ?? "تعذر حذف الهدف.");
      }

      setShowHadefDetails(false);
      setSelectedHadef(null);
      setReloadVersion((version) => version + 1);
    } catch (cause) {
      setDetailError(
        cause instanceof Error ? cause.message : "تعذر حذف الهدف.",
      );
    } finally {
      setDeletingHadefId(null);
    }
  }

  async function handleCreateHadef(
    event: FormEvent<HTMLFormElement>,
  ): Promise<void> {
    event.preventDefault();
    setCreateError(null);

    if (!learnerId) {
      setCreateError("يرجى اختيار المستخدم الحالي أولاً.");
      return;
    }

    const title = createTitle.trim();

    if (!title || title.length > 180) {
      setCreateError("يرجى إدخال عنوان من 1 إلى 180 حرفاً.");
      return;
    }

    if (!createStartDate) {
      setCreateError("يرجى تحديد تاريخ بداية الهدف.");
      return;
    }

    if (createEndDate && createEndDate < createStartDate) {
      setCreateError("تاريخ النهاية يجب ألا يسبق تاريخ البداية.");
      return;
    }

    const usesStart = createTargetScope !== "quran";
    const usesEnd = createTargetScope.endsWith("_range");
    const maximum = TARGET_SCOPE_LIMITS[createTargetScope];

    let targetStart: number | null = null;
    let targetEnd: number | null = null;

    if (usesStart) {
      if (!/^\d+$/.test(createTargetStart.trim())) {
        setCreateError("يرجى إدخال بداية صحيحة للنطاق المحدد.");
        return;
      }

      targetStart = Number(createTargetStart);

      if (
        !Number.isSafeInteger(targetStart) ||
        targetStart < 1 ||
        targetStart > maximum
      ) {
        setCreateError(`القيمة يجب أن تكون بين 1 و ${maximum}.`);
        return;
      }
    }

    if (usesEnd) {
      if (!/^\d+$/.test(createTargetEnd.trim())) {
        setCreateError("يرجى إدخال نهاية صحيحة للنطاق المحدد.");
        return;
      }

      targetEnd = Number(createTargetEnd);

      if (
        !Number.isSafeInteger(targetEnd) ||
        targetEnd < 1 ||
        targetEnd > maximum
      ) {
        setCreateError(`القيمة يجب أن تكون بين 1 و ${maximum}.`);
        return;
      }

      if (targetStart !== null && targetEnd < targetStart) {
        setCreateError("بداية النطاق يجب ألا تتجاوز نهايته.");
        return;
      }
    }

    setCreating(true);

    try {
      const catalogResponse = await fetch("/api/ayahs/catalog", {
        method: "GET",
        cache: "no-store",
        credentials: "include",
      });

      const catalogPayload: unknown = await catalogResponse
        .json()
        .catch(() => null);

      if (!catalogResponse.ok) {
        throw new Error("تعذر تحميل فهرس الآيات من الخادم.");
      }

      if (
        !isRecord(catalogPayload) ||
        !Array.isArray(catalogPayload.data)
      ) {
        throw new Error("صيغة فهرس الآيات غير متوقعة.");
      }

      const parsedCatalog = catalogPayload.data.map(
        parseHadefCatalogAyah,
      );

      if (parsedCatalog.some((ayah) => ayah === null)) {
        throw new Error(
          "فهرس الآيات لا يحتوي على جميع البيانات اللازمة لتحديد الهدف.",
        );
      }

      const catalog = parsedCatalog
        .filter(
          (ayah): ayah is HadefCatalogAyah => ayah !== null,
        )
        .sort((a, b) => a.id - b.id);

      const uniqueAyahIds = new Set(catalog.map((ayah) => ayah.id));

      if (catalog.length !== 6236 || uniqueAyahIds.size !== 6236) {
        throw new Error(
          "فهرس القرآن غير مكتمل أو يحتوي على آيات مكررة؛ لم يتم إنشاء الهدف.",
        );
      }

      const ayahIds = getHadefTargetAyahIds(
        catalog,
        createTargetScope,
        targetStart,
        targetEnd,
      );

      if (ayahIds.length === 0 || ayahIds.length > 6236) {
        throw new Error("النطاق المحدد لا يحتوي على آيات صالحة.");
      }

      const target: Record<string, unknown> = {
        scope: createTargetScope,
        ayahIds,
      };

      if (targetStart !== null) {
        target.startValue = String(targetStart);
      }

      if (targetEnd !== null) {
        target.endValue = String(targetEnd);
      }

      const body: Record<string, unknown> = {
        learnerId,
        title,
        nachat: createNachat,
        allowRepeatedContent: createAllowRepeatedContent,
        startDate: `${createStartDate}T00:00:00.000Z`,
        target,
        ...(createDurationValue.trim()
          ? { durationValue: Number(createDurationValue) }
          : {}),
        ...(createDurationUnit
          ? { durationUnit: createDurationUnit }
          : {}),
        ...(createDailyTargetQuantity.trim() && createDailyTargetUnit
          ? {
              schedule: {
                dailyTargetQuantity: Number(createDailyTargetQuantity),
                dailyTargetUnit: createDailyTargetUnit,
              },
            }
          : {}),

      };

      if (createDescription.trim()) {
        body.description = createDescription.trim();
      }

      if (createAdaa) {
        body.adaa = createAdaa;
      }

      if (createEndDate) {
        body.endDate = `${createEndDate}T00:00:00.000Z`;
      }

      const response = await fetch("/api/hadefs", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify(body),
      });

      const responsePayload: unknown = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        const code =
          isRecord(responsePayload) &&
          typeof responsePayload.error === "string"
            ? responsePayload.error
            : "INTERNAL_SERVER_ERROR";

        const messages: Record<string, string> = {
          UNAUTHORIZED: "يرجى تسجيل الدخول أولاً.",
          LEARNER_NOT_FOUND:
            "المستخدم الحالي غير موجود أو لا تملك صلاحية الوصول إليه.",
          INVALID_REQUEST: "بيانات الهدف غير مكتملة أو غير صحيحة.",
          INTERNAL_SERVER_ERROR: "تعذر إنشاء الهدف بسبب خطأ في الخادم.",
        };

        throw new Error(
          messages[code] ?? `تعذر إنشاء الهدف: ${code}`,
        );
      }

      if (
        !isRecord(responsePayload) ||
        !isRecord(responsePayload.hadef) ||
        typeof responsePayload.hadef.id !== "string"
      ) {
        throw new Error("استجابة إنشاء الهدف غير مكتملة.");
      }

      setCreateTitle("");
      setCreateDescription("");
      setCreateNachat("memorize");
      setCreateAdaa("");
      setCreateAllowRepeatedContent(false);
      setCreateStartDate("");
      setCreateEndDate("");
      setCreateTargetScope("surah");
      setCreateTargetStart("");
      setCreateTargetEnd("");
      setShowCreateForm(false);
      setReloadVersion((version) => version + 1);
    } catch (cause) {
      setCreateError(
        cause instanceof Error
          ? cause.message
          : "تعذر إنشاء الهدف.",
      );
    } finally {
      setCreating(false);
    }
  }

  const targetUsesStart = createTargetScope !== "quran";
  const targetUsesEnd = createTargetScope.endsWith("_range");
  const targetLimit = TARGET_SCOPE_LIMITS[createTargetScope];
  const targetValueLabel = TARGET_START_LABELS[createTargetScope];

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4" dir="rtl">
      <BackCloseNav />
      <header className="space-y-2">
        <p className="text-sm font-semibold text-[var(--jannah-gold)]">
          IRTAKI
        </p>

        <h1 className="text-2xl font-bold text-[var(--jannah-green)] sm:text-3xl">
          أهداف Ahdaf
        </h1>

        <p className="text-sm leading-7 text-[var(--muted)]">
          متابعة الأهداف والبرامج المرتبطة بالمستخدم الحالي.
        </p>
      </header>

      {learnerId ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-bold text-[var(--jannah-green)]">
              إدارة الأهداف
            </h2>

            <button
              type="button"
              onClick={() => {
                setCreateError(null);
                setShowCreateForm((visible) => !visible);
              }}
              aria-expanded={showCreateForm}
              className="min-h-11 rounded-lg bg-[var(--jannah-green)] px-5 py-2 font-semibold text-white transition hover:opacity-90"
            >
              {showCreateForm ? "إغلاق نموذج الإنشاء" : "إنشاء هدف جديد"}
            </button>
          </div>

          {showCreateForm ? (
            <form
              onSubmit={handleCreateHadef}
              className="space-y-5 rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 shadow-sm sm:p-6"
            >
              <h3 className="text-lg font-bold text-[var(--jannah-green)]">
                هدف جديد
              </h3>

              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-2">
                  <span className="block text-sm font-semibold">
                    عنوان الهدف
                  </span>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={createTitle}
                    onChange={(event) =>
                      setCreateTitle(event.currentTarget.value)
                    }
                    className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                    placeholder="مثال: حفظ سورة البقرة"
                  />
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-semibold">
                    النشاط
                  </span>
                  <select
                    required
                    value={createNachat}
                    onChange={(event) =>
                      setCreateNachat(
                        event.currentTarget.value as keyof typeof NACHAT_LABELS,
                      )
                    }
                    className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                  >
                    {Object.entries(NACHAT_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-semibold">
                    الأداء (اختياري)
                  </span>
                  <select
                    value={createAdaa}
                    onChange={(event) =>
                      setCreateAdaa(event.currentTarget.value as HadefAdaa | "")
                    }
                    className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                  >
                    <option value="">بدون تحديد</option>
                    {Object.entries(ADAA_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-semibold">
                    تاريخ البداية
                  </span>
                  <input
                    type="date"
                    required
                    value={createStartDate}
                    onChange={(event) =>
                      setCreateStartDate(event.currentTarget.value)
                    }
                    className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                  />
                </label>

                <label className="space-y-2">
                  <span className="block text-sm font-semibold">
                    تاريخ النهاية (اختياري)
                  </span>
                  <input
                    type="date"
                    min={createStartDate || undefined}
                    value={createEndDate}
                    onChange={(event) =>
                      setCreateEndDate(event.currentTarget.value)
                    }
                    className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                  />
                </label>


                <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                  <div className="space-y-3 rounded-lg border border-[var(--border)] p-4">
                    <h4 className="font-bold text-[var(--jannah-green)]">
                      مدة الهدف
                    </h4>

                    <label className="block space-y-2">
                      <span className="text-sm font-semibold">
                        المدة
                      </span>
                      <input
                        type="number"
                        min={1}
                        step={1}
                        required={Boolean(createDurationUnit)}
                        value={createDurationValue}
                        onChange={(event) =>
                          setCreateDurationValue(event.currentTarget.value)
                        }
                        className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                        placeholder="مثال: 30"
                      />
                    </label>

                    <label className="block space-y-2">
                      <span className="text-sm font-semibold">
                        وحدة المدة
                      </span>
                      <select
                        value={createDurationUnit}
                        required={Boolean(createDurationValue.trim())}
                        onChange={(event) =>
                          setCreateDurationUnit(event.currentTarget.value)
                        }
                        className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                      >
                        <option value="">اختر الوحدة</option>
                        {CREATE_DURATION_UNIT_OPTIONS.map((unit) => (
                          <option key={unit} value={unit}>
                            {HADEF_UNIT_LABELS[unit] ?? unit}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div className="space-y-3 rounded-lg border border-[var(--border)] p-4">
                    <h4 className="font-bold text-[var(--jannah-green)]">
                      الكمية اليومية المستهدفة
                    </h4>

                    <label className="block space-y-2">
                      <span className="text-sm font-semibold">
                        الكمية في اليوم
                      </span>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        required={Boolean(createDailyTargetUnit)}
                        value={createDailyTargetQuantity}
                        onChange={(event) =>
                          setCreateDailyTargetQuantity(event.currentTarget.value)
                        }
                        className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                        placeholder="مثال: 2"
                      />
                    </label>

                    <label className="block space-y-2">
                      <span className="text-sm font-semibold">
                        وحدة الكمية اليومية
                      </span>
                      <select
                        value={createDailyTargetUnit}
                        required={Boolean(createDailyTargetQuantity.trim())}
                        onChange={(event) =>
                          setCreateDailyTargetUnit(event.currentTarget.value)
                        }
                        className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                      >
                        <option value="">اختر الوحدة</option>
                        {CREATE_QUANTITY_UNIT_OPTIONS.map((unit) => (
                          <option key={unit} value={unit}>
                            {HADEF_UNIT_LABELS[unit] ?? unit}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
                <label className="space-y-2 sm:col-span-2">
                  <span className="block text-sm font-semibold">
                    وصف الهدف (اختياري)
                  </span>
                  <textarea
                    rows={3}
                    maxLength={2000}
                    value={createDescription}
                    onChange={(event) =>
                      setCreateDescription(event.currentTarget.value)
                    }
                    className="w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                    placeholder="أضف تفاصيل الهدف..."
                  />
                </label>
              </div>

              <div className="space-y-3 rounded-lg border border-[var(--border)] p-4">
                <h4 className="font-bold text-[var(--jannah-green)]">
                  نطاق الهدف القرآني
                </h4>

                <label className="block space-y-2">
                  <span className="text-sm font-semibold">
                    نوع النطاق
                  </span>
                  <select
                    value={createTargetScope}
                    onChange={(event) => {
                      const next = event.currentTarget.value as HadefTargetScope;
                      setCreateTargetScope(next);
                      setCreateTargetStart("");
                      setCreateTargetEnd("");
                      setCreateError(null);
                    }}
                    className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--background)] px-3 py-2"
                  >
                    {TARGET_SCOPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                {targetUsesStart ? (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="space-y-2">
                      <span className="block text-sm font-semibold">
                        {targetValueLabel}
                      </span>
                      <input
                        type="number"
                        required
                        min={1}
                        max={targetLimit}
                        step={1}
                        value={createTargetStart}
                        onChange={(event) =>
                          setCreateTargetStart(event.currentTarget.value)
                        }
                        className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                      />
                      <span className="block text-xs text-[var(--muted)]">
                        القيمة من 1 إلى {targetLimit}
                      </span>
                    </label>

                    {targetUsesEnd ? (
                      <label className="space-y-2">
                        <span className="block text-sm font-semibold">
                          النهاية
                        </span>
                        <input
                          type="number"
                          required
                          min={1}
                          max={targetLimit}
                          step={1}
                          value={createTargetEnd}
                          onChange={(event) =>
                            setCreateTargetEnd(event.currentTarget.value)
                          }
                          className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-transparent px-3 py-2"
                        />
                      </label>
                    ) : null}
                  </div>
                ) : (
                  <p className="text-sm leading-7 text-[var(--muted)]">
                    سيشمل الهدف جميع آيات القرآن الكريم.
                  </p>
                )}

                <p className="text-xs leading-6 text-[var(--muted)]">
                  يتم تحديد الآيات الفعلية من فهرس القرآن والتحقق منها مرة أخرى
                  في الخادم قبل حفظ الهدف.
                </p>
              </div>

              <label className="flex items-start gap-3 rounded-lg border border-[var(--border)] p-3">
                <input
                  type="checkbox"
                  checked={createAllowRepeatedContent}
                  onChange={(event) =>
                    setCreateAllowRepeatedContent(event.currentTarget.checked)
                  }
                  className="mt-1 h-4 w-4"
                />
                <span className="text-sm leading-6">
                  السماح بتكرار المحتوى داخل الأهداف والبرامج
                </span>
              </label>

              {createError ? (
                <p
                  role="alert"
                  className="rounded-lg border border-red-300 p-3 text-sm leading-6 text-red-700"
                >
                  {createError}
                </p>
              ) : null}

              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={creating}
                  className="min-h-11 rounded-lg bg-[var(--jannah-green)] px-5 py-2 font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {creating ? "جارٍ إنشاء الهدف..." : "حفظ الهدف"}
                </button>

                <button
                  type="button"
                  disabled={creating}
                  onClick={() => {
                    setShowCreateForm(false);
                    setCreateError(null);
                  }}
                  className="min-h-11 rounded-lg border border-[var(--border)] px-5 py-2 text-sm font-semibold transition hover:bg-[var(--surface)] disabled:opacity-60"
                >
                  إلغاء
                </button>
              </div>
            </form>
          ) : null}
        </section>
      ) : null}

      {!learnerId ? (
        <section className="space-y-3 rounded-xl border border-[var(--border)] p-5">
          <h2 className="font-bold text-[var(--jannah-green)]">
            لم يتم تحديد المستخدم الحالي
          </h2>

          <p className="text-sm leading-7 text-[var(--muted)]">
            اختر الحساب الرئيسي أو أحد الحسابات المرتبطة قبل عرض الأهداف.
          </p>

          <Link
            href="/coran/compte"
            className="inline-flex min-h-11 items-center rounded-lg border border-[var(--jannah-gold)] px-4 py-2 font-semibold text-[var(--jannah-green)] transition hover:bg-[var(--jannah-cream)]"
          >
            فتح الحساب واختيار المستخدم
          </Link>
        </section>
      ) : loading ? (
        <div
          className="rounded-xl border border-[var(--border)] p-6 text-center text-sm text-[var(--muted)]"
          role="status"
        >
          جارٍ تحميل الأهداف...
        </div>
      ) : error ? (
        <section className="space-y-3 rounded-xl border border-red-300 p-5">
          <p className="text-sm leading-7 text-red-700">{error}</p>

          <button
            type="button"
            onClick={() => setReloadVersion((version) => version + 1)}
            className="min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--surface)]"
          >
            إعادة المحاولة
          </button>
        </section>
      ) : hadefs.length === 0 ? (
        <section className="space-y-2 rounded-xl border border-[var(--border)] p-6 text-center">
          <h2 className="font-bold text-[var(--jannah-green)]">
            لا توجد أهداف بعد
          </h2>

          <p className="text-sm leading-7 text-[var(--muted)]">
            لا توجد أهداف مسجلة لهذا المستخدم الحالي.
          </p>
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-[var(--jannah-green)]">
              قائمة الأهداف
            </h2>

            <span className="text-sm text-[var(--muted)]">
              {hadefs.length} هدف
            </span>
          </div>

          <div className="grid gap-3">
            {hadefs.map((hadef) => {
              const startDate = formatDate(hadef.startDate);
              const endDate = formatDate(hadef.endDate);
              const ayahCount = getTargetAyahCount(hadef);

              return (
                <article
                  key={hadef.id}
                  className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3>
                      <button
                        type="button"
                        onClick={() => void handleViewHadef(hadef)}
                        aria-label={`عرض تفاصيل الهدف ${hadef.title}`}
                        className="text-start font-bold text-[var(--jannah-green)] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4"
                      >
                        {hadef.title}
                      </button>
                    </h3>

                    {hadef.status ? (
                      <span className="rounded-full border border-[var(--border)] px-3 py-1 text-xs">
                        {STATUS_LABELS[hadef.status] ?? hadef.status}
                      </span>
                    ) : null}
                  </div>

                  {hadef.description ? (
                    <p className="whitespace-pre-wrap text-sm leading-7 text-[var(--muted)]">
                      {hadef.description}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--muted)]">
                    {hadef.nachat ? (
                      <span>
                        النشاط: {NACHAT_LABELS[hadef.nachat] ?? hadef.nachat}
                      </span>
                    ) : null}

                    {ayahCount > 0 ? (
                      <span>عدد الآيات المستهدفة: {ayahCount}</span>
                    ) : null}

                    {startDate ? <span>البداية: {startDate}</span> : null}
                    {endDate ? <span>النهاية: {endDate}</span> : null}
                  </div>

                  {learnerId ? (
                    <HadefProgressSummary
                      hadefId={hadef.id}
                      learnerId={learnerId}
                      refreshKey={reloadVersion}
                    />
                  ) : null}
                </article>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setReloadVersion((version) => version + 1)}
            className="min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--surface)]"
          >
            تحديث القائمة
          </button>
        </section>
      )}

      {showHadefDetails ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-3 sm:p-5"
          role="presentation"
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              setShowHadefDetails(false);
              setSelectedHadef(null);
              setDetailError(null);
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="hadef-detail-title"
            className="max-h-[90vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 shadow-xl sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h2
                id="hadef-detail-title"
                className="text-lg font-bold text-[var(--jannah-green)]"
              >
                {typeof selectedHadef?.title === "string"
                  ? selectedHadef.title
                  : "تفاصيل الهدف"}
              </h2>

              <button
                type="button"
                onClick={() => {
                  setShowHadefDetails(false);
                  setSelectedHadef(null);
                  setDetailError(null);
                }}
                className="min-h-9 rounded-lg border border-[var(--border)] px-3 py-1 text-sm text-[var(--muted)] hover:bg-[var(--surface)]"
                aria-label="إغلاق التفاصيل"
              >
                إغلاق
              </button>
            </div>

            {detailLoading ? (
              <div className="py-8 text-center text-sm text-[var(--muted)]" role="status">
                جارٍ تحميل تفاصيل الهدف...
              </div>
            ) : null}

            {detailError ? (
              <p
                role="alert"
                className="rounded-lg border border-red-300 p-3 text-sm leading-6 text-red-700"
              >
                {detailError}
              </p>
            ) : null}

            {selectedHadef ? (
              <div className="space-y-4">
                <div className="grid gap-3 rounded-lg border border-[var(--border)] p-3 sm:grid-cols-2">
                  <p className="text-sm leading-7">
                    <span className="font-semibold">الحالة: </span>
                    {typeof selectedHadef.status === "string"
                      ? STATUS_LABELS[selectedHadef.status] ??
                        selectedHadef.status
                      : "—"}
                  </p>

                  <p className="text-sm leading-7">
                    <span className="font-semibold">النشاط: </span>
                    {typeof selectedHadef.nachat === "string"
                      ? NACHAT_LABELS[
                          selectedHadef.nachat as keyof typeof NACHAT_LABELS
                        ] ?? selectedHadef.nachat
                      : "—"}
                  </p>

                  <p className="text-sm leading-7">
                    <span className="font-semibold">الأداء: </span>
                    {typeof selectedHadef.adaa === "string"
                      ? ADAA_LABELS[selectedHadef.adaa as HadefAdaa] ??
                        selectedHadef.adaa
                      : "—"}
                  </p>

                  <p className="text-sm leading-7">
                    <span className="font-semibold">تاريخ البداية: </span>
                    {typeof selectedHadef.startDate === "string"
                      ? formatDate(selectedHadef.startDate)
                      : "—"}
                  </p>

                  <p className="text-sm leading-7">
                    <span className="font-semibold">تاريخ النهاية: </span>
                    {typeof selectedHadef.endDate === "string"
                      ? formatDate(selectedHadef.endDate)
                      : "—"}
                  </p>

                  <p className="text-sm leading-7">
                    <span className="font-semibold">مدة الهدف: </span>
                    {selectedHadef.durationValue !== null &&
                    selectedHadef.durationValue !== undefined
                      ? `${String(selectedHadef.durationValue)} ${
                          typeof selectedHadef.durationUnit === "string"
                            ? HADEF_UNIT_LABELS[
                                selectedHadef.durationUnit
                              ] ?? selectedHadef.durationUnit
                            : ""
                        }`
                      : "—"}
                  </p>

                  <p className="text-sm leading-7">
                    <span className="font-semibold">السماح بالتكرار: </span>
                    {selectedHadef.allowRepeatedContent === true
                      ? "نعم"
                      : selectedHadef.allowRepeatedContent === false
                        ? "لا"
                        : "—"}
                  </p>
                </div>

                {typeof selectedHadef.description === "string" &&
                selectedHadef.description.trim() ? (
                  <div className="space-y-2 rounded-lg border border-[var(--border)] p-3">
                    <h3 className="font-semibold text-[var(--jannah-green)]">
                      وصف الهدف
                    </h3>
                    <p className="whitespace-pre-wrap text-sm leading-7 text-[var(--muted)]">
                      {selectedHadef.description}
                    </p>
                  </div>
                ) : null}

                <div className="space-y-2 rounded-lg border border-[var(--border)] p-3">
                  <h3 className="font-semibold text-[var(--jannah-green)]">
                    نطاق الهدف القرآني
                  </h3>

                  {Array.isArray(selectedHadef.targets) &&
                  selectedHadef.targets.filter(isRecord).length > 0 ? (
                    selectedHadef.targets
                      .filter(isRecord)
                      .map((target, index) => {
                        const scope =
                          typeof target.scope === "string"
                            ? target.scope
                            : "";

                        const scopeOption = TARGET_SCOPE_OPTIONS.find(
                          (option) => option.value === scope,
                        );

                        const ayahCount = Array.isArray(target.ayahs)
                          ? target.ayahs.length
                          : isRecord(target._count) &&
                              typeof target._count.ayahs === "number"
                            ? target._count.ayahs
                            : 0;

                        return (
                          <div
                            key={`${scope}-${index}`}
                            className="space-y-1 border-b border-[var(--border)] py-2 last:border-b-0"
                          >
                            <p className="text-sm leading-7">
                              <span className="font-semibold">نوع النطاق: </span>
                              {scopeOption?.label ?? (scope || "—")}
                            </p>

                            <p className="text-sm leading-7">
                              <span className="font-semibold">
                                عدد الآيات المستهدفة:{" "}
                              </span>
                              {ayahCount}
                            </p>

                            {typeof target.startValue === "string" ? (
                              <p className="text-sm leading-7">
                                <span className="font-semibold">البداية: </span>
                                {target.startValue}
                              </p>
                            ) : null}

                            {typeof target.endValue === "string" ? (
                              <p className="text-sm leading-7">
                                <span className="font-semibold">النهاية: </span>
                                {target.endValue}
                              </p>
                            ) : null}
                          </div>
                        );
                      })
                  ) : (
                    <p className="text-sm text-[var(--muted)]">—</p>
                  )}
                </div>

                {isRecord(selectedHadef.schedule) ? (
                  <div className="space-y-2 rounded-lg border border-[var(--border)] p-3">
                    <h3 className="font-semibold text-[var(--jannah-green)]">
                      البرنامج اليومي
                    </h3>

                    <p className="text-sm leading-7">
                      <span className="font-semibold">
                        الكمية اليومية:{" "}
                      </span>
                      {selectedHadef.schedule.dailyTargetQuantity !== null &&
                      selectedHadef.schedule.dailyTargetQuantity !== undefined
                        ? String(
                            selectedHadef.schedule.dailyTargetQuantity,
                          )
                        : "—"}{" "}
                      {typeof selectedHadef.schedule.dailyTargetUnit === "string"
                        ? HADEF_UNIT_LABELS[
                            selectedHadef.schedule.dailyTargetUnit
                          ] ?? selectedHadef.schedule.dailyTargetUnit
                        : ""}
                    </p>

                    <p className="text-sm leading-7">
                      <span className="font-semibold">التكرار: </span>
                      {selectedHadef.schedule.recurring === true
                        ? "متكرر"
                        : "غير متكرر"}
                    </p>

                    {typeof selectedHadef.schedule.repeatEvery === "number" ? (
                      <p className="text-sm leading-7">
                        <span className="font-semibold">كل: </span>
                        {selectedHadef.schedule.repeatEvery}{" "}
                        {typeof selectedHadef.schedule.repeatPeriod === "string"
                          ? HADEF_UNIT_LABELS[
                              selectedHadef.schedule.repeatPeriod
                            ] ?? selectedHadef.schedule.repeatPeriod
                          : ""}
                      </p>
                    ) : null}

                    {typeof selectedHadef.schedule.timeOfDay === "string" ? (
                      <p className="text-sm leading-7">
                        <span className="font-semibold">الوقت: </span>
                        {selectedHadef.schedule.timeOfDay}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {Array.isArray(selectedHadef.reminders) &&
                selectedHadef.reminders.filter(isRecord).length > 0 ? (
                  <div className="space-y-2 rounded-lg border border-[var(--border)] p-3">
                    <h3 className="font-semibold text-[var(--jannah-green)]">
                      التذكيرات
                    </h3>

                    {selectedHadef.reminders
                      .filter(isRecord)
                      .map((reminder, index) => (
                        <p
                          key={index}
                          className="text-sm leading-7 text-[var(--muted)]"
                        >
                          {typeof reminder.timeOfDay === "string"
                            ? reminder.timeOfDay
                            : "—"}
                          {" — "}
                          {reminder.enabled === false
                            ? "غير مفعل"
                            : "مفعل"}
                        </p>
                      ))}
                  </div>
                ) : null}

                <div className="border-t border-[var(--border)] pt-3">
                  <button
                    type="button"
                    onClick={() => void handleDeleteSelectedHadef()}
                    disabled={
                      deletingHadefId === selectedHadef.id ||
                      typeof selectedHadef.id !== "string"
                    }
                    className="min-h-8 px-2 py-1 text-xs text-[var(--muted)] underline-offset-4 transition hover:underline disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {deletingHadefId === selectedHadef.id
                      ? "جارٍ حذف الهدف..."
                      : "حذف هذا الهدف"}
                  </button>
                </div>
              </div>
            ) : null}
          </section>
        </div>
      ) : null}

    </div>
  );
}
