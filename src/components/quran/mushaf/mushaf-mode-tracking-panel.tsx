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
  rangeStartSurah: number | null;
  rangeStartAyah: number | null;
  rangeEndSurah: number | null;
  rangeEndAyah: number | null;
  riwayaId: number | null;
  tariqId: number | null;
  nachat: string | null;
  tikrar: number | null;
};

type TariqOption = {
  id: number;
  name: string;
};

const NACHAT_LABELS: Record<string, string> = {
  tarteel1: "ترتيل ١",
  tarteel2: "ترتيل ٢",
  silent: "صامت",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";

  return new Intl.DateTimeFormat("ar-DZ", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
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
  const [nachat, setNachat] = useState("silent");
  const [tikrar, setTikrar] = useState("1");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [refreshVersion, setRefreshVersion] = useState(0);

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
          nachat,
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
          النشاط
          <select
            value={nachat}
            onChange={(event) => setNachat(event.target.value)}
            className="min-h-10 rounded-lg border border-[var(--border)] bg-[var(--background)] px-2"
          >
            <option value="tarteel1">ترتيل ١</option>
            <option value="tarteel2">ترتيل ٢</option>
            <option value="silent">صامت</option>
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
          البداية: {startSurah || "—"} : {startAyah || "—"}
        </div>
        <div>
          النهاية: {endSurah || "—"} : {endAyah || "—"}
        </div>
        <div>الرواية: #{riwayaId}</div>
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
              <th className="p-2">البداية</th>
              <th className="p-2">النهاية</th>
              <th className="p-2">الرواية</th>
              <th className="p-2">الطريق</th>
              <th className="p-2">النشاط</th>
              <th className="p-2">التكرار</th>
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
                    {record.rangeStartSurah ?? "—"} :{" "}
                    {record.rangeStartAyah ?? "—"}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {record.rangeEndSurah ?? "—"} :{" "}
                    {record.rangeEndAyah ?? "—"}
                  </td>
                  <td className="p-2">
                    {record.riwayaId ? `#${record.riwayaId}` : "—"}
                  </td>
                  <td className="p-2">
                    {tariq?.name ??
                      (record.tariqId ? `#${record.tariqId}` : "—")}
                  </td>
                  <td className="whitespace-nowrap p-2">
                    {record.nachat
                      ? NACHAT_LABELS[record.nachat] ?? record.nachat
                      : "—"}
                  </td>
                  <td className="p-2">{record.tikrar ?? "—"}</td>
                </tr>
              );
            })}

            {!loading && records.length === 0 && (
              <tr>
                <td
                  colSpan={7}
                  className="p-4 text-center text-[var(--muted)]"
                >
                  لا توجد تسجيلات لهذا النشاط بعد
                </td>
              </tr>
            )}

            {loading && (
              <tr>
                <td colSpan={7} className="p-4 text-center">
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
