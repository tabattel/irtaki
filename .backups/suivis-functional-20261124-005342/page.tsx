"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { BackCloseNav } from "@/components/layout/back-close-nav";
import {
  readMushafActionJournal,
  MUSHAF_ACTION_JOURNAL_CHANGE_EVENT,
  type MushafActionJournalEvent,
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
  riwayaId?: number | null;
  riwayaShortName?: string | null;
  riwayaFullName?: string | null;
  tariqId?: number | null;
  tariqName?: string | null;
  wajhId?: number | null;
  wajhName?: string | null;
};

type QuranCatalogAyah = {
  number: number;
  surahNumber: number;
  pageNumber: number;
  juz: number;
  hizb: number;
};

type SurahOption = {
  number: number;
  name: string;
};

type AyahBoundary = {
  surahNumber: number;
  ayahNumber: number;
};

type RangeKind = "page" | "juz" | "hizb" | "surah";

type FilterKey =
  | "surah"
  | "riwaya"
  | "tariq"
  | "wajh"
  | "nachat"
  | "adaa"
  | "idjraa"
  | "cause";

type UnifiedRow = {
  key: string;
  source: "activity" | "idjraa";
  occurredAt: string;
  startedAt: string | null;
  endedAt: string | null;
  surah: string;
  ayah: string;
  surahNumber: number | null;
  ayahNumber: number | null;
  riwaya: string;
  tariq: string;
  wajh: string;
  nachat: string;
  adaa: string;
  idjraa: string;
  cause: string;
  page: string;
  durationSec: number | null;
};

const ACTIVE_LEARNER_KEY = "irtaki.activeLearnerId";
const ACTIVE_LEARNER_EVENT = "irtaki:active-learner-changed";

const FILTER_LABELS: Record<FilterKey, string> = {
  surah: "السورة",
  riwaya: "الرواية",
  tariq: "الطريق",
  wajh: "الوجه",
  nachat: "النشاط",
  adaa: "الأداء",
  idjraa: "إجراء المصحف",
  cause: "السبب",
};

const COLUMN_LABELS: Record<keyof UnifiedRow, string> = {
  key: "المعرّف",
  source: "المصدر",
  occurredAt: "التاريخ والوقت",
  startedAt: "البداية",
  endedAt: "النهاية",
  surah: "السورة",
  ayah: "الآية / المرجع",
  surahNumber: "رقم السورة",
  ayahNumber: "رقم الآية",
  riwaya: "الرواية",
  tariq: "الطريق",
  wajh: "الوجه",
  nachat: "النشاط",
  adaa: "الأداء",
  idjraa: "الإجراء",
  cause: "السبب",
  page: "الصفحة",
  durationSec: "المدة",
};

const DEFAULT_COLUMNS: (keyof UnifiedRow)[] = [
  "occurredAt",
  "startedAt",
  "endedAt",
  "riwaya",
  "tariq",
  "nachat",
  "adaa",
  "surah",
  "ayah",
  "page",
  "idjraa",
  "cause",
  "durationSec",
];

