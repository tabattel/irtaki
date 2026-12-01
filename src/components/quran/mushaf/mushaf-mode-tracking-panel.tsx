"use client";

import { useEffect, useState } from "react";

type Props = {
  mode: string;
  riwayaId: number;
  getLearnerId: () => string | null;
  startSurah: string;
  startAyah: string;
  endSurah: string;
  endAyah: string;
};

type TrackingRecord = {
  id: string;
  startedAt: string;
  durationSec: number | null;
  rangeStartSurah: number | null;
  rangeStartAyah: number | null;
  rangeEndSurah: number | null;
  rangeEndAyah: number | null;
  riwayaId: number | null;
  tariqId: number | null;
  wajhId: number | null;
  action: string;
  nachat: string | null;
  adaa: string | null;
  tikrar: number | null;
};

type TariqOption = {
  id: number;
  name: string;
};

const ADAA_LABELS: Record<string, string> = {
  tarteel1: "ترتيل سريع",
  tarteel2: "ترتيل محكم",
  silence: "صامت",
  silent: "صامت",
};

const ACTIVITY_LABELS: Record<string, string> = {
  read: "قراءة",
  qiraa: "القراءة",
  listen: "استماع",
  recite: "تلاوة",
  talkin: "تلقين",
  memorize: "حفظ",
  tathbit: "تثبيت",
  revise: "مراجعة",
  tadabbur: "تدبر",
  khatma: "ختمة",
  tahajjud: "تهجد",
};

const LEGACY_ADAA_VALUES_IN_NACHAT = new Set([
  "tarteel1",
  "tarteel2",
  "silent",
  "silence",
]);

function getActivityLabel(
  nachat: string | null,
  action: string,
): string {
  const activity =
    nachat && !LEGACY_ADAA_VALUES_IN_NACHAT.has(nachat)
      ? nachat
      : action;

  return activity
    ? ACTIVITY_LABELS[activity] ?? activity
    : "—";
}

function formatSurahReference(
  surahNumber: number | string | null,
  ayahNumber: number | string | null,
  surahNames: Record<number, string>,
): string {
  const parsedSurahNumber = Number(surahNumber);
  const parsedAyahNumber = Number(ayahNumber);

  if (
    !Number.isInteger(parsedSurahNumber) ||
    parsedSurahNumber < 1 ||
    parsedSurahNumber > 114 ||
    !Number.isInteger(parsedAyahNumber) ||
    parsedAyahNumber < 1
  ) {
    return "—";
  }

  const surahName = surahNames[parsedSurahNumber];

  if (!surahName) return "—";

  return `${surahName} : ${parsedAyahNumber}`;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "short",
    timeStyle: "short",
    hourCycle: "h23",
  }).format(date);
}

function formatDuration(seconds: number | null): string {
  if (
    typeof seconds !== "number" ||
    !Number.isSafeInteger(seconds) ||
    seconds < 0
  ) {
    return "—";
  }

  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(remainingSeconds).padStart(2, "0"),
  ].join(":");
}

