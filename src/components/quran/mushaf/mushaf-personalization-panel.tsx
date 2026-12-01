"use client";

import { useEffect, useState } from "react";
import { getActiveLearnerId } from "@/lib/roles";

type PaletteId = "light" | "dark" | "camel";
type FontChoice = "quran";

type Palette = {
  background: string;
  text: string;
  border: string;
};

type MushafPersonalization = {
  activePalette: PaletteId;
  palettes: Record<PaletteId, Palette>;
  fontSizePt: number;
  fontFamily: FontChoice;
};

const STORAGE_KEY = "irtaki.mushaf.personalization.v1";
const CHANGE_EVENT = "irtaki:mushaf-preference-changed";
const READY_EVENT = "irtaki:mushaf-preferences-ready";

const DEFAULTS: MushafPersonalization = {
  activePalette: "light",
  palettes: {
    light: {
      background: "#fffdf7",
      text: "#29251f",
      border: "#e5ddd0",
    },
    dark: {
      background: "#191b1e",
      text: "#eee9df",
      border: "#484b50",
    },
    camel: {
      background: "#ead7b5",
      text: "#49351f",
      border: "#b99b6a",
    },
  },
  fontSizePt: 13,
  fontFamily: "quran",
};

const PALETTE_LABELS: Record<PaletteId, string> = {
  light: "فاتح",
  dark: "داكن",
  camel: "جلد الجمل",
};

const QURAN_FONTS: Record<string, string> = {
  "10": '"KFGQPC Uthmanic Hafs"',
  "2": '"KFGQPC Warsh V30"',
};

const QURAN_FONT_LABELS: Record<string, string> = {
  "10": "KFGQPC Uthmanic Hafs",
  "2": "KFGQPC Warsh V30",
};

function createDefaultPreferences(): MushafPersonalization {
  return {
    activePalette: DEFAULTS.activePalette,
    palettes: {
      light: { ...DEFAULTS.palettes.light },
      dark: { ...DEFAULTS.palettes.dark },
      camel: { ...DEFAULTS.palettes.camel },
    },
    fontSizePt: DEFAULTS.fontSizePt,
    fontFamily: DEFAULTS.fontFamily,
  };
}

function scopedKey(learnerId: string | null, riwayaId: string) {
  const base = `${STORAGE_KEY}.riwaya.${riwayaId}`;
  return learnerId ? `${base}.learner.${learnerId}` : base;
}

function legacyScopedKey(learnerId: string | null) {
  return learnerId
    ? `${STORAGE_KEY}.learner.${learnerId}`
    : STORAGE_KEY;
}

function isPaletteId(value: unknown): value is PaletteId {
  return value === "light" || value === "dark" || value === "camel";
}

function normalizePreferences(value: unknown): MushafPersonalization {
  if (!value || typeof value !== "object") {
    return createDefaultPreferences();
  }

  const source = value as Partial<MushafPersonalization> & {
    fontSize?: number;
  };

  const palettes = createDefaultPreferences().palettes;

  for (const id of ["light", "dark", "camel"] as const) {
    const candidate = source.palettes?.[id];
    if (!candidate) continue;

    for (const field of ["background", "text", "border"] as const) {
      const color = candidate[field];
      if (
        typeof color === "string" &&
        /^#[0-9a-fA-F]{6}$/.test(color)
      ) {
        palettes[id][field] = color;
      }
    }
  }

  // Migration de l'ancien pourcentage vers les points.
  const migratedFontSize =
    typeof source.fontSizePt === "number" &&
    Number.isFinite(source.fontSizePt)
      ? source.fontSizePt
      : typeof source.fontSize === "number" &&
          Number.isFinite(source.fontSize)
        ? Math.round(source.fontSize * 0.12 * 10) / 10
        : DEFAULTS.fontSizePt;

  return {
    activePalette: isPaletteId(source.activePalette)
      ? source.activePalette
      : DEFAULTS.activePalette,
    palettes,
    fontSizePt: Math.min(40, Math.max(8, migratedFontSize)),
    fontFamily: "quran",
  };
}

function readPreferences(riwayaId: string): MushafPersonalization {
  try {
    const learnerId = getActiveLearnerId();
    const currentKey = scopedKey(learnerId, riwayaId);
    const raw = localStorage.getItem(currentKey);

    if (raw) {
      return normalizePreferences(JSON.parse(raw));
    }

    // Les anciens réglages communs sont repris uniquement pour Hafs.
    if (riwayaId === "10") {
      const legacy = localStorage.getItem(legacyScopedKey(learnerId));
      if (legacy) return normalizePreferences(JSON.parse(legacy));
    }

    return createDefaultPreferences();
  } catch {
    return createDefaultPreferences();
  }
}

function getFontFamily(
  choice: FontChoice,
  riwayaId: string,
): string {
  return QURAN_FONTS[riwayaId] ?? QURAN_FONTS["10"];
}

