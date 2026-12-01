"use client";

import { createPortal } from "react-dom";
import { useEffect, useState } from "react";
import { getAyahsBySurah } from "@/lib/api/quran";

import {
  TARIQ_KEY_PREFIX,
  WAJH_KEY_PREFIX,
} from "@/application/recitation/tariq-selection";

type PageAyah = {
  surahNumber: number;
  number: number;
  text: string;
};

type SurahName = {
  number: number;
  name: string;
};

type PreferenceReader = (key: string) => string | null;
type PreferenceWriter = (key: string, value: string) => void;

type Props = {
  mode: string;
  modeLabel: string;
  mushafId: number;
  pageNumber: number;
  pageAyahs: PageAyah[];
  surahNames: SurahName[];
  riwayaId: number;
  getLearnerId: () => string | null;
  readPreference: PreferenceReader;
  writePreference: PreferenceWriter;
};

type SessionStatus = "running" | "paused" | "stopped";

type SilentSession = {
  mode: string;
  modeLabel: string;
  startedAt: string;
  startSurah: number;
  startAyah: number;
  startSurahName?: string;
  startAyahPreview?: string;
  endSurah?: number;
  endAyah?: number;
  endSurahName?: string;
  endAyahPreview?: string;
  elapsedMs: number;
  activeSince: number | null;
  durationMs?: number;
  status: SessionStatus;
};

type TariqOption = {
  id: number;
  name: string;
  riwayaId: number;
};

type WajhOption = {
  id: number;
  name: string;
  isDefault?: boolean;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isTariqOption(value: unknown): value is TariqOption {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    Number.isInteger(value.id) &&
    value.id > 0 &&
    typeof value.name === "string" &&
    typeof value.riwayaId === "number"
  );
}

function isWajhOption(value: unknown): value is WajhOption {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    Number.isInteger(value.id) &&
    value.id > 0 &&
    typeof value.name === "string"
  );
}

function parsePreference(value: string | null): number | null {
  if (!value) return null;

  const parsed = Number(value);

  return Number.isSafeInteger(parsed) && parsed > 0
    ? parsed
    : null;
}

function parseStoredSession(value: string): SilentSession | null {
  try {
    const parsed: unknown = JSON.parse(value);

    if (!isRecord(parsed)) return null;

    const status = parsed.status;

    if (
      typeof parsed.mode !== "string" ||
      typeof parsed.modeLabel !== "string" ||
      typeof parsed.startedAt !== "string" ||
      !Number.isInteger(parsed.startSurah) ||
      !Number.isInteger(parsed.startAyah) ||
      typeof parsed.elapsedMs !== "number" ||
      !Number.isFinite(parsed.elapsedMs) ||
      parsed.elapsedMs < 0 ||
      (status !== "running" &&
        status !== "paused" &&
        status !== "stopped")
    ) {
      return null;
    }

    if (
      parsed.activeSince !== null &&
      (typeof parsed.activeSince !== "number" ||
        !Number.isFinite(parsed.activeSince))
    ) {
      return null;
    }

    return parsed as unknown as SilentSession;
  } catch {
    return null;
  }
}

function getElapsedMs(session: SilentSession, now: number): number {
  if (session.status !== "running" || session.activeSince === null) {
    return session.elapsedMs;
  }

  return (
    session.elapsedMs +
    Math.max(0, now - session.activeSince)
  );
}

function formatDuration(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return [hours, minutes, seconds]
    .map((value) => String(value).padStart(2, "0"))
    .join(":");
}

function readAyahText(ayah: unknown): string {
  if (
    typeof ayah !== "object" ||
    ayah === null ||
    Array.isArray(ayah)
  ) {
    return "";
  }

  const record = ayah as Record<string, unknown>;

  const candidates = [
    record.text,
    record.textUthmani,
    record.uthmaniText,
    record.arabicText,
    record.textArabic,
    record.textWithDiacritics,
    record.content,
  ];

  const value = candidates.find(
    (item): item is string =>
      typeof item === "string" && item.trim().length > 0,
  );

  return value ?? "";
}

