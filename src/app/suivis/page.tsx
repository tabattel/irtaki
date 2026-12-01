"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BackCloseNav } from "@/components/layout/back-close-nav";
import {
  readMushafActionJournal,
  MUSHAF_ACTION_JOURNAL_CHANGE_EVENT,
} from "@/components/quran/mushaf/mushaf-action-journal";

type Learner = {
  id: string;
  name: string | null;
  childProfileId: string | null;
};

type ActivityRecord = {
  activityId: string;
  ayahId: number;
  status: string;
  action: string;
  ayahNumber: number;
  surahNumber: number;
  pageNumber: number;
  occurredAt: string;
  startedAt: string;
  endedAt?: string | null;
  durationSec?: number | null;
  adaa?: string | null;
  nachat?: string | null;
  tikrar?: number | null;
  riwayaId?: number | null;
  riwayaShortName?: string | null;
  riwayaFullName?: string | null;
  tariqId?: number | null;
  tariqName?: string | null;
  wajhId?: number | null;
  wajhName?: string | null;
};

type QuranAyah = {
  id?: number;
  number: number;
  surahNumber: number;
  pageNumber: number;
  juz: number;
  hizb: number;
};

type Surah = {
  number: number;
  name: string;
  translatedName?: string | null;
  codedName?: string | null;
};

type JournalEntry = {
  id: string;
  occurredAt: string;
  learnerId?: string | null;
  action: string;
  label: string;
  references: string[];
  details?: string | null;
  causeId?: string | null;
  causeLabel?: string | null;
  color?: string | null;
};

type Position = {
  surah: number;
  ayah: number;
};

type UnifiedRow = {
  key: string;
  source: "activity" | "idjraa";
  occurredAt: string;
  surah: string;
  startSurah: number | null;
  endSurah: number | null;
  startAyah: number | null;
  endAyah: number | null;
  riwaya: string;
  tariq: string;
  wajh: string;
  nachat: string;
  adaa: string;
  idjraa: string;
  durationSec: number | null;
  tikrar: number | null;
  notes: string;
};

type View = "all" | "today" | "ayahs" | "nachat" | "adaa" | "idjraa";
type RangeKind = "page" | "juz" | "hizb" | "surah";

type ColumnKey =
  | "date"
  | "nachat"
  | "surah"
  | "startAyah"
  | "endAyah"
  | "riwaya"
  | "tariq"
  | "wajh"
  | "adaa"
  | "idjraa"
  | "durationSec"
  | "tikrar"
  | "notes";

const ACTIVE_LEARNER_KEY = "irtaki.activeLearnerId";
const ACTIVE_LEARNER_EVENT = "irtaki:active-learner-changed";

const VIEWS: { id: View; label: string }[] = [
  { id: "all", label: "الكل" },
  { id: "today", label: "اليوم" },
  { id: "ayahs", label: "الآيات" },
  { id: "nachat", label: "النشاط" },
  { id: "adaa", label: "الأداء" },
  { id: "idjraa", label: "الإجراء" },
];

const NACHAT_FILTER_OPTIONS: Array<{
  value: string;
  label: string;
}> = [
  { value: "qiraa", label: "القراءة" },
  { value: "listen", label: "الاستماع" },
  { value: "tartil", label: "ترتيل" },
  { value: "talkin", label: "التلقين" },
  { value: "memorize", label: "الحفظ" },
  { value: "tathbit", label: "التثبيت" },
  { value: "revise", label: "المراجعة" },
  { value: "tadabbur", label: "التدبر" },
  { value: "khatma", label: "الختمة" },
  { value: "tahajjud", label: "التهجد" },
];

const NACHAT_LABELS: Record<string, string> = {
  qiraa: "قراءة",
  listen: "استماع",
  memorize: "حفظ",
  recite: "تلاوة",
  revise: "مراجعة",
  tathbit: "تثبيت",
  tadabbur: "تدبر",
  talkin: "تلقين",
  khatma: "ختمة",
  tahajjud: "تهجد",
};

const ADAA_LABELS: Record<string, string> = {
  silence: "صامت",
  silent: "صامت",
  samet: "صامت",
  tarteel1: "ترتيل سريع",
  tarteel2: "ترتيل محكم",
};

const ADAA_FILTER_OPTIONS = [
  { value: "silence", label: "صامت" },
  { value: "tarteel1", label: "ترتيل سريع" },
  { value: "tarteel2", label: "ترتيل محكم" },
];

const IDJRAA_LABELS: Record<string, string> = {
  color: "تلوين",
  colors: "تلوين",
  highlight: "تظليل",
  underline: "تسطير",
  comment: "تعليق",
};

const IDJRAA_FILTER_OPTIONS = [
  { value: "تلوين", label: "تلوين" },
  { value: "تظليل", label: "تظليل" },
  { value: "تسطير", label: "تسطير" },
  { value: "تعليق", label: "تعليق" },
];

const COLUMNS: { key: ColumnKey; label: string }[] = [
  { key: "date", label: "التاريخ" },
  { key: "nachat", label: "النشاط" },
  { key: "surah", label: "السورة" },
  { key: "startAyah", label: "البداية" },
  { key: "endAyah", label: "النهاية" },
  { key: "riwaya", label: "الرواية" },
  { key: "tariq", label: "الطريق" },
  { key: "wajh", label: "الوجه" },
  { key: "adaa", label: "الأداء" },
  { key: "idjraa", label: "الإجراء" },
  { key: "durationSec", label: "الوقت الإجمالي" },
  { key: "tikrar", label: "التكرار" },
  { key: "notes", label: "ملاحظات" },
];

const SELECT_FILTERS = new Set<ColumnKey>([
  "nachat",
  "riwaya",
  "tariq",
  "wajh",
  "adaa",
  "idjraa",
]);

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractArray<T>(value: unknown, keys: string[]): T[] {
  if (Array.isArray(value)) return value as T[];

  if (!isObject(value)) return [];

  for (const key of keys) {
    const nested = value[key];

    if (Array.isArray(nested)) return nested as T[];

    if (isObject(nested)) {
      const result = extractArray<T>(nested, keys);
      if (result.length > 0) return result;
    }
  }

  return [];
}