function applyPreferences(
  preferences: MushafPersonalization,
  riwayaId: string,
) {
  const root = document.documentElement;
  const palette = preferences.palettes[preferences.activePalette];

  root.style.setProperty("--irtaki-mushaf-page-bg", palette.background);
  root.style.setProperty("--irtaki-mushaf-text", palette.text);
  root.style.setProperty("--irtaki-mushaf-border", palette.border);
  root.style.setProperty(
    "--irtaki-mushaf-font-size",
    `${preferences.fontSizePt}pt`,
  );
  root.style.setProperty(
    "--irtaki-mushaf-font-family",
    getFontFamily(preferences.fontFamily, riwayaId),
  );

  root.dataset.irtakiMushafPalette = preferences.activePalette;
  root.dataset.irtakiMushafRiwaya = riwayaId;
}

export function applyStoredMushafPreferences(riwayaId: string): void {
  if (typeof document === "undefined") return;

  // Lecture locale uniquement : aucune sauvegarde ni synchronisation.
  const preferences = readPreferences(riwayaId);
  applyPreferences(preferences, riwayaId);
}

export function MushafPersonalizationPanel({
  open,
  riwayaId,
  onSaved,
}: {
  open: boolean;
  riwayaId: string;
  onSaved?: () => void;
}) {
  const [preferences, setPreferences] =
    useState<MushafPersonalization>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const [selectedRiwayaId, setSelectedRiwayaId] = useState(riwayaId);

  useEffect(() => {
    setSelectedRiwayaId(riwayaId);
  }, [riwayaId]);

  useEffect(() => {
    function reload() {
      setPreferences(readPreferences(selectedRiwayaId));
      setLoaded(true);
      setDirty(false);
      setSaved(false);
    }

    reload();

    const handleReady = (event: Event) => {
      const learnerId =
        event instanceof CustomEvent && typeof event.detail === "string"
          ? event.detail
          : null;

      if (!learnerId || learnerId === getActiveLearnerId()) {
        reload();
      }
    };

    const handleProfileChange = () => reload();

    window.addEventListener(READY_EVENT, handleReady);
    window.addEventListener("irtaki:learner-changed", handleProfileChange);
    window.addEventListener(
      "irtaki:active-learner-changed",
      handleProfileChange,
    );
    window.addEventListener("storage", handleProfileChange);

    return () => {
      window.removeEventListener(READY_EVENT, handleReady);
      window.removeEventListener("irtaki:learner-changed", handleProfileChange);
      window.removeEventListener(
        "irtaki:active-learner-changed",
        handleProfileChange,
      );
      window.removeEventListener("storage", handleProfileChange);
    };
  }, [selectedRiwayaId]);

  useEffect(() => {
    if (!loaded) return;

    // Ne jamais appliquer les réglages Warsh à une page Hafs,
    // ni les réglages Hafs à une page Warsh.
    const pagePreferences =
      selectedRiwayaId === riwayaId
        ? preferences
        : readPreferences(riwayaId);

    applyPreferences(pagePreferences, riwayaId);
  }, [preferences, loaded, riwayaId, selectedRiwayaId]);

  function updatePreferences(next: MushafPersonalization) {
    if (JSON.stringify(next) === JSON.stringify(preferences)) return;

    setPreferences(next);
    setDirty(true);
    setSaved(false);
  }

  function updatePalette(field: keyof Palette, color: string) {
    updatePreferences({
      ...preferences,
      palettes: {
        ...preferences.palettes,
        [preferences.activePalette]: {
          ...preferences.palettes[preferences.activePalette],
          [field]: color,
        },
      },
    });
  }

  function persistPreferences(): boolean {
    if (!dirty) return false;

    try {
      const learnerId = getActiveLearnerId();

      localStorage.setItem(
        scopedKey(learnerId, selectedRiwayaId),
        JSON.stringify(preferences),
      );

      if (learnerId) {
        window.dispatchEvent(
          new CustomEvent(CHANGE_EVENT, { detail: learnerId }),
        );
      }

      setDirty(false);
      setSaved(true);
      return true;
    } catch {
      setSaved(false);
      window.alert("تعذر حفظ إعدادات المصحف على هذا الجهاز.");
      return false;
    }
  }

  function savePreferences() {
    if (persistPreferences()) onSaved?.();
  }

  function restorePalette() {
    updatePreferences({
      ...preferences,
      palettes: {
        ...preferences.palettes,
        [preferences.activePalette]: {
          ...DEFAULTS.palettes[preferences.activePalette],
        },
      },
    });
  }

  function restoreAll() {
    updatePreferences(createDefaultPreferences());
  }

  if (!open) return null;

  const palette = preferences.palettes[preferences.activePalette];
  const fontLabel =
    QURAN_FONT_LABELS[selectedRiwayaId] ??
    "خط قرآني غير محدد لهذه الرواية";

  return (
    <section
      dir="rtl"
      className="space-y-4 rounded-xl border border-[var(--border)] p-3"
      aria-label="إعدادات المصحف"
    >
      <div>
        <h3 className="font-bold text-base">إعدادات المصحف</h3>
        <p className="mt-1 text-xs text-[var(--muted)]">
          تخصيص ألوان صفحة المصحف وحجم الخط ونوعه
        </p>
      </div>

      <div className="space-y-2">
        <label
          htmlFor="mushaf-riwaya"
          className="block text-sm font-semibold"
        >
          اختيار المصحف / الرواية
        </label>
        <select
          id="mushaf-riwaya"
          value={selectedRiwayaId}
          onChange={(event) => {
            const nextRiwayaId =
              event.target.value === "2" ? "2" : "10";

            if (nextRiwayaId === selectedRiwayaId) return;

            if (
              dirty &&
              !window.confirm(
                "لديك تعديلات غير محفوظة. هل تريد الانتقال دون حفظها؟"
              )
            ) {
              return;
            }

            setSelectedRiwayaId(nextRiwayaId);
          }}
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-3"
        >
          <option value="10">حفص عن عاصم</option>
          <option value="2">ورش عن نافع</option>
        </select>
        <p className="text-xs text-[var(--muted)]">
          اختر الرواية التي تريد تخصيص إعداداتها، دون تغيير صفحة القراءة الحالية.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(["light", "dark", "camel"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() =>
              updatePreferences({
                ...preferences,
                activePalette: id,
              })
            }
            aria-pressed={preferences.activePalette === id}
            className={`rounded-lg border px-2 py-3 text-sm ${
              preferences.activePalette === id
                ? "border-[var(--foreground)] bg-[var(--surface)] font-bold"
                : "border-[var(--border)]"
            }`}
          >
            <span
              className="mx-auto mb-2 block h-5 w-5 rounded-full border"
              style={{ backgroundColor: DEFAULTS.palettes[id].background }}
            />
            {PALETTE_LABELS[id]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        {(
          [
            ["background", "خلفية الصفحة"],
            ["text", "لون النص"],
            ["border", "لون الحدود"],
          ] as const
        ).map(([field, label]) => (
          <label
            key={field}
            className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] p-3"
          >
            <span className="text-sm">{label}</span>
            <input
              type="color"
              value={palette[field]}
              onChange={(event) => updatePalette(field, event.target.value)}
              aria-label={label}
              className="h-10 w-12 cursor-pointer rounded border-0 bg-transparent"
            />
          </label>
        ))}
      </div>

      <div className="space-y-3 rounded-lg border border-[var(--border)] p-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="mushaf-font-size" className="text-sm font-medium">
            حجم الخط
          </label>
          <span className="text-sm tabular-nums">
            {preferences.fontSizePt} pt
          </span>
        </div>

        <input
          id="mushaf-font-size"
          type="range"
          min="8"
          max="40"
          step="0.5"
          value={preferences.fontSizePt}
          onChange={(event) =>
            updatePreferences({
              ...preferences,
              fontSizePt: Number(event.target.value),
            })
          }
          className="w-full"
        />

        <label
          htmlFor="mushaf-font-family"
          className="block text-sm font-medium"
        >
          نوع الخط
        </label>
        <select
          id="mushaf-font-family"
          value={preferences.fontFamily}
          onChange={(event) =>
            updatePreferences({
              ...preferences,
              fontFamily: "quran",
            })
          }
          className="w-full rounded-lg border border-[var(--border)] bg-[var(--background)] p-2"
        >
          <option value="quran">{fontLabel}</option>
        </select>
      </div>

      <div
        className="rounded-lg border p-4 text-center"
        style={{
          backgroundColor: palette.background,
          color: palette.text,
          borderColor: palette.border,
          fontSize: `${preferences.fontSizePt}pt`,
          fontFamily: getFontFamily(preferences.fontFamily, riwayaId),
        }}
      >
        <p className="font-semibold">معاينة المصحف</p>
        <p className="mt-2">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={savePreferences}
          disabled={!dirty}
          className="rounded-lg bg-[var(--foreground)] px-4 py-2.5 text-sm font-semibold text-[var(--background)] disabled:cursor-not-allowed disabled:opacity-40"
        >
          حفظ الإعدادات
        </button>

        <button
          type="button"
          onClick={restorePalette}
          className="rounded-lg border border-[var(--border)] px-3 py-2.5 text-sm"
        >
          استعادة ألوان هذا النمط
        </button>

        <button
          type="button"
          onClick={restoreAll}
          className="rounded-lg border border-[var(--border)] px-3 py-2.5 text-sm"
        >
          استعادة الكل
        </button>
      </div>

      {saved ? (
        <p role="status" className="text-sm text-green-700">
          تم حفظ إعدادات المصحف
        </p>
      ) : dirty ? (
        <p className="text-xs text-[var(--muted)]">
          تم تعديل الإعدادات. اضغط حفظ الإعدادات للاحتفاظ بها.
        </p>
      ) : (
        <p className="text-xs text-[var(--muted)]">
          المعاينة فورية. لا يتم الحفظ إلا بعد تعديل الإعدادات والضغط على حفظ.
        </p>
      )}
    </section>
  );
}