function firstFiveWords(text: string): string {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean)
    .slice(0, 5)
    .join(" ");
}

function getSurahName(
  surahNames: SurahName[],
  surahNumber: number,
): string {
  return (
    surahNames.find((item) => item.number === surahNumber)?.name?.trim() ??
    ""
  );
}

function isValidAyahRange(
  startSurah: number,
  startAyah: number,
  endSurah: number,
  endAyah: number,
): boolean {
  const valid =
    Number.isInteger(startSurah) &&
    Number.isInteger(startAyah) &&
    Number.isInteger(endSurah) &&
    Number.isInteger(endAyah) &&
    startSurah >= 1 &&
    startSurah <= 114 &&
    endSurah >= 1 &&
    endSurah <= 114 &&
    startAyah >= 1 &&
    endAyah >= 1;

  if (!valid) return false;

  return (
    startSurah < endSurah ||
    (startSurah === endSurah && startAyah <= endAyah)
  );
}

export function MushafSilentTrackingControl({
  mode,
  modeLabel,
  mushafId,
  pageNumber,
  pageAyahs,
  surahNames,
  riwayaId,
  getLearnerId,
  readPreference,
  writePreference,
}: Props) {
  const learnerId = getLearnerId();

  const storageKey =
    `irtaki.mushaf.silent-session.v1.${mushafId}.${riwayaId}.${learnerId ?? "anonymous"}`;

  const [session, setSession] = useState<SilentSession | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [now, setNow] = useState(0);

  const [startSurah, setStartSurah] = useState("");
  const [startAyah, setStartAyah] = useState("");
  const [endSurah, setEndSurah] = useState("");
  const [endAyah, setEndAyah] = useState("");

  const [riwayaName, setRiwayaName] = useState("");

  const [startSurahName, setStartSurahName] = useState("");
  const [startAyahPreview, setStartAyahPreview] = useState("");
  const [endSurahName, setEndSurahName] = useState("");
  const [endAyahPreview, setEndAyahPreview] = useState("");

  const [turuq, setTuruq] = useState<TariqOption[]>([]);
  const [wujuh, setWujuh] = useState<WajhOption[]>([]);
  const [selectedTariqId, setSelectedTariqId] = useState("");
  const [selectedWajhId, setSelectedWajhId] = useState("");

  const [loadingTuruq, setLoadingTuruq] = useState(false);
  const [loadingWujuh, setLoadingWujuh] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectionError, setSelectionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Recuperer le nom complet de la riwaya.
  useEffect(() => {
    let cancelled = false;

    async function loadRiwayaName() {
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
          setRiwayaName("اسم الرواية غير متاح");
        }
      }
    }

    void loadRiwayaName();

    return () => {
      cancelled = true;
    };
  }, [riwayaId]);


  // Restaurer la session apres le montage React.
  useEffect(() => {
    let cancelled = false;

    const restoreTimer = window.setTimeout(() => {
      if (cancelled) return;

      try {
        const raw = window.sessionStorage.getItem(storageKey);

        if (raw) {
          const restored = parseStoredSession(raw);

          if (restored) {
            setSession(restored);
            setExpanded(true);

            if (restored.status === "stopped") {
              setStartSurah(String(restored.startSurah));
              setStartAyah(String(restored.startAyah));
              setEndSurah(String(restored.endSurah ?? ""));
              setEndAyah(String(restored.endAyah ?? ""));

              setStartSurahName(restored.startSurahName ?? "");
              setStartAyahPreview(restored.startAyahPreview ?? "");
              setEndSurahName(restored.endSurahName ?? "");
              setEndAyahPreview(restored.endAyahPreview ?? "");
            }
          } else {
            window.sessionStorage.removeItem(storageKey);
          }
        }
      } catch {
        // Le Mushaf reste utilisable si le stockage est indisponible.
      }

      if (!cancelled) {
        setSessionReady(true);
      }
    }, 0);

    return () => {
      cancelled = true;
      window.clearTimeout(restoreTimer);
    };
  }, [storageKey]);

  function persistSession(next: SilentSession | null) {
    setSession(next);

    try {
      if (next) {
        window.sessionStorage.setItem(
          storageKey,
          JSON.stringify(next),
        );
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch {
      // La session courante reste utilisable en memoire.
    }
  }

  useEffect(() => {
    if (session?.status !== "running") return;

    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 250);

    return () => window.clearInterval(interval);
  }, [session?.status]);

  const elapsedMs = session
    ? getElapsedMs(session, now)
    : 0;

  const referenceKey = session
    ? `${session.startedAt}:${session.startSurah}:${session.startAyah}:${session.endSurah ?? ""}:${session.endAyah ?? ""}`
    : "";

  const [resolvedReferences, setResolvedReferences] =
    useState<{
      key: string;
      startAyahPreview: string;
      endAyahPreview: string;
    } | null>(null);

  useEffect(() => {
    if (!dialogOpen || session?.status !== "stopped") {
      return;
    }

    const currentSession = session;
    let cancelled = false;

    async function loadReferenceAyahs() {
      try {
        const [startRows, endRows] = await Promise.all([
          currentSession.startAyahPreview
            ? Promise.resolve([])
            : getAyahsBySurah(currentSession.startSurah),

          currentSession.endAyahPreview ||
          currentSession.endSurah == null
            ? Promise.resolve([])
            : getAyahsBySurah(currentSession.endSurah),
        ]);

        const startAyah = startRows.find(
          (ayah) => ayah.number === currentSession.startAyah,
        );

        const endAyah = endRows.find(
          (ayah) => ayah.number === currentSession.endAyah,
        );

        if (cancelled) return;

        setResolvedReferences({
          key: referenceKey,
          startAyahPreview:
            currentSession.startAyahPreview ||
            firstFiveWords(readAyahText(startAyah)),
          endAyahPreview:
            currentSession.endAyahPreview ||
            firstFiveWords(readAyahText(endAyah)),
        });
      } catch (loadError) {
        console.error(
          "[SILENT TRACKING] Impossible de recuperer les ayahs",
          loadError,
        );

        if (!cancelled) {
          setResolvedReferences({
            key: referenceKey,
            startAyahPreview: currentSession.startAyahPreview ?? "",
            endAyahPreview: currentSession.endAyahPreview ?? "",
          });
        }
      }
    }

    void loadReferenceAyahs();

    return () => {
      cancelled = true;
    };
  }, [dialogOpen, session, referenceKey]);

  const displayStartSurahName = session
    ? startSurahName ||
      session.startSurahName ||
      getSurahName(surahNames, session.startSurah)
    : "";

  const displayEndSurahName =
    session?.endSurah != null
      ? endSurahName ||
        session.endSurahName ||
        getSurahName(surahNames, session.endSurah)
      : "";

  const displayStartAyahPreview =
    startAyahPreview ||
    session?.startAyahPreview ||
    (resolvedReferences?.key === referenceKey
      ? resolvedReferences.startAyahPreview
      : "");

  const displayEndAyahPreview =
    endAyahPreview ||
    session?.endAyahPreview ||
    (resolvedReferences?.key === referenceKey
      ? resolvedReferences.endAyahPreview
      : "");

  function handleStartToggle() {
    setError(null);
    setMessage(null);

    if (!session) {
      const currentLearnerId = getLearnerId();

      if (!currentLearnerId) {
        setError("اختر المستخدم الحالي أولاً");
        return;
      }

      const firstAyah = pageAyahs[0];

      if (!firstAyah) {
        setError("تعذر تحديد بداية الصفحة الحالية");
        return;
      }

      const firstSurahName = getSurahName(
        surahNames,
        firstAyah.surahNumber,
      );

      const firstAyahPreview = firstFiveWords(
        readAyahText(firstAyah),
      );

      const timestamp = Date.now();

      const next: SilentSession = {
        mode,
        modeLabel,
        startedAt: new Date(timestamp).toISOString(),
        startSurah: firstAyah.surahNumber,
        startAyah: firstAyah.number,
        startSurahName: firstSurahName,
        startAyahPreview: firstAyahPreview,
        elapsedMs: 0,
        activeSince: timestamp,
        status: "running",
      };

      setStartSurah(String(firstAyah.surahNumber));
      setStartAyah(String(firstAyah.number));
      setStartSurahName(firstSurahName);
      setStartAyahPreview(firstAyahPreview);

      persistSession(next);
      setExpanded(true);
      return;
    }

    if (session.status === "stopped") {
      setDialogOpen(true);
      return;
    }

    if (session.status === "running") {
      const timestamp = Date.now();

      persistSession({
        ...session,
        elapsedMs: getElapsedMs(session, timestamp),
        activeSince: null,
        status: "paused",
      });

      return;
    }

    persistSession({
      ...session,
      activeSince: Date.now(),
      status: "running",
    });
  }

  function handleStop() {
    setError(null);

    if (!session) return;

    if (session.status === "stopped") {
      setDialogOpen(true);
      return;
    }

    const lastAyah = pageAyahs[pageAyahs.length - 1];

    if (!lastAyah) {
      setError("تعذر تحديد نهاية الصفحة الحالية");
      return;
    }

    const lastSurahName = getSurahName(
      surahNames,
      lastAyah.surahNumber,
    );

    const lastAyahPreview = firstFiveWords(
      readAyahText(lastAyah),
    );

    const timestamp = Date.now();
    const duration = getElapsedMs(session, timestamp);

    const stoppedSession: SilentSession = {
      ...session,
      endSurah: lastAyah.surahNumber,
      endAyah: lastAyah.number,
      endSurahName: lastSurahName,
      endAyahPreview: lastAyahPreview,
      elapsedMs: duration,
      durationMs: duration,
      activeSince: null,
      status: "stopped",
    };

    persistSession(stoppedSession);

    setStartSurah(String(stoppedSession.startSurah));
    setStartAyah(String(stoppedSession.startAyah));
    setEndSurah(String(lastAyah.surahNumber));
    setEndAyah(String(lastAyah.number));
    setEndSurahName(lastSurahName);
    setEndAyahPreview(lastAyahPreview);

    setSelectedTariqId("");
    setSelectedWajhId("");
    setError(null);
    setSelectionError(null);
    setDialogOpen(true);
  }

  // Chargement du dernier tariq utilise pour cette riwaya.
  useEffect(() => {
    if (!dialogOpen) return;

    const controller = new AbortController();

    async function loadTuruq() {
      setLoadingTuruq(true);
      setSelectionError(null);

      try {
        const response = await fetch(
          `/api/riwayat/${riwayaId}/turuq`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error("تعذر تحميل الطرق");
        }

        const payload: unknown = await response.json();

        const available =
          isRecord(payload) && Array.isArray(payload.data)
            ? payload.data.filter(
                (item): item is TariqOption =>
                  isTariqOption(item) && item.riwayaId === riwayaId,
              )
            : [];

        if (controller.signal.aborted) return;

        setTuruq(available);

        const preferred = parsePreference(
          readPreference(`${TARIQ_KEY_PREFIX}${riwayaId}`),
        );

        setSelectedTariqId(
          preferred &&
            available.some((item) => item.id === preferred)
            ? String(preferred)
            : "",
        );
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setSelectionError(
            loadError instanceof Error
              ? loadError.message
              : "تعذر تحميل الطرق",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingTuruq(false);
        }
      }
    }

    void loadTuruq();

    return () => controller.abort();
  }, [dialogOpen, riwayaId, readPreference]);

  // Les wajh sont charges uniquement pour le tariq selectionne.
  useEffect(() => {
    if (!dialogOpen || !selectedTariqId) {
      return;
    }

    const controller = new AbortController();
    const tariqId = Number(selectedTariqId);

    async function loadWujuh() {
      setLoadingWujuh(true);

      try {
        const response = await fetch(
          `/api/turuq/${tariqId}/wujuh`,
          {
            method: "GET",
            cache: "no-store",
            signal: controller.signal,
          },
        );

        if (!response.ok) {
          throw new Error("تعذر تحميل الأوجه");
        }

        const payload: unknown = await response.json();

        const available =
          isRecord(payload) && Array.isArray(payload.data)
            ? payload.data.filter(isWajhOption)
            : [];

        if (controller.signal.aborted) return;

        setWujuh(available);

        const preferred = parsePreference(
          readPreference(`${WAJH_KEY_PREFIX}${tariqId}`),
        );

        const preferredExists =
          preferred !== null &&
          available.some((item) => item.id === preferred);

        const selectedId = preferredExists
          ? String(preferred)
          : available.length === 1
            ? String(available[0].id)
            : "";

        setSelectedWajhId(selectedId);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setSelectionError(
            loadError instanceof Error
              ? loadError.message
              : "تعذر تحميل الأوجه",
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoadingWujuh(false);
        }
      }
    }

    void loadWujuh();

    return () => controller.abort();
  }, [dialogOpen, selectedTariqId, readPreference]);

  async function saveTracking() {
    if (!session || session.status !== "stopped") return;

    const currentLearnerId = getLearnerId();

    if (!currentLearnerId) {
      setError("اختر المستخدم الحالي أولاً");
      return;
    }

    const startS = Number(startSurah);
    const startA = Number(startAyah);
    const endS = Number(endSurah);
    const endA = Number(endAyah);

    if (!isValidAyahRange(startS, startA, endS, endA)) {
      setError("تحقق من سورة وآية البداية والنهاية");
      return;
    }

    if (
      selectedTariqId &&
      !turuq.some((item) => item.id === Number(selectedTariqId))
    ) {
      setError("الطريق المحدد غير صالح");
      return;
    }

    if (
      selectedWajhId &&
      !wujuh.some((item) => item.id === Number(selectedWajhId))
    ) {
      setError("الوجه المحدد غير صالح");
      return;
    }

    setBusy(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/learning/activities", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          intent: "track-mushaf-range",
          learnerId: currentLearnerId,
          mode: session.mode,
          startSurah: startS,
          startAyah: startA,
          endSurah: endS,
          endAyah: endA,
          riwayaId,
          tariqId: selectedTariqId
            ? Number(selectedTariqId)
            : null,
          wajhId: selectedWajhId
            ? Number(selectedWajhId)
            : null,
          nachat: "silent",
          tikrar: 1,
          startedAt: session.startedAt,
          durationMs: session.durationMs ?? session.elapsedMs,
        }),
      });

      const result: unknown = await response.json().catch(() => null);

      if (!response.ok) {
        const serverError =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "تعذر تسجيل النشاط الصامت";

        throw new Error(serverError);
      }

      if (selectedTariqId) {
        writePreference(
          `${TARIQ_KEY_PREFIX}${riwayaId}`,
          selectedTariqId,
        );
      }

      if (selectedTariqId && selectedWajhId) {
        writePreference(
          `${WAJH_KEY_PREFIX}${selectedTariqId}`,
          selectedWajhId,
        );
      }

      window.dispatchEvent(
        new CustomEvent("irtaki:mushaf-tracking-changed", {
          detail: { mode: session.mode },
        }),
      );

      persistSession(null);
      setDialogOpen(false);
      setExpanded(false);
      setMessage("تم تسجيل النشاط الصامت");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "تعذر تسجيل النشاط الصامت",
      );
    } finally {
      setBusy(false);
    }
  }

  const startButtonLabel =
    session?.status === "running"
      ? "إيقاف مؤقت"
      : session?.status === "paused"
        ? "استئناف"
        : session?.status === "stopped"
          ? "عرض التسجيل"
          : "بدء";

  return (
    <>
      <button data-toolbar-labeled="true"
        type="button"
        data-silent-tracking-opener
        aria-label="صامت"
        title="صامت"
        aria-pressed={expanded}
        disabled={!sessionReady}
        onClick={() => {
          setExpanded((current) => !current);
          setError(null);
        }}
        className="flex flex-col items-center justify-center gap-0 p-0 border-0 bg-transparent"
      >
        <img
          src="/icons/boutons/silence.png"
          alt=""
          aria-hidden="true"
          width={40}
          height={40}
          style={{
            width: 40,
            height: 40,
            objectFit: "contain",
          }}
        />
      <span data-toolbar-label>صامت</span>
  </button>

      {expanded && (
        <div
          dir="rtl"
          data-silent-tracking-controls
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--border)] px-2 py-1"
          role="group"
          aria-label="التحكم في النشاط الصامت"
        >
          <button
            type="button"
            onClick={handleStartToggle}
            disabled={!sessionReady}
            className="min-h-10 rounded-lg border border-[var(--jannah-green)] bg-[var(--jannah-green)] px-3 py-2 text-xs text-white"
          >
            {session?.status === "running" ? "إيقاف مؤقت" : startButtonLabel}
          </button>

          <button
            type="button"
            onClick={handleStop}
            disabled={!session || busy}
            className="min-h-10 rounded-lg border px-3 py-2 text-xs disabled:cursor-not-allowed disabled:opacity-40"
          >
            {session?.status === "stopped" ? "عرض التسجيل" : "إنهاء"}
          </button>

          <span
            className="min-w-[76px] text-center text-sm font-semibold tabular-nums"
            aria-live="off"
          >
            {formatDuration(elapsedMs)}
          </span>
        </div>
      )}

      {error && !dialogOpen && (
        <span
          role="alert"
          className="text-xs text-red-600"
        >
          {error}
        </span>
      )}

      {message && !dialogOpen && (
        <span
          role="status"
          className="text-xs text-[var(--jannah-green)]"
        >
          {message}
        </span>
      )}

      {dialogOpen &&
        session?.status === "stopped" &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4"
            onMouseDown={(event) => {
              if (
                !busy &&
                event.target === event.currentTarget
              ) {
                setDialogOpen(false);
              }
            }}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="silent-tracking-title"
              dir="rtl"
              className="relative max-h-[90dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-white/10 bg-background p-5 shadow-2xl"
              style={{
                backgroundColor: "var(--background)",
                color: "var(--foreground)",
              }}
            >
              <button
                type="button"
                onClick={() => setDialogOpen(false)}
                disabled={busy}
                aria-label="إغلاق"
                className="absolute left-3 top-3 flex h-9 w-9 items-center justify-center rounded-full text-xl text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                ×
              </button>

              <div className="mb-5">
                <h2
                  id="silent-tracking-title"
                  className="text-lg font-semibold"
                >
                  تسجيل الأداء الصامت
                </h2>

                <p className="mt-1 text-sm text-muted-foreground">
                  مراجعة بيانات النشاط قبل الحفظ.
                </p>
              </div>

              <div className="mb-4 grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-xs">
                  النشاط
                  <input
                    readOnly
                    value={session.modeLabel}
                    className="min-h-10 rounded-lg border border-[var(--border)] bg-muted/30 px-3 text-sm"
                  />
                </label>

                <label className="flex flex-col gap-1 text-xs">
                  الرواية
                  <input
                    readOnly
                    value={riwayaName || "جاري تحميل اسم الرواية..."}
                    className="min-h-10 rounded-lg border border-[var(--border)] bg-muted/30 px-3 text-sm"
                  />
                </label>
              </div>

              <div className="mb-4 grid grid-cols-2 gap-2">
                <div className="col-span-2 text-sm font-semibold">
                  البداية
                </div>

                <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--border)] p-3">
                  <span className="text-xs text-muted-foreground">
                    السورة
                  </span>
                  <span className="text-sm font-semibold">
                    {displayStartSurahName || "اسم السورة غير متاح"}
                  </span>
                </div>

                <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--border)] p-3">
                  <span className="text-xs text-muted-foreground">
                    الآية
                  </span>
                  <span className="text-sm leading-7" dir="rtl">
                    {session.startAyah} — {displayStartAyahPreview || "جاري تحميل نص الآية..."}
                  </span>
                </div>

                <div className="col-span-2 text-sm font-semibold">
                  النهاية
                </div>

                <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--border)] p-3">
                  <span className="text-xs text-muted-foreground">
                    السورة
                  </span>
                  <span className="text-sm font-semibold">
                    {displayEndSurahName || "اسم السورة غير متاح"}
                  </span>
                </div>

                <div className="flex min-w-0 flex-col gap-1 rounded-xl border border-[var(--border)] p-3">
                  <span className="text-xs text-muted-foreground">
                    الآية
                  </span>
                  <span className="text-sm leading-7" dir="rtl">
                    {session.endAyah ?? "—"} — {displayEndAyahPreview || "جاري تحميل نص الآية..."}
                  </span>
                </div>
              </div>

              <div className="mb-4 rounded-xl border border-[var(--border)] p-3 text-center">
                <div className="text-xs text-muted-foreground">
                  مدة النشاط الفعلية، دون فترات التوقف
                </div>
                <div className="mt-1 text-xl font-semibold tabular-nums">
                  {formatDuration(session.durationMs ?? session.elapsedMs)}
                </div>
                <div className="mt-1 text-xs text-muted-foreground">
                  الصفحة الحالية عند الإيقاف: {pageNumber}
                </div>
              </div>

              <div className="mb-4">
                <label
                  htmlFor="silent-tariq"
                  className="mb-2 block text-sm font-medium"
                >
                  الطريق
                </label>

                {loadingTuruq ? (
                  <p className="text-sm text-muted-foreground">
                    جاري تحميل الطرق...
                  </p>
                ) : (
                  <select
                    id="silent-tariq"
                    value={selectedTariqId}
                    onChange={(event) => {
                      const value = event.target.value;
                      setSelectedTariqId(value);
                      setSelectedWajhId("");
                      setWujuh([]);

                      if (value) {
                        writePreference(
                          `${TARIQ_KEY_PREFIX}${riwayaId}`,
                          value,
                        );
                      }
                    }}
                    className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-background px-3 py-2 text-sm"
                  >
                    <option value="">بدون تحديد الطريق</option>
                    {turuq.map((item) => (
                      <option key={item.id} value={String(item.id)}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {selectedTariqId && (
                <div className="mb-4">
                  <label
                    htmlFor="silent-wajh"
                    className="mb-2 block text-sm font-medium"
                  >
                    الوجه
                  </label>

                  {loadingWujuh ? (
                    <p className="text-sm text-muted-foreground">
                      جاري تحميل الأوجه...
                    </p>
                  ) : wujuh.length === 0 ? (
                    <p className="rounded-lg border border-[var(--border)] px-3 py-3 text-sm text-muted-foreground">
                      لا توجد أوجه متعددة لهذا الطريق.
                    </p>
                  ) : (
                    <select
                      id="silent-wajh"
                      value={selectedWajhId}
                      onChange={(event) => {
                        const value = event.target.value;
                        setSelectedWajhId(value);

                        if (value) {
                          writePreference(
                            `${WAJH_KEY_PREFIX}${selectedTariqId}`,
                            value,
                          );
                        }
                      }}
                      className="min-h-10 w-full rounded-xl border border-[var(--border)] bg-background px-3 py-2 text-sm"
                    >
                      <option value="">بدون تحديد الوجه</option>
                      {wujuh.map((item) => (
                        <option key={item.id} value={String(item.id)}>
                          {item.name}
                          {item.isDefault ? " (الافتراضي)" : ""}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              {selectionError && (
                <p
                  role="alert"
                  className="mb-3 text-sm text-red-600"
                >
                  {selectionError}
                </p>
              )}

              {error && (
                <p
                  role="alert"
                  className="mb-3 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-600"
                >
                  {error}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void saveTracking()}
                  disabled={busy || loadingTuruq || loadingWujuh}
                  className="min-h-11 flex-1 rounded-xl border border-[var(--jannah-green)] bg-[var(--jannah-green)] px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "جارٍ التسجيل..." : "حفظ النشاط"}
                </button>

                <button
                  type="button"
                  onClick={() => setDialogOpen(false)}
                  disabled={busy}
                  className="min-h-11 rounded-xl border px-4 py-3 text-sm disabled:opacity-40"
                >
                  إغلاق
                </button>
              </div>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