function localDayKey(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function todayKey(): string {
  return localDayKey(new Date().toISOString());
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

function formatDuration(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "—";

  const seconds = Math.max(0, Math.floor(value));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;

  return [hours, minutes, remainder]
    .map((part) => String(part).padStart(2, "0"))
    .join(":");
}

function normalizeNachat(value: string | null | undefined): string {
  if (!value) return "";

  const normalized = value.trim().toLowerCase();

  if (normalized === "read") return "qiraa";

  return Object.prototype.hasOwnProperty.call(
    NACHAT_LABELS,
    normalized,
  )
    ? normalized
    : "";
}

function normalizeAdaa(value: string | null | undefined): string {
  if (!value) return "";

  const normalized = value.trim().toLowerCase();

  return Object.prototype.hasOwnProperty.call(
    ADAA_LABELS,
    normalized,
  )
    ? normalized === "silent" || normalized === "samet"
      ? "silence"
      : normalized
    : "";
}

function adaaLabel(value: string): string {
  return ADAA_LABELS[value] ?? "—";
}

function nachatLabel(value: string): string {
  return NACHAT_LABELS[value] ?? "—";
}

function actionLabel(value: string): string {
  const normalized = value.trim().toLowerCase();
  return IDJRAA_LABELS[normalized] ?? normalized;
}

function surahLabel(
  number: number | null,
  surahs: Surah[],
): string {
  if (number === null) return "—";

  const surah = surahs.find((item) => item.number === number);
  return surah?.name?.trim() || `السورة ${number}`;
}

function surahRangeLabel(
  start: number | null,
  end: number | null,
  surahs: Surah[],
): string {
  if (start === null) return "—";

  const first = surahLabel(start, surahs);

  if (end === null || end === start) return first;

  return `${first} — ${surahLabel(end, surahs)}`;
}

function comparePosition(a: Position, b: Position): number {
  return a.surah - b.surah || a.ayah - b.ayah;
}

function parseReferences(references: string[]): Position[] {
  const result: Position[] = [];

  for (const reference of references) {
    if (typeof reference !== "string") continue;

    const matches = reference.matchAll(/(\d{1,3}):(\d{1,3})/g);

    for (const match of matches) {
      const surah = Number(match[1]);
      const ayah = Number(match[2]);

      if (
        Number.isInteger(surah) &&
        surah >= 1 &&
        surah <= 114 &&
        Number.isInteger(ayah) &&
        ayah >= 1
      ) {
        result.push({ surah, ayah });
      }
    }
  }

  const unique = new Map<string, Position>();

  for (const position of result) {
    unique.set(`${position.surah}:${position.ayah}`, position);
  }

  return [...unique.values()].sort(comparePosition);
}

function underlineNote(event: JournalEntry): string {
  const value = `${event.details ?? ""} ${event.label ?? ""}`
    .normalize("NFKC")
    .toLowerCase();

  if (
    /double[-_\s]?wavy|underline-double-wavy|متموّج مزدوج|متموج مزدوج/.test(
      value,
    )
  ) {
    return "خط متعرج مزدوج";
  }

  if (
    /wavy|zigzag|underline-wavy|متموّج|متموج|متعرج/.test(value)
  ) {
    return "خط متعرج";
  }

  if (/underline-double|\bdouble\b|مزدوج/.test(value)) {
    return "خط مزدوج";
  }

  if (/underline-single|\bsingle\b|\bsimple\b|مفرد/.test(value)) {
    return "خط مفرد";
  }

  return event.details?.trim() || "—";
}

function actionNote(event: JournalEntry): string {
  const action = event.action.trim().toLowerCase();
  const details = event.details?.trim() || "";

  if (action === "comment") {
    return details || "—";
  }

  if (action === "underline") {
    return underlineNote(event);
  }

  if (action === "color" || action === "colors" || action === "highlight") {
    return event.causeLabel?.trim() || details || "—";
  }

  return details || event.causeLabel?.trim() || "—";
}

function activityRows(
  records: ActivityRecord[],
  surahs: Surah[],
): UnifiedRow[] {
  const groups = new Map<string, ActivityRecord[]>();

  for (const record of records) {
    if (!record.activityId) continue;

    const group = groups.get(record.activityId) ?? [];
    group.push(record);
    groups.set(record.activityId, group);
  }

  const result: UnifiedRow[] = [];

  for (const [activityId, group] of groups) {
    const sorted = [...group].sort(
      (a, b) =>
        a.surahNumber - b.surahNumber ||
        a.ayahNumber - b.ayahNumber,
    );

    const valid = sorted.filter(
      (record) =>
        Number.isInteger(record.surahNumber) &&
        record.surahNumber >= 1 &&
        record.surahNumber <= 114 &&
        Number.isInteger(record.ayahNumber) &&
        record.ayahNumber >= 1,
    );

    const first = valid[0] ?? null;
    const last = valid[valid.length - 1] ?? null;
    const representative = group[0];

    const nachat =
      normalizeNachat(representative.nachat) ||
      normalizeNachat(representative.action);

    const adaa =
      group
        .map((record) => normalizeAdaa(record.adaa))
        .find(Boolean) ?? "";

    const durationSec =
      group.find(
        (record) =>
          typeof record.durationSec === "number" &&
          Number.isFinite(record.durationSec),
      )?.durationSec ?? null;

    const tikrar =
      group.find(
        (record) =>
          typeof record.tikrar === "number" &&
          Number.isFinite(record.tikrar),
      )?.tikrar ?? null;

    const occurredAt =
      representative.startedAt ||
      representative.occurredAt;

    result.push({
      key: `activity:${activityId}`,
      source: "activity",
      occurredAt,
      surah: surahRangeLabel(
        first?.surahNumber ?? null,
        last?.surahNumber ?? null,
        surahs,
      ),
      startSurah: first?.surahNumber ?? null,
      endSurah: last?.surahNumber ?? null,
      startAyah: first?.ayahNumber ?? null,
      endAyah: last?.ayahNumber ?? null,
      riwaya:
        representative.riwayaShortName ||
        representative.riwayaFullName ||
        "",
      tariq: representative.tariqName || "",
      wajh: representative.wajhName || "",
      nachat,
      adaa,
      idjraa: "",
      durationSec,
      tikrar,
      notes: "",
    });
  }

  return result;
}

function journalRows(
  events: JournalEntry[],
  catalog: QuranAyah[],
  surahs: Surah[],
): UnifiedRow[] {
  const result: UnifiedRow[] = [];

  for (const event of events) {
    const references = parseReferences(event.references);
    if (references.length === 0) continue;

    const first = references[0];
    const last = references[references.length - 1];

    result.push({
      key: `idjraa:${event.id}`,
      source: "idjraa",
      occurredAt: event.occurredAt,
      surah: surahRangeLabel(first.surah, last.surah, surahs),
      startSurah: first.surah,
      endSurah: last.surah,
      startAyah: first.ayah,
      endAyah: last.ayah,
      riwaya: "",
      tariq: "",
      wajh: "",
      nachat: "",
      adaa: "",
      idjraa: actionLabel(event.action),
      durationSec: null,
      tikrar: null,
      notes: actionNote(event),
    });
  }

  return result;
}

function serverJournalEvent(
  value: unknown,
  catalog: QuranAyah[],
): JournalEntry | null {
  if (!isObject(value)) return null;

  const action =
    typeof value.action === "string" ? value.action : "";

  if (!action) return null;

  const references = Array.isArray(value.references)
    ? value.references.filter(
        (item): item is string => typeof item === "string",
      )
    : [];

  const byAyahId = new Map<number, string>();

  for (const ayah of catalog) {
    if (typeof ayah.id === "number") {
      byAyahId.set(
        ayah.id,
        `${ayah.surahNumber}:${ayah.number}`,
      );
    }
  }

  if (references.length === 0 && Array.isArray(value.ayahs)) {
    for (const item of value.ayahs) {
      if (!isObject(item)) continue;

      const ayahId =
        typeof item.ayahId === "number" ? item.ayahId : null;

      if (ayahId !== null) {
        const reference = byAyahId.get(ayahId);
        if (reference) references.push(reference);
      }
    }
  }

  const occurredAt =
    value.occurredAt instanceof Date
      ? value.occurredAt.toISOString()
      : typeof value.occurredAt === "string"
        ? value.occurredAt
        : "";

  if (!occurredAt) return null;

  return {
    id:
      typeof value.id === "string"
        ? value.id
        : `${action}:${occurredAt}`,
    occurredAt,
    learnerId:
      typeof value.learnerId === "string"
        ? value.learnerId
        : null,
    action,
    label:
      typeof value.label === "string" ? value.label : action,
    references,
    details:
      typeof value.details === "string" ? value.details : null,
    causeId:
      typeof value.causeId === "string" ? value.causeId : null,
    causeLabel:
      typeof value.causeLabel === "string"
        ? value.causeLabel
        : null,
    color:
      typeof value.color === "string" ? value.color : null,
  };
}

function eventFingerprint(event: JournalEntry): string {
  return [
    event.action,
    localDayKey(event.occurredAt),
    [...event.references].sort().join(","),
    event.details ?? "",
    event.causeId ?? "",
    event.causeLabel ?? "",
  ].join("|");
}

function rowRawValue(
  row: UnifiedRow,
  key: ColumnKey,
): string {
  switch (key) {
    case "date":
      return localDayKey(row.occurredAt);
    case "nachat":
      return row.nachat.trim().toLowerCase();
    case "surah":
      return row.surah;
    case "startAyah":
      return row.startAyah === null ? "" : String(row.startAyah);
    case "endAyah":
      return row.endAyah === null ? "" : String(row.endAyah);
    case "riwaya":
      return row.riwaya;
    case "tariq":
      return row.tariq;
    case "wajh":
      return row.wajh;
    case "adaa":
      return adaaLabel(row.adaa);
    case "idjraa":
      return row.idjraa;
    case "durationSec":
      return row.durationSec === null ? "" : String(row.durationSec);
    case "tikrar":
      return row.tikrar === null ? "" : String(row.tikrar);
    case "notes":
      return row.notes;
  }
}

function rowDisplayValue(row: UnifiedRow, key: ColumnKey): string {
  switch (key) {
    case "date":
      return formatDate(row.occurredAt);
    case "nachat": {
      const normalizedNachat = normalizeNachat(row.nachat);
      return (
        NACHAT_FILTER_OPTIONS.find(
          (option) => option.value === normalizedNachat,
        )?.label ?? nachatLabel(normalizedNachat)
      );
    }
    case "surah":
      return row.surah;
    case "startAyah":
      return row.startAyah === null ? "—" : String(row.startAyah);
    case "endAyah":
      return row.endAyah === null ? "—" : String(row.endAyah);
    case "riwaya":
      return row.riwaya || "—";
    case "tariq":
      return row.tariq || "—";
    case "wajh":
      return row.wajh || "—";
    case "adaa":
      return adaaLabel(row.adaa);
    case "idjraa":
      return row.idjraa || "—";
    case "durationSec":
      return formatDuration(row.durationSec);
    case "tikrar":
      return row.tikrar === null ? "—" : String(row.tikrar);
    case "notes":
      return row.notes || "—";
  }
}

function getPosition(surah: string, ayah: string): Position | null {
  const s = Number(surah);
  const a = Number(ayah);

  if (
    !Number.isInteger(s) ||
    s < 1 ||
    s > 114 ||
    !Number.isInteger(a) ||
    a < 1
  ) {
    return null;
  }

  return { surah: s, ayah: a };
}

export default function SuivisPage() {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [learnerId, setLearnerId] = useState("");
  const [records, setRecords] = useState<ActivityRecord[]>([]);
  const [recordsLearnerId, setRecordsLearnerId] =
    useState<string | null>(null);
  const [journal, setJournal] = useState<JournalEntry[]>([]);
  const [surahs, setSurahs] = useState<Surah[]>([]);
  const [catalog, setCatalog] = useState<QuranAyah[]>([]);

  const [view, setView] = useState<View>("all");

  const [selectedNachatModes, setSelectedNachatModes] = useState<string[]>(
    () => NACHAT_FILTER_OPTIONS.map((option) => option.value),
  );

  const [selectedAdaaModes, setSelectedAdaaModes] = useState<string[]>(
    () => ADAA_FILTER_OPTIONS.map((option) => option.value),
  );

  const [selectedIdjraaModes, setSelectedIdjraaModes] = useState<string[]>(
    () => IDJRAA_FILTER_OPTIONS.map((option) => option.value),
  );

  const [loadingLearners, setLoadingLearners] = useState(true);
  const [loadingRecords, setLoadingRecords] = useState(false);
  const [error, setError] = useState("");
  const [catalogError, setCatalogError] = useState("");

  const [selectedStartDay, setSelectedStartDay] = useState(todayKey);
  const [selectedEndDay, setSelectedEndDay] = useState(todayKey);

  const [rangeKind, setRangeKind] = useState<RangeKind>("page");

  // Valeurs indépendantes pour le début et la fin.
  // rangeValue reste réservé au comportement historique des sourates.
  const [rangeValue, setRangeValue] = useState("");
  const [startRangeValue, setStartRangeValue] = useState("");
  const [endRangeValue, setEndRangeValue] = useState("");

  const [startSurah, setStartSurah] = useState("");
  const [startAyah, setStartAyah] = useState("");
  const [endSurah, setEndSurah] = useState("");
  const [endAyah, setEndAyah] = useState("");

  const [columnFilters, setColumnFilters] =
    useState<Record<string, string>>({});

  const [columnOrder, setColumnOrder] = useState<ColumnKey[]>(
    () => COLUMNS.map((column) => column.key),
  );

  const [visibleColumnKeys, setVisibleColumnKeys] = useState<ColumnKey[]>(
    () => COLUMNS.map((column) => column.key),
  );

  const [sortKey, setSortKey] = useState<ColumnKey>("date");
  const [sortDirection, setSortDirection] =
    useState<"asc" | "desc">("desc");

  const displayedColumns = columnOrder.flatMap((key) => {
    if (!visibleColumnKeys.includes(key)) return [];

    const column = COLUMNS.find((item) => item.key === key);
    return column ? [column] : [];
  });

  useEffect(() => {
    let active = true;

    async function loadLearners() {
      setLoadingLearners(true);
      setError("");

      try {
        const response = await fetch("/api/history", {
          cache: "no-store",
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const payload: unknown = await response.json();
        const available = extractArray<Learner>(payload, [
          "learners",
          "data",
          "items",
        ]).filter(
          (item) =>
            typeof item.id === "string" &&
            item.id.length > 0,
        );

        if (!active) return;

        setLearners(available);

        const stored = window.localStorage.getItem(
          ACTIVE_LEARNER_KEY,
        );

        const selected =
          stored && available.some((item) => item.id === stored)
            ? stored
            : available[0]?.id ?? "";

        setLearnerId(selected);
      } catch (cause) {
        if (active) {
          setError(
            cause instanceof Error
              ? cause.message
              : "تعذر تحميل الحسابات.",
          );
        }
      } finally {
        if (active) setLoadingLearners(false);
      }
    }

    void loadLearners();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!learnerId) return;

    window.localStorage.setItem(ACTIVE_LEARNER_KEY, learnerId);
    window.dispatchEvent(new Event(ACTIVE_LEARNER_EVENT));
  }, [learnerId]);

  useEffect(() => {
    function syncActiveLearner() {
      const stored = window.localStorage.getItem(
        ACTIVE_LEARNER_KEY,
      );

      if (
        stored &&
        learners.some((learner) => learner.id === stored)
      ) {
        setLearnerId(stored);
      }
    }

    window.addEventListener(ACTIVE_LEARNER_EVENT, syncActiveLearner);

    return () => {
      window.removeEventListener(
        ACTIVE_LEARNER_EVENT,
        syncActiveLearner,
      );
    };
  }, [learners]);

  useEffect(() => {
    let active = true;

    async function loadCatalog() {
      setCatalogError("");

      try {
        const [ayahResponse, surahResponse] = await Promise.all([
          fetch("/api/ayahs/catalog", { cache: "force-cache" }),
          fetch("/api/surahs", { cache: "force-cache" }),
        ]);

        if (!ayahResponse.ok || !surahResponse.ok) {
          throw new Error(
            `Catalogue HTTP ${ayahResponse.status}/${surahResponse.status}`,
          );
        }

        const [ayahPayload, surahPayload]: unknown[] =
          await Promise.all([
            ayahResponse.json(),
            surahResponse.json(),
          ]);

        const ayahs = extractArray<QuranAyah>(ayahPayload, [
          "data",
          "ayahs",
          "items",
          "results",
        ]).filter(
          (item) =>
            Number.isInteger(item.number) &&
            Number.isInteger(item.surahNumber) &&
            Number.isInteger(item.pageNumber) &&
            Number.isInteger(item.juz) &&
            Number.isInteger(item.hizb),
        );

        const availableSurahs = extractArray<Surah>(
          surahPayload,
          ["surahs", "data", "items", "results"],
        )
          .filter(
            (item) =>
              Number.isInteger(item.number) &&
              item.number >= 1 &&
              item.number <= 114,
          )
          .sort((a, b) => a.number - b.number);

        if (!active) return;

        setCatalog(ayahs);
        setSurahs(availableSurahs);

        if (ayahs.length === 0 || availableSurahs.length === 0) {
          setCatalogError("فهرس القرآن غير متاح.");
        }
      } catch (cause) {
        if (active) {
          setCatalogError(
            cause instanceof Error
              ? cause.message
              : "تعذر تحميل فهرس القرآن.",
          );
        }
      }
    }

    void loadCatalog();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!learnerId) return;

    let active = true;
    const controller = new AbortController();

    async function loadActivities() {
      setLoadingRecords(true);
      setError("");

      try {
        const response = await fetch(
          `/api/history?learnerId=${encodeURIComponent(learnerId)}`,
          {
            cache: "no-store",
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const payload: unknown = await response.json();
        const available = extractArray<ActivityRecord>(payload, [
          "records",
          "history",
          "data",
          "items",
        ]);

        if (active) {
          setRecords(available);
          setRecordsLearnerId(learnerId);
        }
      } catch (cause) {
        if (active && !controller.signal.aborted) {
          setRecords([]);
          setRecordsLearnerId(learnerId);
          setError(
            cause instanceof Error
              ? cause.message
              : "تعذر تحميل سجل الأنشطة.",
          );
        }
      } finally {
        if (active) setLoadingRecords(false);
      }
    }

    void loadActivities();

    return () => {
      active = false;
      controller.abort();
    };
  }, [learnerId]);

  const loadJournal = useCallback(async () => {
    const localEvents = (
      readMushafActionJournal() as JournalEntry[]
    ).filter(
      (event) =>
        !event.learnerId || event.learnerId === learnerId,
    );

    if (!learnerId) {
      setJournal(localEvents);
      return;
    }

    let serverEvents: JournalEntry[] = [];

    try {
      const response = await fetch(
        `/api/mushaf/action-journal?learnerId=${encodeURIComponent(learnerId)}&take=1000`,
        { cache: "no-store" },
      );

      if (response.ok) {
        const payload: unknown = await response.json();
        const values = extractArray<unknown>(payload, [
          "events",
          "data",
          "items",
        ]);

        serverEvents = values
          .map((item) => serverJournalEvent(item, catalog))
          .filter(
            (item): item is JournalEntry =>
              item !== null &&
              (!item.learnerId || item.learnerId === learnerId),
          );
      } else {
        console.warn(
          "[suivis] Action journal API unavailable:",
          response.status,
        );
      }
    } catch (cause) {
      console.warn("[suivis] Action journal API unavailable:", cause);
    }

    const merged: JournalEntry[] = [];
    const seen = new Set<string>();

    for (const event of [...serverEvents, ...localEvents]) {
      const fingerprint = eventFingerprint(event);

      if (seen.has(fingerprint)) continue;

      seen.add(fingerprint);
      merged.push(event);
    }

    setJournal(merged);
  }, [learnerId, catalog]);

  useEffect(() => {
    const journalLoadTimer = window.setTimeout(() => {
      void loadJournal();
    }, 0);

    window.addEventListener(
      MUSHAF_ACTION_JOURNAL_CHANGE_EVENT,
      loadJournal,
    );
    window.addEventListener("storage", loadJournal);

    return () => {
      window.clearTimeout(journalLoadTimer);
      window.removeEventListener(
        MUSHAF_ACTION_JOURNAL_CHANGE_EVENT,
        loadJournal,
      );
      window.removeEventListener("storage", loadJournal);
    };
  }, [loadJournal]);

  const rows = useMemo(() => {
    const visibleRecords =
      learnerId && recordsLearnerId === learnerId ? records : [];

    const activities = activityRows(visibleRecords, surahs);
    const actions = journalRows(journal, catalog, surahs);

    return [...activities, ...actions].sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() -
        new Date(a.occurredAt).getTime(),
    );
  }, [records, recordsLearnerId, learnerId, journal, catalog, surahs]);

  // Le catalogue contient 240 quarts de Hizb.
  // Quatre quarts consécutifs constituent un Hizb complet.
  const hizbQuarterGroups = useMemo(() => {
    const quarterNumbers = [
      ...new Set(catalog.map((ayah) => ayah.hizb)),
    ].sort((a, b) => a - b);

    const hasCanonicalQuarterSequence =
      quarterNumbers.length === 240 &&
      quarterNumbers.every((value, index) => value === index + 1);

    if (!hasCanonicalQuarterSequence) return [];

    return Array.from({ length: 60 }, (_, index) =>
      quarterNumbers.slice(index * 4, index * 4 + 4),
    );
  }, [catalog]);

  const rangeOptions = useMemo(() => {
    if (rangeKind === "surah") {
      return surahs.map((surah) => ({
        value: String(surah.number),
        label: `${surah.number}. ${surah.name}`,
      }));
    }

    if (rangeKind === "hizb") {
      return hizbQuarterGroups.map((_, index) => ({
        value: String(index + 1),
        label: String(index + 1),
      }));
    }

    const values = new Set<number>();

    for (const ayah of catalog) {
      if (rangeKind === "page") values.add(ayah.pageNumber);
      if (rangeKind === "juz") values.add(ayah.juz);
    }

    return [...values]
      .sort((a, b) => a - b)
      .map((value) => ({
        value: String(value),
        label: String(value),
      }));
  }, [rangeKind, catalog, surahs, hizbQuarterGroups]);

  const startAyahOptions = useMemo(
    () =>
      catalog
        .filter(
          (ayah) => ayah.surahNumber === Number(startSurah),
        )
        .map((ayah) => ayah.number)
        .sort((a, b) => a - b),
    [catalog, startSurah],
  );

  const endAyahOptions = useMemo(
    () =>
      catalog
        .filter(
          (ayah) => ayah.surahNumber === Number(endSurah),
        )
        .map((ayah) => ayah.number)
        .sort((a, b) => a - b),
    [catalog, endSurah],
  );

  function clearRange() {
    setRangeValue("");
    setStartRangeValue("");
    setEndRangeValue("");
    setStartSurah("");
    setStartAyah("");
    setEndSurah("");
    setEndAyah("");
  }

  function chooseRangeBoundary(
    value: string,
    boundary: "start" | "end",
  ) {
    if (boundary === "start") {
      setStartRangeValue(value);
    } else {
      setEndRangeValue(value);
    }

    if (!value) {
      if (boundary === "start") {
        setStartSurah("");
        setStartAyah("");
      } else {
        setEndSurah("");
        setEndAyah("");
      }
      return;
    }

    const selectedNumber = Number(value);

    if (!Number.isInteger(selectedNumber) || selectedNumber < 1) {
      if (boundary === "start") {
        setStartSurah("");
        setStartAyah("");
      } else {
        setEndSurah("");
        setEndAyah("");
      }
      return;
    }

    const matching = catalog
      .filter((ayah) => {
        if (rangeKind === "page") {
          return ayah.pageNumber === selectedNumber;
        }

        if (rangeKind === "juz") {
          return ayah.juz === selectedNumber;
        }

        if (rangeKind === "hizb") {
          const quarterNumbers = hizbQuarterGroups[selectedNumber - 1];
          return quarterNumbers?.includes(ayah.hizb) ?? false;
        }

        return false;
      })
      .sort(
        (a, b) =>
          a.surahNumber - b.surahNumber ||
          a.number - b.number,
      );

    const selectedAyah =
      boundary === "start"
        ? matching[0]
        : matching[matching.length - 1];

    if (!selectedAyah) {
      if (boundary === "start") {
        setStartSurah("");
        setStartAyah("");
      } else {
        setEndSurah("");
        setEndAyah("");
      }
      return;
    }

    if (boundary === "start") {
      setStartSurah(String(selectedAyah.surahNumber));
      setStartAyah(String(selectedAyah.number));
    } else {
      setEndSurah(String(selectedAyah.surahNumber));
      setEndAyah(String(selectedAyah.number));
    }
  }

  function chooseRange(value: string) {
    setRangeValue(value);

    if (!value) {
      setStartSurah("");
      setStartAyah("");
      setEndSurah("");
      setEndAyah("");
      return;
    }

    const selectedNumber = Number(value);

    const matching = catalog
      .filter((ayah) => {
        if (rangeKind === "page") {
          return ayah.pageNumber === selectedNumber;
        }

        if (rangeKind === "juz") {
          return ayah.juz === selectedNumber;
        }

        if (rangeKind === "hizb") {
          const quarterNumbers = hizbQuarterGroups[selectedNumber - 1];

          return quarterNumbers?.includes(ayah.hizb) ?? false;
        }

        return ayah.surahNumber === selectedNumber;
      })
      .sort(
        (a, b) =>
          a.surahNumber - b.surahNumber ||
          a.number - b.number,
      );

    const first = matching[0];
    const last = matching[matching.length - 1];

    if (!first || !last) {
      setStartSurah("");
      setStartAyah("");
      setEndSurah("");
      setEndAyah("");
      return;
    }

    setStartSurah(String(first.surahNumber));
    setStartAyah(String(first.number));
    setEndSurah(String(last.surahNumber));
    setEndAyah(String(last.number));
  }

  const rangeStart = getPosition(startSurah, startAyah);
  const rangeEnd = getPosition(endSurah, endAyah);

  const rangeTouched = Boolean(
    startSurah || startAyah || endSurah || endAyah,
  );

  const rangeValid =
    !rangeTouched ||
    Boolean(
      rangeStart &&
        rangeEnd &&
        comparePosition(rangeStart, rangeEnd) <= 0,
    );

  function updateColumnFilter(key: ColumnKey, value: string) {
    setColumnFilters((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function toggleSort(key: ColumnKey) {
    if (sortKey === key) {
      setSortDirection((current) =>
        current === "asc" ? "desc" : "asc",
      );
    } else {
      setSortKey(key);
      setSortDirection(
        key === "date" ? "desc" : "asc",
      );
    }
  }

  const filterOptions = useMemo(() => {
    const result: Partial<Record<ColumnKey, string[]>> = {};

    for (const key of SELECT_FILTERS) {
      if (key === "nachat") {
        result[key] = NACHAT_FILTER_OPTIONS.map(
          (option) => option.value,
        );
        continue;
      }

      result[key] = [
        ...new Set(
          rows
            .map((row) => rowRawValue(row, key))
            .filter((value) => value && value !== "—"),
        ),
      ].sort((a, b) => a.localeCompare(b, "ar"));
    }

    return result;
  }, [rows]);

  const filteredRows = useMemo(() => {
    let result = rows.filter((row) => {
      if (view === "today") {
        if (
          selectedStartDay &&
          selectedEndDay &&
          selectedStartDay > selectedEndDay
        ) {
          return false;
        }

        const rowDay = localDayKey(row.occurredAt);

        if (!rowDay) return false;
        if (selectedStartDay && rowDay < selectedStartDay) return false;
        if (selectedEndDay && rowDay > selectedEndDay) return false;
      }

      if (view === "nachat") {
        if (row.source !== "activity" || !row.nachat) return false;

        const nachatValue = normalizeNachat(row.nachat);

        if (!nachatValue || !selectedNachatModes.includes(nachatValue)) {
          return false;
        }
      }

      if (view === "adaa") {
        if (row.source !== "activity" || !row.adaa) return false;

        const adaaValue = normalizeAdaa(row.adaa);

        if (!selectedAdaaModes.includes(adaaValue)) {
          return false;
        }
      }

      if (view === "idjraa") {
        if (row.source !== "idjraa" || !row.idjraa) return false;

        const idjraaValue = row.idjraa.trim();

        if (!selectedIdjraaModes.includes(idjraaValue)) {
          return false;
        }
      }

      if (view === "ayahs" && rangeTouched) {
        if (!rangeStart || !rangeEnd || !rangeValid) return false;

        if (
          row.startSurah === null ||
          row.startAyah === null ||
          row.endSurah === null ||
          row.endAyah === null
        ) {
          return false;
        }

        const rowStart = {
          surah: row.startSurah,
          ayah: row.startAyah,
        };

        const rowEnd = {
          surah: row.endSurah,
          ayah: row.endAyah,
        };

        if (
          comparePosition(rowStart, rangeEnd) > 0 ||
          comparePosition(rowEnd, rangeStart) < 0
        ) {
          return false;
        }
      }

      return true;
    });

    result = result.filter((row) => {
      for (const column of COLUMNS) {
        const filter = columnFilters[column.key]?.trim();
        if (!filter) continue;

        const value = rowRawValue(row, column.key);

        if (column.key === "date") {
          if (value !== filter) return false;
        } else if (
          !value.toLocaleLowerCase().includes(
            filter.toLocaleLowerCase(),
          )
        ) {
          return false;
        }
      }

      return true;
    });

    result.sort((a, b) => {
      let comparison = 0;

      if (sortKey === "date") {
        comparison =
          new Date(a.occurredAt).getTime() -
          new Date(b.occurredAt).getTime();
      } else if (
        sortKey === "durationSec" ||
        sortKey === "tikrar" ||
        sortKey === "startAyah" ||
        sortKey === "endAyah"
      ) {
        const aValue = a[sortKey] ?? -1;
        const bValue = b[sortKey] ?? -1;
        comparison = aValue - bValue;
      } else {
        comparison = rowRawValue(a, sortKey).localeCompare(
          rowRawValue(b, sortKey),
          "ar",
          { numeric: true },
        );
      }

      return sortDirection === "asc" ? comparison : -comparison;
    });

    return result;
  }, [
    rows,
    view,
    selectedNachatModes,
    selectedAdaaModes,
    selectedIdjraaModes,
    selectedStartDay,
    selectedEndDay,
    rangeTouched,
    rangeStart,
    rangeEnd,
    rangeValid,
    columnFilters,
    sortKey,
    sortDirection,
  ]);

  function renderColumnFilter(key: ColumnKey) {
    const value = columnFilters[key] ?? "";
    const commonClass =
      "w-full min-w-20 rounded border border-[var(--border)] bg-[var(--background)] px-2 py-1 text-xs";

    if (SELECT_FILTERS.has(key)) {
      return (
        <select
          aria-label={`تصفية ${COLUMNS.find((item) => item.key === key)?.label}`}
          className={commonClass}
          value={value}
          onChange={(event) =>
            updateColumnFilter(key, event.target.value)
          }
        >
          <option value="">الكل</option>
          {(filterOptions[key] ?? []).map((option) => {
            const label =
              key === "nachat"
                ? NACHAT_FILTER_OPTIONS.find(
                    (item) => item.value === option,
                  )?.label ?? option
                : option;

            return (
              <option key={option} value={option}>
                {label}
              </option>
            );
          })}
        </select>
      );
    }

    const inputType =
      key === "date"
        ? "date"
        : key === "startAyah" ||
            key === "endAyah" ||
            key === "durationSec" ||
            key === "tikrar"
          ? "number"
          : "search";

    return (
      <input
        type={inputType}
        aria-label={`تصفية ${COLUMNS.find((item) => item.key === key)?.label}`}
        className={commonClass}
        value={value}
        onChange={(event) =>
          updateColumnFilter(key, event.target.value)
        }
      />
    );
  }

  function changeStartSurah(value: string) {
    setStartSurah(value);

    const options = catalog
      .filter((ayah) => ayah.surahNumber === Number(value))
      .sort((a, b) => a.number - b.number);

    setStartAyah(options[0] ? String(options[0].number) : "");
  }

  function changeEndSurah(value: string) {
    setEndSurah(value);

    const options = catalog
      .filter((ayah) => ayah.surahNumber === Number(value))
      .sort((a, b) => a.number - b.number);

    setEndAyah(
      options.length
        ? String(options[options.length - 1].number)
        : "",
    );
  }

  return (
    <main dir="rtl" className="space-y-5">
      <BackCloseNav />

      <header className="space-y-2">
        <h1 className="text-xl font-semibold">إنجازات</h1>
        <p className="text-sm text-[var(--muted)]">
          سجل الإنجازات والأنشطة وإجراءات المصحف.
        </p>
      </header>

      {learners.length > 1 && (
        <label className="block max-w-md space-y-2">
          <span className="text-sm font-medium">الحساب الحالي</span>
          <select
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
            value={learnerId}
            onChange={(event) => setLearnerId(event.target.value)}
          >
            {learners.map((learner) => (
              <option key={learner.id} value={learner.id}>
                {learner.name ||
                  (learner.childProfileId
                    ? "حساب طفل"
                    : "الحساب الرئيسي")}
              </option>
            ))}
          </select>
        </label>
      )}

      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="نوع سجل الإنجازات"
      >
        {VIEWS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={view === item.id}
            onClick={() => setView(item.id)}
            className={
              view === item.id
                ? "rounded-lg border bg-[var(--foreground)] px-4 py-2 text-sm text-[var(--background)]"
                : "rounded-lg border border-[var(--border)] px-4 py-2 text-sm"
            }
          >
            {item.label}
          </button>
        ))}
      </div>

      {view === "nachat" && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="اختيار الأنشطة المعروضة"
        >
          <button
            type="button"
            aria-pressed={NACHAT_FILTER_OPTIONS.every((option) =>
              selectedNachatModes.includes(option.value)
            )}
            onClick={() =>
              setSelectedNachatModes(
                NACHAT_FILTER_OPTIONS.map((option) => option.value),
              )
            }
            className={
              NACHAT_FILTER_OPTIONS.every((option) =>
                selectedNachatModes.includes(option.value)
              )
                ? "rounded-full border bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)]"
                : "rounded-full border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-semibold"
            }
          >
            الكل
          </button>

          {NACHAT_FILTER_OPTIONS.map((option) => {
            const selected = selectedNachatModes.includes(option.value);

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setSelectedNachatModes((current) =>
                    current.includes(option.value)
                      ? current.filter((value) => value !== option.value)
                      : [...current, option.value]
                  )
                }
                className={
                  selected
                    ? "rounded-full border bg-[var(--foreground)] px-3 py-2 text-sm font-semibold text-[var(--background)]"
                    : "rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm font-medium"
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      {view === "adaa" && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="اختيار أنماط الأداء المعروضة"
        >
          <button
            type="button"
            aria-pressed={ADAA_FILTER_OPTIONS.every((option) =>
              selectedAdaaModes.includes(option.value)
            )}
            onClick={() =>
              setSelectedAdaaModes(
                ADAA_FILTER_OPTIONS.map((option) => option.value),
              )
            }
            className={
              ADAA_FILTER_OPTIONS.every((option) =>
                selectedAdaaModes.includes(option.value)
              )
                ? "rounded-full border bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)]"
                : "rounded-full border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-semibold"
            }
          >
            الكل
          </button>

          {ADAA_FILTER_OPTIONS.map((option) => {
            const selected = selectedAdaaModes.includes(option.value);

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setSelectedAdaaModes((current) =>
                    current.includes(option.value)
                      ? current.filter((value) => value !== option.value)
                      : [...current, option.value]
                  )
                }
                className={
                  selected
                    ? "rounded-full border bg-[var(--foreground)] px-3 py-2 text-sm font-semibold text-[var(--background)]"
                    : "rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm font-medium"
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      {view === "idjraa" && (
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="اختيار الإجراءات المعروضة"
        >
          <button
            type="button"
            aria-pressed={IDJRAA_FILTER_OPTIONS.every((option) =>
              selectedIdjraaModes.includes(option.value)
            )}
            onClick={() =>
              setSelectedIdjraaModes(
                IDJRAA_FILTER_OPTIONS.map((option) => option.value),
              )
            }
            className={
              IDJRAA_FILTER_OPTIONS.every((option) =>
                selectedIdjraaModes.includes(option.value)
              )
                ? "rounded-full border bg-[var(--foreground)] px-4 py-2 text-sm font-semibold text-[var(--background)]"
                : "rounded-full border border-[var(--border)] bg-[var(--background)] px-4 py-2 text-sm font-semibold"
            }
          >
            الكل
          </button>

          {IDJRAA_FILTER_OPTIONS.map((option) => {
            const selected = selectedIdjraaModes.includes(option.value);

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={selected}
                onClick={() =>
                  setSelectedIdjraaModes((current) =>
                    current.includes(option.value)
                      ? current.filter((value) => value !== option.value)
                      : [...current, option.value]
                  )
                }
                className={
                  selected
                    ? "rounded-full border bg-[var(--foreground)] px-3 py-2 text-sm font-semibold text-[var(--background)]"
                    : "rounded-full border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm font-medium"
                }
              >
                {option.label}
              </button>
            );
          })}
        </div>
      )}

      {view === "today" && (
        <div className="max-w-xl space-y-3">
          <p className="text-sm font-semibold">الفترة المحددة</p>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block space-y-2 text-sm">
              <span className="font-medium">تاريخ البداية</span>
              <input
                type="date"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                value={selectedStartDay}
                onChange={(event) => setSelectedStartDay(event.target.value)}
              />
            </label>

            <label className="block space-y-2 text-sm">
              <span className="font-medium">تاريخ النهاية</span>
              <input
                type="date"
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                value={selectedEndDay}
                onChange={(event) => setSelectedEndDay(event.target.value)}
              />
            </label>
          </div>

          <p className="text-xs opacity-70">
            يمكن ترك أحد التاريخين فارغًا لتحديد بداية الفترة أو نهايتها فقط.
          </p>

          {selectedStartDay &&
            selectedEndDay &&
            selectedStartDay > selectedEndDay && (
              <p className="text-sm text-red-600" role="alert">
                يجب أن يكون تاريخ النهاية بعد تاريخ البداية أو مساويًا له.
              </p>
            )}
        </div>
      )}

      {view === "ayahs" && (
        <section className="space-y-3 rounded-xl border border-[var(--border)] p-4">
          <h2 className="font-semibold">تحديد النطاق القرآني</h2>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="space-y-1 text-sm sm:col-span-2">
              نوع النطاق
              <select
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                value={rangeKind}
                onChange={(event) => {
                  setRangeKind(event.target.value as RangeKind);
                  clearRange();
                }}
              >
                <option value="page">الصفحة</option>
                <option value="juz">الجزء</option>
                <option value="hizb">الحزب</option>
                <option value="surah">السورة</option>
              </select>
            </label>

            {rangeKind === "surah" ? (
              <label className="space-y-1 text-sm">
                الاختيار
                <select
                  className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                  value={rangeValue}
                  onChange={(event) => chooseRange(event.target.value)}
                  disabled={catalog.length === 0}
                >
                  <option value="">بدون تحديد مسبق</option>
                  {rangeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
            ) : (
              <>
                <label className="space-y-1 text-sm">
                  {rangeKind === "page"
                    ? "الصفحة الأولى"
                    : rangeKind === "juz"
                      ? "الجزء الأول"
                      : "الحزب الأول"}
                  <select
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                    value={startRangeValue}
                    onChange={(event) =>
                      chooseRangeBoundary(event.target.value, "start")
                    }
                    disabled={catalog.length === 0}
                  >
                    <option value="">اختر البداية</option>
                    {rangeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-sm">
                  {rangeKind === "page"
                    ? "الصفحة الأخيرة"
                    : rangeKind === "juz"
                      ? "الجزء الأخير"
                      : "الحزب الأخير"}
                  <select
                    className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                    value={endRangeValue}
                    onChange={(event) =>
                      chooseRangeBoundary(event.target.value, "end")
                    }
                    disabled={catalog.length === 0}
                  >
                    <option value="">اختر النهاية</option>
                    {rangeOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            )}

            {rangeKind === "hizb" &&
              catalog.length > 0 &&
              hizbQuarterGroups.length !== 60 && (
                <p
                  className="text-sm text-red-600 sm:col-span-2"
                  role="alert"
                >
                  تعذر تحديد الأحزاب الستين: يجب أن يحتوي فهرس القرآن
                  على 240 ربع حزب مرقمًا من 1 إلى 240.
                </p>
              )}

            <label className="space-y-1 text-sm">
              سورة البداية
              <select
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                value={startSurah}
                onChange={(event) =>
                  changeStartSurah(event.target.value)
                }
              >
                <option value="">اختر السورة</option>
                {surahs.map((surah) => (
                  <option key={surah.number} value={surah.number}>
                    {surah.number}. {surah.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm">
              آية البداية
              <select
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                value={startAyah}
                onChange={(event) => setStartAyah(event.target.value)}
                disabled={!startSurah}
              >
                <option value="">اختر الآية</option>
                {startAyahOptions.map((ayah) => (
                  <option key={ayah} value={ayah}>
                    {ayah}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm">
              سورة النهاية
              <select
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                value={endSurah}
                onChange={(event) =>
                  changeEndSurah(event.target.value)
                }
              >
                <option value="">اختر السورة</option>
                {surahs.map((surah) => (
                  <option key={surah.number} value={surah.number}>
                    {surah.number}. {surah.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-sm">
              آية النهاية
              <select
                className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
                value={endAyah}
                onChange={(event) => setEndAyah(event.target.value)}
                disabled={!endSurah}
              >
                <option value="">اختر الآية</option>
                {endAyahOptions.map((ayah) => (
                  <option key={ayah} value={ayah}>
                    {ayah}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-end">
              <button
                type="button"
                onClick={clearRange}
                className="w-full rounded-lg border border-[var(--border)] px-3 py-2 text-sm"
              >
                إعادة ضبط النطاق
              </button>
            </div>
          </div>

          {rangeTouched && !rangeValid && (
            <p role="alert" className="text-sm text-red-600">
              نطاق الآيات غير صالح. تحقق من السورة والآية في البداية والنهاية.
            </p>
          )}

          {catalogError && (
            <p role="alert" className="text-sm text-red-600">
              {catalogError}
            </p>
          )}
        </section>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-300 p-3 text-sm text-red-700"
        >
          {error}
        </p>
      )}

      {loadingLearners && (
        <p className="text-sm text-[var(--muted)]">
          جارٍ تحميل الحسابات...
        </p>
      )}

      {!loadingLearners && learners.length === 0 && !error && (
        <p className="rounded-lg border border-[var(--border)] p-4">
          لا يوجد حساب متاح.
        </p>
      )}

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">سجل الإنجازات</h2>
          <div className="flex items-center gap-3">
            <span className="text-sm text-[var(--muted)]">
              {filteredRows.length} سجل
            </span>
            <button
              type="button"
              onClick={() => setColumnFilters({})}
              className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs"
            >
              إعادة ضبط فلاتر الجدول
            </button>
          </div>
        </div>

        <div
          className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-3"
          role="group"
          aria-label="إدارة أعمدة الجدول"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">
                إدارة أعمدة الجدول
              </h3>
              <p className="text-xs text-[var(--muted)]">
                فعّل أو أخفِ كل عمود، واستعمل السهمين لتغيير ترتيبه.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setVisibleColumnKeys(COLUMNS.map((column) => column.key))
                }
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs"
              >
                إظهار الكل
              </button>

              <button
                type="button"
                onClick={() =>
                  setColumnOrder(COLUMNS.map((column) => column.key))
                }
                className="rounded-lg border border-[var(--border)] px-3 py-1.5 text-xs"
              >
                استعادة الترتيب الأصلي
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {columnOrder.map((key, index) => {
              const column = COLUMNS.find((item) => item.key === key);
              if (!column) return null;

              const visible = visibleColumnKeys.includes(key);

              return (
                <div
                  key={key}
                  className="flex items-center gap-2 rounded-lg border border-[var(--border)] px-2 py-1.5"
                >
                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={visible}
                      onChange={(event) => {
                        const checked = event.target.checked;

                        setVisibleColumnKeys((current) => {
                          if (checked) {
                            return current.includes(key)
                              ? current
                              : [...current, key];
                          }

                          if (current.length <= 1) return current;

                          return current.filter((item) => item !== key);
                        });
                      }}
                    />
                    <span>{column.label}</span>
                  </label>

                  <div className="flex items-center gap-1 border-r border-[var(--border)] pr-2">
                    <button
                      type="button"
                      disabled={index === 0}
                      aria-label={`نقل ${column.label} إلى الموضع السابق`}
                      title="نقل إلى الموضع السابق"
                      onClick={() =>
                        setColumnOrder((current) => {
                          const currentIndex = current.indexOf(key);

                          if (currentIndex <= 0) return current;

                          const item = current[currentIndex];
                          if (!item) return current;

                          const next = [...current];
                          next.splice(currentIndex, 1);
                          next.splice(currentIndex - 1, 0, item);

                          return next;
                        })
                      }
                      className="rounded border border-[var(--border)] px-2 py-0.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ↑
                    </button>

                    <button
                      type="button"
                      disabled={index === columnOrder.length - 1}
                      aria-label={`نقل ${column.label} إلى الموضع التالي`}
                      title="نقل إلى الموضع التالي"
                      onClick={() =>
                        setColumnOrder((current) => {
                          const currentIndex = current.indexOf(key);

                          if (
                            currentIndex < 0 ||
                            currentIndex >= current.length - 1
                          ) {
                            return current;
                          }

                          const item = current[currentIndex];
                          if (!item) return current;

                          const next = [...current];
                          next.splice(currentIndex, 1);
                          next.splice(currentIndex + 1, 0, item);

                          return next;
                        })
                      }
                      className="rounded border border-[var(--border)] px-2 py-0.5 text-sm disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="text-xs text-[var(--muted)]">
            الأعمدة الظاهرة: {visibleColumnKeys.length} / {COLUMNS.length}
          </p>
        </div>

        {loadingRecords && (
          <p className="text-sm text-[var(--muted)]">
            جارٍ تحميل الإنجازات...
          </p>
        )}

        <div className="overflow-x-auto rounded-xl border border-[var(--border)]">
          <table className="w-full border-collapse text-right text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface)]">
                {displayedColumns.map((column) => (
                  <th
                    key={column.key}
                    scope="col"
                    className="whitespace-nowrap p-3 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(column.key)}
                      className="inline-flex items-center gap-1"
                      title="ترتيب النتائج"
                    >
                      {column.label}
                      <span className="text-xs text-[var(--muted)]">
                        {sortKey === column.key
                          ? sortDirection === "asc"
                            ? "↑"
                            : "↓"
                          : "↕"}
                      </span>
                    </button>
                  </th>
                ))}
              </tr>

              <tr className="border-b border-[var(--border)] bg-[var(--background)]">
                {displayedColumns.map((column) => (
                  <th
                    key={column.key}
                    className="min-w-28 p-2 align-top"
                  >
                    {renderColumnFilter(column.key)}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredRows.map((row) => (
                <tr
                  key={row.key}
                  className="border-b border-[var(--border)] last:border-b-0"
                >
                  {displayedColumns.map((column) => (
                    <td
                      key={column.key}
                      className="whitespace-nowrap p-3"
                    >
                      {rowDisplayValue(row, column.key)}
                    </td>
                  ))}
                </tr>
              ))}

              {!loadingRecords && filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={displayedColumns.length}
                    className="p-6 text-center text-sm text-[var(--muted)]"
                  >
                    لا توجد إنجازات مطابقة للفلاتر الحالية.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