export function MushafModeTrackingPanel({
  mode,
  riwayaId,
  getLearnerId,
  startSurah,
  startAyah,
  endSurah,
  endAyah,
}: Props) {
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [records, setRecords] = useState<TrackingRecord[]>([]);
  const [turuq, setTuruq] = useState<TariqOption[]>([]);
  const [selectedTariqId, setSelectedTariqId] = useState("");
  const [adaa, setAdaa] = useState("silence");
  const [tikrar, setTikrar] = useState("1");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [surahNames, setSurahNames] = useState<Record<number, string>>({});
  const [riwayaName, setRiwayaName] = useState("");

  // Charger les noms officiels des sourates.
  useEffect(() => {
    let cancelled = false;

    async function loadSurahNames() {
      try {
        const response = await fetch("/api/surahs", {
          cache: "force-cache",
        });

        if (!response.ok) {
          throw new Error("SURAH_NAMES_LOAD_FAILED");
        }

        const payload: unknown = await response.json();

        if (
          typeof payload !== "object" ||
          payload === null ||
          !("data" in payload) ||
          !Array.isArray(payload.data)
        ) {
          throw new Error("INVALID_SURAH_RESPONSE");
        }

        const names: Record<number, string> = {};

        for (const value of payload.data) {
          if (typeof value !== "object" || value === null) continue;

          const row = value as Record<string, unknown>;

          if (
            typeof row.number !== "number" ||
            !Number.isInteger(row.number) ||
            row.number < 1 ||
            row.number > 114 ||
            typeof row.name !== "string"
          ) {
            continue;
          }

          const name = row.name
            .trim()
            .replace(/^سورة\s*/u, "")
            .trim();

          if (name) {
            names[row.number] = name;
          }
        }

        if (!cancelled) {
          setSurahNames(names);
        }
      } catch {
        if (!cancelled) {
          setSurahNames({});
        }
      }
    }

    void loadSurahNames();

    return () => {
      cancelled = true;
    };
  }, []);

  // Charger le nom complet de la riwaya sélectionnée.
  useEffect(() => {
    let cancelled = false;

    async function loadRiwayaName() {
      setRiwayaName("");

      try {
        const response = await fetch(
          `/api/riwayat/${riwayaId}`,
          { cache: "no-store" },
        );

        if (!response.ok) {
          throw new Error("RIWAYA_LOAD_FAILED");
        }

        const payload: unknown = await response.json();

        if (
          typeof payload !== "object" ||
          payload === null ||
          !("data" in payload) ||
          typeof payload.data !== "object" ||
          payload.data === null
        ) {
          throw new Error("INVALID_RIWAYA_RESPONSE");
        }

        const data = payload.data as Record<string, unknown>;

        const name =
          typeof data.fullName === "string" && data.fullName.trim()
            ? data.fullName.trim()
            : typeof data.shortName === "string" &&
                data.shortName.trim()
              ? data.shortName.trim()
              : "";

        if (!name) {
          throw new Error("RIWAYA_NAME_MISSING");
        }

        if (!cancelled) {
          setRiwayaName(name);
        }
      } catch {
        if (!cancelled) {
          setRiwayaName("");
        }
      }
    }

    void loadRiwayaName();

    return () => {
      cancelled = true;
    };
  }, [riwayaId]);

  useEffect(() => {
    const onTrackingChanged = (event: Event) => {
      const detail = (event as CustomEvent<{ mode?: string }>).detail;
      if (!detail?.mode || detail.mode === mode) {
        setRefreshVersion((value) => value + 1);
      }
    };

    window.addEventListener(
      "irtaki:mushaf-tracking-changed",
      onTrackingChanged,
    );
    return () =>
      window.removeEventListener(
        "irtaki:mushaf-tracking-changed",
        onTrackingChanged,
      );
  }, [mode]);

  useEffect(() => {
    const refreshLearner = () => {
      try {
        setLearnerId(getLearnerId());
      } catch {
        setLearnerId(null);
      }
    };

    refreshLearner();

    window.addEventListener("irtaki:active-learner-changed", refreshLearner);
    window.addEventListener("storage", refreshLearner);

    return () => {
      window.removeEventListener(
        "irtaki:active-learner-changed",
        refreshLearner,
      );
      window.removeEventListener("storage", refreshLearner);
    };
  }, [getLearnerId]);

  useEffect(() => {
    let cancelled = false;

    async function loadTracking() {
      if (!learnerId) {
        setRecords([]);
        setTuruq([]);
        return;
      }

      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams({
          learnerId,
          mode,
          riwayaId: String(riwayaId),
        });

        const response = await fetch(
          `/api/learning/activities?${params.toString()}`,
          { cache: "no-store" },
        );

        if (!response.ok) {
          throw new Error("تعذر تحميل جدول المتابعة");
        }

        const data = await response.json();

        if (!cancelled) {
          setRecords(Array.isArray(data.records) ? data.records : []);
          setTuruq(Array.isArray(data.turuq) ? data.turuq : []);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "تعذر تحميل جدول المتابعة",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadTracking();

    return () => {
      cancelled = true;
    };
  }, [learnerId, mode, riwayaId, refreshVersion]);

  async function saveTracking() {
    if (!learnerId) {
      setError("اختر المستخدم الحالي أولاً");
      return;
    }

    const startS = Number(startSurah);
    const startA = Number(startAyah);
    const endS = Number(endSurah);
    const endA = Number(endAyah);
    const repeatCount = Number(tikrar);

    const validStart =
      Number.isInteger(startS) &&
      Number.isInteger(startA) &&
      startS >= 1 &&
      startS <= 114 &&
      startA >= 1;

    const validEnd =
      Number.isInteger(endS) &&
      Number.isInteger(endA) &&
      endS >= 1 &&
      endS <= 114 &&
      endA >= 1;

    if (
      !validStart ||
      !validEnd ||
      startS > endS ||
      (startS === endS && startA > endA)
    ) {
      setError("تحقق من سورة وآية البداية والنهاية");
      return;
    }

    if (
      !Number.isInteger(repeatCount) ||
      repeatCount < 1 ||
      repeatCount > 99
    ) {
      setError("عدد التكرارات يجب أن يكون بين 1 و99");
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/learning/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          intent: "track-mushaf-range",
          learnerId,
          mode,
          startSurah: startS,
          startAyah: startA,
          endSurah: endS,
          endAyah: endA,
          riwayaId,
          tariqId: selectedTariqId ? Number(selectedTariqId) : null,
          adaa,
          tikrar: repeatCount,
        }),
      });

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof data?.error === "string"
            ? data.error
            : "تعذر تسجيل المتابعة",
        );
      }

      setMessage("تم تسجيل المتابعة");
      setRefreshVersion((value) => value + 1);
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "تعذر تسجيل المتابعة",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      dir="rtl"
      data-mushaf-mode-tracking={mode}
      aria-label="متابعة النشاط الحالي"
      className="flex w-full min-w-0 flex-col gap-3 border-t border-[var(--border)] pt-3"
    >
      <h3 className="text-center text-sm font-semibold">
        جدول متابعة هذا النشاط
      </h3>

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <label className="flex flex-col gap-1 text-xs">
          الأداء
          <select
            value={adaa}
            onChange={(event) => setAdaa(event.target.value)}
            className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
          >
            <option value="tarteel1">ترتيل سريع</option>
            <option value="tarteel2">ترتيل محكم</option>
            <option value="silence">صامت</option>
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs">
          الطريق
          <select
            value={selectedTariqId}
            onChange={(event) => setSelectedTariqId(event.target.value)}
            className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
          >
            <option value="">بدون تحديد الطريق</option>
            {turuq.map((tariq) => (
              <option key={tariq.id} value={String(tariq.id)}>
                {tariq.name} (#{tariq.id})
              </option>
            ))}
          </select>
        </label>

        <label className="flex flex-col gap-1 text-xs">
          التكرار (Tikrar)
          <input
            type="number"
            min="1"
            max="99"
            value={tikrar}
            onChange={(event) => setTikrar(event.target.value)}
            className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
          />
        </label>
      </div>

      <div className="rounded-lg border border-[var(--border)] p-2 text-center text-xs">
        <div>
          البداية: {formatSurahReference(startSurah, startAyah, surahNames)}
        </div>
        <div>
          النهاية: {formatSurahReference(endSurah, endAyah, surahNames)}
        </div>
        <div>الرواية: {riwayaName || "—"}</div>
      </div>

      <button
        type="button"
        onClick={() => void saveTracking()}
        disabled={busy || loading || !learnerId}
        className="w-full rounded-lg border bg-[var(--foreground)] px-4 py-3 text-sm font-semibold text-[var(--background)] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? "جارٍ التسجيل…" : "إضافة التحديد إلى جدول المتابعة"}
      </button>

      {error && (
        <p role="alert" className="text-center text-xs text-red-600">
          {error}
        </p>
      )}

      {message && (
        <p role="status" className="text-center text-xs">
          {message}
        </p>
      )}

      {!learnerId && (
        <p className="text-center text-xs text-[var(--muted)]">
          اختر المستخدم الحالي لعرض المتابعة
        </p>
      )}

      <div className="w-full overflow-x-auto rounded-lg border border-[var(--border)]">
        <table className="w-full min-w-[760px] border-collapse text-center text-xs">
          <thead>
            <tr className="border-b border-[var(--border)]">
              <th className="p-2">التاريخ والوقت</th>
              <th className="p-2">النشاط</th>
              <th className="p-2">البداية</th>
              <th className="p-2">النهاية</th>
              <th className="p-2">الرواية</th>
              <th className="p-2">الطريق</th>
              <th className="p-2">الوجه</th>
              <th className="p-2">الأداء</th>
              <th className="p-2">المدة</th>
            </tr>
          </thead>

          <tbody>
            {records.map((record) => {
              const tariq = turuq.find(
                (item) => item.id === record.tariqId,
              );

              return (
                <tr
                  key={record.id}
                  className="border-b border-[var(--border)] last:border-0"
                >
                  <td className="whitespace-nowrap p-2">
                    {formatDate(record.startedAt)}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {getActivityLabel(record.nachat, record.action)}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {formatSurahReference(
                      record.rangeStartSurah,
                      record.rangeStartAyah,
                      surahNames,
                    )}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {formatSurahReference(
                      record.rangeEndSurah,
                      record.rangeEndAyah,
                      surahNames,
                    )}
                  </td>
                  <td className="p-2">
                    {record.riwayaId === riwayaId && riwayaName
                      ? riwayaName
                      : "—"}
                  </td>
                  <td className="p-2">
                    {tariq?.name ??
                      (record.tariqId ? `#${record.tariqId}` : "—")}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {record.wajhId !== null && record.wajhId !== undefined
                      ? `#${record.wajhId}`
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {record.adaa
                      ? ADAA_LABELS[record.adaa] ?? record.adaa
                      : "—"}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {formatDuration(record.durationSec)}
                  </td>
                </tr>
              );
            })}

            {!loading && records.length === 0 && (
              <tr>
                <td
                  colSpan={9}
                  className="p-4 text-center text-[var(--muted)]"
                >
                  لا توجد تسجيلات لهذا النشاط بعد
                </td>
              </tr>
            )}

            {loading && (
              <tr>
                <td colSpan={9} className="p-4 text-center">
                  جارٍ تحميل المتابعة…
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