function display(value: unknown): string {
  return value === null || value === undefined || value === ""
    ? "—"
    : String(value);
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("fr-FR", {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(date);
}

function dateInputValue(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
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

function adaaLabel(value: string | null | undefined): string {
  if (value === "silence" || value === "samet") return "صامت";
  if (value === "tarteel1") return "ترتيل سريع";
  if (value === "tarteel2") return "ترتيل محكم";
  return display(value);
}

function actionLabel(value: string): string {
  const labels: Record<string, string> = {
    color: "تلوين",
    highlight: "تظليل",
    underline: "تسطير",
    comment: "تعليق",
  };
  return labels[value] ?? value;
}

function parseReference(reference: string): {
  surah: number | null;
  ayah: number | null;
} {
  const match = /^(\d{1,3}):(\d{1,3})$/.exec(reference);
  if (!match) return { surah: null, ayah: null };

  const surah = Number(match[1]);
  const ayah = Number(match[2]);

  if (surah < 1 || surah > 114 || ayah < 1) {
    return { surah: null, ayah: null };
  }

  return { surah, ayah };
}

function activityRows(records: ActivityRecord[]): UnifiedRow[] {
  return records.map((record, index) => ({
    key: `activity:${record.activityId}:${record.ayahId}:${index}`,
    source: "activity",
    occurredAt: record.occurredAt,
    startedAt: record.startedAt ?? null,
    endedAt: record.endedAt ?? null,
    surah: record.surahNumber ? `سورة ${record.surahNumber}` : "—",
    ayah: record.ayahNumber ? String(record.ayahNumber) : "—",
    surahNumber: record.surahNumber ?? null,
    ayahNumber: record.ayahNumber ?? null,
    riwaya: record.riwayaShortName ?? record.riwayaFullName ?? "—",
    tariq: record.tariqName ?? "—",
    wajh: record.wajhName ?? "—",
    nachat: display(record.nachat ?? record.action),
    adaa: adaaLabel(record.adaa),
    idjraa: "—",
    cause: "—",
    page: record.pageNumber ? String(record.pageNumber) : "—",
    durationSec: record.durationSec ?? null,
  }));
}

function journalRows(
  events: MushafActionJournalEvent[],
): UnifiedRow[] {
  return events
    .filter((event) =>
      ["color", "highlight", "underline", "comment"].includes(event.action),
    )
    .map((event, index) => {
      const reference = event.references?.[0] ?? "—";
      const parsed = parseReference(reference);
      const cause =
        event.causeLabel ??
        (event.action === "underline" ? event.details ?? "" : "");

      return {
        key: `idjraa:${event.id}:${index}`,
        source: "idjraa",
        occurredAt: event.occurredAt,
        startedAt: null,
        endedAt: null,
        surah: parsed.surah ? `سورة ${parsed.surah}` : "—",
        ayah: parsed.ayah ? String(parsed.ayah) : reference,
        surahNumber: parsed.surah,
        ayahNumber: parsed.ayah,
        riwaya: "—",
        tariq: "—",
        wajh: "—",
        nachat: "—",
        adaa: "—",
        idjraa: actionLabel(event.action),
        cause: cause || "—",
        page: "—",
        durationSec: null,
      };
    });
}

function FilterGroup({
  filterKey,
  values,
  selected,
  onChange,
}: {
  filterKey: FilterKey;
  values: string[];
  selected: string[];
  onChange: (key: FilterKey, value: string, checked: boolean) => void;
}) {
  if (values.length === 0) return null;

  const allSelected = values.every((value) => selected.includes(value));

  return (
    <fieldset className="min-w-0 rounded-lg border border-[var(--jannah-border)] p-3">
      <legend className="px-1 text-sm font-semibold">
        {FILTER_LABELS[filterKey]}
      </legend>
      <label className="mb-2 flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          checked={allSelected}
          onChange={(event) => {
            for (const value of values) {
              onChange(filterKey, value, event.target.checked);
            }
          }}
        />
        تحديد الكل
      </label>
      <div className="flex max-h-40 flex-col gap-2 overflow-y-auto">
        {values.map((value) => (
          <label key={value} className="flex items-start gap-2 text-sm">
            <input
              type="checkbox"
              checked={selected.includes(value)}
              onChange={(event) =>
                onChange(filterKey, value, event.target.checked)
              }
            />
            <span className="break-all">{value}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export default function SuivisPage() {
  const [learners, setLearners] = useState<Learner[]>([]);
  const [learnerId, setLearnerId] = useState("");
  const [records, setRecords] = useState<ActivityRecord[]>([]);
  const [recordsLearnerId, setRecordsLearnerId] = useState("");
  const [journal, setJournal] = useState<MushafActionJournalEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState<Record<FilterKey, string[]>>({
    surah: [],
    riwaya: [],
    tariq: [],
    wajh: [],
    nachat: [],
    adaa: [],
    idjraa: [],
    cause: [],
  });
  const [columns, setColumns] =
    useState<(keyof UnifiedRow)[]>(DEFAULT_COLUMNS);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [quranCatalog, setQuranCatalog] = useState<QuranCatalogAyah[]>([]);
  const [surahOptions, setSurahOptions] = useState<SurahOption[]>([]);
  const [rangeKind, setRangeKind] = useState<RangeKind>("page");
  const [rangeValue, setRangeValue] = useState("");
  const [catalogError, setCatalogError] = useState("");

  const loadJournal = useCallback(() => {
    setJournal(readMushafActionJournal());
  }, []);

  const { rangeStart, rangeEnd } = useMemo(() => {
    if (!rangeValue || quranCatalog.length === 0) {
      return {
        rangeStart: null as AyahBoundary | null,
        rangeEnd: null as AyahBoundary | null,
      };
    }

    const selectedNumber = Number(rangeValue);

    const matchingAyahs = quranCatalog
      .filter((ayah) => {
        if (rangeKind === "page") return ayah.pageNumber === selectedNumber;
        if (rangeKind === "juz") return ayah.juz === selectedNumber;
        if (rangeKind === "hizb") return ayah.hizb === selectedNumber;
        if (rangeKind === "surah") return ayah.surahNumber === selectedNumber;
        return false;
      })
      .sort(
        (a, b) =>
          a.surahNumber - b.surahNumber || a.number - b.number,
      );

    const first = matchingAyahs[0];
    const last = matchingAyahs[matchingAyahs.length - 1];

    return {
      rangeStart: first
        ? { surahNumber: first.surahNumber, ayahNumber: first.number }
        : null,
      rangeEnd: last
        ? { surahNumber: last.surahNumber, ayahNumber: last.number }
        : null,
    };
  }, [quranCatalog, rangeKind, rangeValue]);

  useEffect(() => {
    let cancelled = false;

    async function loadQuranCatalog() {
      try {
        const [ayahResponse, surahResponse] = await Promise.all([
          fetch("/api/ayahs/catalog", {
            credentials: "same-origin",
            cache: "no-store",
          }),
          fetch("/api/surahs", {
            credentials: "same-origin",
            cache: "no-store",
          }),
        ]);

        if (!ayahResponse.ok) {
          throw new Error(
            `تعذر تحميل فهرس الآيات (${ayahResponse.status}).`,
          );
        }

        if (!surahResponse.ok) {
          throw new Error(
            `تعذر تحميل قائمة السور (${surahResponse.status}).`,
          );
        }

        const [ayahPayload, surahPayload]: [
          { data?: unknown },
          { data?: unknown },
        ] = await Promise.all([
          ayahResponse.json(),
          surahResponse.json(),
        ]);

        if (!Array.isArray(ayahPayload.data)) {
          throw new Error("بيانات فهرس الآيات غير صالحة.");
        }

        if (!Array.isArray(surahPayload.data)) {
          throw new Error("بيانات قائمة السور غير صالحة.");
        }

        const catalog = ayahPayload.data.filter(
          (item): item is QuranCatalogAyah =>
            typeof item === "object" &&
            item !== null &&
            Number.isInteger(item.number) &&
            Number.isInteger(item.surahNumber) &&
            Number.isInteger(item.pageNumber) &&
            Number.isInteger(item.juz) &&
            Number.isInteger(item.hizb),
        );

        const surahs = surahPayload.data.filter(
          (item): item is SurahOption =>
            typeof item === "object" &&
            item !== null &&
            Number.isInteger(item.number) &&
            typeof item.name === "string",
        );

        if (catalog.length === 0) {
          throw new Error("فهرس الآيات فارغ أو غير صالح.");
        }

        if (surahs.length === 0) {
          throw new Error("قائمة السور فارغة أو غير صالحة.");
        }

        if (cancelled) return;

        setQuranCatalog(catalog);
        setSurahOptions(surahs);
        setCatalogError("");
      } catch (cause) {
        if (cancelled) return;

        setQuranCatalog([]);
        setSurahOptions([]);
        setCatalogError(
          cause instanceof Error
            ? cause.message
            : "تعذر تحميل البيانات القرآنية.",
        );
      }
    }

    void loadQuranCatalog();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadLearners() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch("/api/history", {
          credentials: "same-origin",
          cache: "no-store",
        });

        if (response.status === 401) {
          throw new Error("يجب تسجيل الدخول لعرض الإنجازات.");
        }
        if (!response.ok) {
          throw new Error(`تعذر تحميل الحسابات (${response.status}).`);
        }

        const data = (await response.json()) as {
          learners?: Learner[];
        };
        const available = Array.isArray(data.learners) ? data.learners : [];

        if (cancelled) return;

        setLearners(available);

        const stored =
          window.localStorage.getItem(ACTIVE_LEARNER_KEY) ?? "";
        const chosen =
          available.find((item) => item.id === stored)?.id ??
          available[0]?.id ??
          "";

        setLearnerId(chosen);
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "حدث خطأ غير متوقع.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadLearners();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!learnerId) return;

    let cancelled = false;

    async function loadRecords() {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/history?learnerId=${encodeURIComponent(learnerId)}`,
          {
            credentials: "same-origin",
            cache: "no-store",
          },
        );

        if (!response.ok) {
          throw new Error(`تعذر تحميل السجل (${response.status}).`);
        }

        const data = (await response.json()) as {
          records?: ActivityRecord[];
        };

        if (!cancelled) {
          setRecords(Array.isArray(data.records) ? data.records : []);
          setRecordsLearnerId(learnerId);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "حدث خطأ غير متوقع.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadRecords();
    return () => {
      cancelled = true;
    };
  }, [learnerId]);

  useEffect(() => {
    const journalLoadTimer = window.setTimeout(loadJournal, 0);

    const onStorage = (event: StorageEvent) => {
      if (
        event.key === "irtaki.mushaf.action-journal.v1" ||
        event.key === null
      ) {
        loadJournal();
      }
    };

    const onLearnerChanged = () => {
      const stored = window.localStorage.getItem(ACTIVE_LEARNER_KEY) ?? "";
      if (stored && learners.some((learner) => learner.id === stored)) {
        setLearnerId(stored);
      }
    };

    window.addEventListener("storage", onStorage);
    window.addEventListener(MUSHAF_ACTION_JOURNAL_CHANGE_EVENT, loadJournal);
    window.addEventListener(ACTIVE_LEARNER_EVENT, onLearnerChanged);

    return () => {
      window.clearTimeout(journalLoadTimer);
      window.removeEventListener("storage", onStorage);
      window.removeEventListener(
        MUSHAF_ACTION_JOURNAL_CHANGE_EVENT,
        loadJournal,
      );
      window.removeEventListener(ACTIVE_LEARNER_EVENT, onLearnerChanged);
    };
  }, [loadJournal, learners]);

  const rows = useMemo(() => {
    const activity =
      recordsLearnerId === learnerId ? activityRows(records) : [];
    const selectedJournal = journal.filter(
      (event) => !event.learnerId || event.learnerId === learnerId,
    );
    return [...activity, ...journalRows(selectedJournal)].sort(
      (a, b) =>
        new Date(b.occurredAt).getTime() -
        new Date(a.occurredAt).getTime(),
    );
  }, [records, recordsLearnerId, journal, learnerId]);

  const options = useMemo<Record<FilterKey, string[]>>(() => {
    const unique = (values: string[]) =>
      [...new Set(values.filter((value) => value && value !== "—"))].sort(
        (a, b) => a.localeCompare(b, "ar"),
      );

    return {
      surah: unique(rows.map((row) => row.surah)),
      riwaya: unique(rows.map((row) => row.riwaya)),
      tariq: unique(rows.map((row) => row.tariq)),
      wajh: unique(rows.map((row) => row.wajh)),
      nachat: unique(rows.map((row) => row.nachat)),
      adaa: unique(rows.map((row) => row.adaa)),
      idjraa: unique(rows.map((row) => row.idjraa)),
      cause: unique(rows.map((row) => row.cause)),
    };
  }, [rows]);

  const toggleFilter = useCallback(
    (key: FilterKey, value: string, checked: boolean) => {
      setFilters((current) => {
        const values = current[key];
        return {
          ...current,
          [key]: checked
            ? values.includes(value)
              ? values
              : [...values, value]
            : values.filter((item) => item !== value),
        };
      });
    },
    [],
  );

  const filteredRows = useMemo(() => {
    return rows.filter((row) => {
      for (const key of Object.keys(filters) as FilterKey[]) {
        const selected = filters[key];
        if (selected.length === 0) continue;

        const value = row[key];
        if (!selected.includes(value)) return false;
      }

      const date = dateInputValue(row.occurredAt);
      if (dateFrom && date < dateFrom) return false;
      if (dateTo && date > dateTo) return false;

      if (rangeValue && (!rangeStart || !rangeEnd)) return false;
      if (rangeStart || rangeEnd) {
        if (
          row.surahNumber === null ||
          row.ayahNumber === null ||
          !rangeStart ||
          !rangeEnd
        ) {
          return false;
        }

        const rowPosition = [row.surahNumber, row.ayahNumber] as const;
        const startPosition = [
          rangeStart.surahNumber,
          rangeStart.ayahNumber,
        ] as const;
        const endPosition = [
          rangeEnd.surahNumber,
          rangeEnd.ayahNumber,
        ] as const;

        const beforeStart =
          rowPosition[0] < startPosition[0] ||
          (rowPosition[0] === startPosition[0] &&
            rowPosition[1] < startPosition[1]);

        const afterEnd =
          rowPosition[0] > endPosition[0] ||
          (rowPosition[0] === endPosition[0] &&
            rowPosition[1] > endPosition[1]);

        if (beforeStart || afterEnd) return false;
      }

      return true;
    });
  }, [rows, filters, dateFrom, dateTo, rangeStart, rangeEnd, rangeValue]);

  const rangeOptions = useMemo(() => {
    if (rangeKind === "surah") {
      return surahOptions.map((surah) => ({
        value: String(surah.number),
        label: `${surah.number} - ${surah.name}`,
      }));
    }

    const values = quranCatalog.map((ayah) =>
      rangeKind === "page"
        ? ayah.pageNumber
        : rangeKind === "juz"
          ? ayah.juz
          : ayah.hizb,
    );

    return [...new Set(values)]
      .sort((a, b) => a - b)
      .map((value) => ({
        value: String(value),
        label: String(value),
      }));
  }, [rangeKind, quranCatalog, surahOptions]);

  function formatBoundary(boundary: AyahBoundary | null): string {
    if (!boundary) return "—";
    const surah = surahOptions.find(
      (item) => item.number === boundary.surahNumber,
    );
    return `${surah?.name ?? boundary.surahNumber} : ${boundary.ayahNumber}`;
  }

  function toggleColumn(column: keyof UnifiedRow, checked: boolean) {
    setColumns((current) =>
      checked
        ? current.includes(column)
          ? current
          : [...current, column]
        : current.filter((item) => item !== column),
    );
  }

  function cellValue(row: UnifiedRow, column: keyof UnifiedRow): string {
    if (column === "occurredAt") return formatDate(row.occurredAt);
    if (column === "startedAt") return formatDate(row.startedAt);
    if (column === "endedAt") return formatDate(row.endedAt);
    if (column === "durationSec") return formatDuration(row.durationSec);
    if (column === "source") {
      return row.source === "activity" ? "النشاط" : "Idjraa";
    }
    return display(row[column]);
  }

  return (
    <main className="mx-auto w-full max-w-7xl space-y-6 px-3 py-5 sm:px-6">
      <BackCloseNav />

      <header className="space-y-2">
        <h1 className="text-2xl font-bold">إنجازاتي</h1>
        <p className="text-sm text-[var(--jannah-muted)]">
          سجل الأنشطة وإجراءات المصحف للحساب الحالي.
        </p>
      </header>


      {error && (
        <p role="alert" className="rounded-lg border border-red-500/40 p-3 text-sm text-red-600">
          {error}
        </p>
      )}

      {loading && <p className="text-sm">جارٍ تحميل البيانات...</p>}

      <section className="space-y-3 rounded-xl border border-[var(--jannah-border)] p-4">
        <h2 className="font-semibold">الفلاتر</h2>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm">
            من تاريخ
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-[var(--jannah-border)] bg-transparent p-2"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
            />
          </label>
          <label className="text-sm">
            إلى تاريخ
            <input
              type="date"
              className="mt-1 w-full rounded-lg border border-[var(--jannah-border)] bg-transparent p-2"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
            />
          </label>
          <label className="text-sm">
            نوع النطاق القرآني
            <select
              className="mt-1 w-full rounded-lg border border-[var(--jannah-border)] bg-transparent p-2"
              value={rangeKind}
              onChange={(event) => {
                setRangeKind(event.target.value as RangeKind);
                setRangeValue("");
              }}
            >
              <option value="page">الصفحة</option>
              <option value="juz">الجزء</option>
              <option value="hizb">الحزب</option>
              <option value="surah">السورة</option>
            </select>
          </label>
          <label className="text-sm">
            الاختيار
            <select
              className="mt-1 w-full rounded-lg border border-[var(--jannah-border)] bg-transparent p-2"
              value={rangeValue}
              onChange={(event) => setRangeValue(event.target.value)}
              disabled={quranCatalog.length === 0}
            >
              <option value="">الكل</option>
              {rangeOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="rounded-lg border border-[var(--jannah-border)] p-3 text-sm">
          <p className="font-semibold">حدود النطاق القرآني المحدد</p>
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
            <p>البداية: {formatBoundary(rangeStart)}</p>
            <p>النهاية: {formatBoundary(rangeEnd)}</p>
          </div>
          {catalogError && (
            <p role="alert" className="mt-2 text-red-600">
              {catalogError}
            </p>
          )}
          {!catalogError && quranCatalog.length === 0 && (
            <p className="mt-2 text-[var(--jannah-muted)]">
              جارٍ تحميل فهرس القرآن...
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(Object.keys(FILTER_LABELS) as FilterKey[]).map((key) => (
            <FilterGroup
              key={key}
              filterKey={key}
              values={options[key]}
              selected={filters[key]}
              onChange={toggleFilter}
            />
          ))}
        </div>

        <button
          type="button"
          className="rounded-lg border border-[var(--jannah-border)] px-4 py-2 text-sm"
          onClick={() => {
            setFilters({
              surah: [],
              riwaya: [],
              tariq: [],
              wajh: [],
              nachat: [],
              adaa: [],
              idjraa: [],
              cause: [],
            });
            setDateFrom("");
            setDateTo("");
            setRangeKind("page");
            setRangeValue("");
          }}
        >
          إعادة ضبط الفلاتر
        </button>
      </section>

      <section className="space-y-3 rounded-xl border border-[var(--jannah-border)] p-4">
        <h2 className="font-semibold">الأعمدة الظاهرة</h2>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {(Object.keys(COLUMN_LABELS) as (keyof UnifiedRow)[]).map(
            (column) => (
              <label key={column} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={columns.includes(column)}
                  onChange={(event) =>
                    toggleColumn(column, event.target.checked)
                  }
                />
                {COLUMN_LABELS[column]}
              </label>
            ),
          )}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">سجل الإنجازات</h2>
          <span className="text-sm text-[var(--jannah-muted)]">
            {filteredRows.length} سجل
          </span>
        </div>

        <div className="overflow-x-auto rounded-xl border border-[var(--jannah-border)]">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr>
                {columns.map((column) => (
                  <th
                    key={column}
                    className="whitespace-nowrap border-b border-[var(--jannah-border)] p-3 text-right font-semibold"
                  >
                    {COLUMN_LABELS[column]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.map((row) => (
                <tr key={row.key}>
                  {columns.map((column) => (
                    <td
                      key={column}
                      className="whitespace-nowrap border-b border-[var(--jannah-border)]/60 p-3"
                    >
                      {cellValue(row, column)}
                    </td>
                  ))}
                </tr>
              ))}
              {!loading && filteredRows.length === 0 && (
                <tr>
                  <td
                    colSpan={Math.max(columns.length, 1)}
                    className="p-6 text-center text-[var(--jannah-muted)]"
                  >
                    لا توجد سجلات مطابقة للفلاتر الحالية.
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
