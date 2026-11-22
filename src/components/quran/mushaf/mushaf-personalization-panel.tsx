"use client";

import { useEffect, useState } from "react";
import { getActiveLearnerId } from "@/lib/roles";

type PaletteId = "light" | "dark" | "camel";

type Palette = {
  background: string;
  text: string;
  border: string;
};

type MushafPersonalization = {
  activePalette: PaletteId;
  palettes: Record<PaletteId, Palette>;
  fontSize: number;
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
  fontSize: 100,
};

function createDefaultPreferences(): MushafPersonalization {
  return {
    activePalette: DEFAULTS.activePalette,
    palettes: {
      light: { ...DEFAULTS.palettes.light },
      dark: { ...DEFAULTS.palettes.dark },
      camel: { ...DEFAULTS.palettes.camel },
    },
    fontSize: DEFAULTS.fontSize,
  };
}

const PALETTE_LABELS: Record<PaletteId, string> = {
  light: "فاتح",
  dark: "داكن",
  camel: "جلد الجمل",
};

function scopedKey(learnerId: string | null) {
  return learnerId
    ? `${STORAGE_KEY}.learner.${learnerId}`
    : STORAGE_KEY;
}

function isPaletteId(value: unknown): value is PaletteId {
  return value === "light" || value === "dark" || value === "camel";
}

function normalizePreferences(value: unknown): MushafPersonalization {
  if (!value || typeof value !== "object") return createDefaultPreferences();

  const source = value as Partial<MushafPersonalization>;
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

  return {
    activePalette: isPaletteId(source.activePalette)
      ? source.activePalette
      : DEFAULTS.activePalette,
    palettes,
    fontSize:
      typeof source.fontSize === "number" &&
      Number.isFinite(source.fontSize)
        ? Math.min(150, Math.max(75, source.fontSize))
        : DEFAULTS.fontSize,
  };
}

function readPreferences(): MushafPersonalization {
  try {
    const learnerId = getActiveLearnerId();
    const raw = localStorage.getItem(scopedKey(learnerId));
    return raw ? normalizePreferences(JSON.parse(raw)) : createDefaultPreferences();
  } catch {
    return createDefaultPreferences();
  }
}

function applyPreferences(preferences: MushafPersonalization) {
  const root = document.documentElement;
  const palette = preferences.palettes[preferences.activePalette];

  root.style.setProperty("--irtaki-mushaf-page-bg", palette.background);
  root.style.setProperty("--irtaki-mushaf-text", palette.text);
  root.style.setProperty("--irtaki-mushaf-border", palette.border);
  root.style.setProperty(
    "--irtaki-mushaf-font-size",
    `${preferences.fontSize}%`,
  );

  root.dataset.irtakiMushafPalette = preferences.activePalette;
}

export function MushafPersonalizationPanel({
  open,
  onSaved,
}: {
  open: boolean;
  onSaved?: () => void;
}) {
  const [preferences, setPreferences] =
    useState<MushafPersonalization>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);
  const [saved, setSaved] = useState(false);

  function reloadPreferences() {
    const next = readPreferences();
    setPreferences(next);
    setLoaded(true);
  }

  useEffect(() => {
    reloadPreferences();

    const handleReady = (event: Event) => {
      const learnerId =
        event instanceof CustomEvent && typeof event.detail === "string"
          ? event.detail
          : null;

      if (!learnerId || learnerId === getActiveLearnerId()) {
        reloadPreferences();
      }
    };

    const handleProfileChange = () => reloadPreferences();

    window.addEventListener(READY_EVENT, handleReady);
    window.addEventListener("irtaki:learner-changed", handleProfileChange);
    window.addEventListener("irtaki:active-learner-changed", handleProfileChange);
    window.addEventListener("storage", handleProfileChange);

    return () => {
      window.removeEventListener(READY_EVENT, handleReady);
      window.removeEventListener("irtaki:learner-changed", handleProfileChange);
      window.removeEventListener("irtaki:active-learner-changed", handleProfileChange);
      window.removeEventListener("storage", handleProfileChange);
    };
  }, []);

  useEffect(() => {
    if (loaded) applyPreferences(preferences);
  }, [preferences, loaded]);

  function updatePalette(field: keyof Palette, color: string) {
    setSaved(false);
    setPreferences((current) => ({
      ...current,
      palettes: {
        ...current.palettes,
        [current.activePalette]: {
          ...current.palettes[current.activePalette],
          [field]: color,
        },
      },
    }));
  }

  function persistPreferences(next: MushafPersonalization): boolean {
    try {
      const learnerId = getActiveLearnerId();

      localStorage.setItem(
        scopedKey(learnerId),
        JSON.stringify(next),
      );

      if (learnerId) {
        window.dispatchEvent(
          new CustomEvent(CHANGE_EVENT, { detail: learnerId }),
        );
      }

      setSaved(true);
      return true;
    } catch {
      setSaved(false);
      window.alert("تعذر حفظ إعدادات المصحف على هذا الجهاز.");
      return false;
    }
  }

  function savePreferences() {
    if (persistPreferences(preferences)) {
      onSaved?.();
    }
  }

  function restorePalette() {
    const next: MushafPersonalization = {
      ...preferences,
      palettes: {
        ...preferences.palettes,
        [preferences.activePalette]: {
          ...DEFAULTS.palettes[preferences.activePalette],
        },
      },
    };

    setPreferences(next);
    persistPreferences(next);
  }

  function restoreAll() {
    const next = createDefaultPreferences();

    setPreferences(next);
    persistPreferences(next);
  }

  if (!open) return null;

  const palette = preferences.palettes[preferences.activePalette];

  return (
    <section
      dir="rtl"
      className="space-y-4 rounded-xl border border-[var(--border)] p-3"
      aria-label="إعدادات المصحف"
    >
      <div>
        <h3 className="font-bold text-base">إعدادات المصحف</h3>
        <p className="mt-1 text-xs text-[var(--muted)]">
          تخصيص ألوان صفحة المصحف وحجم الخط
        </p>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {(["light", "dark", "camel"] as const).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setSaved(false);
              setPreferences((current) => ({
                ...current,
                activePalette: id,
              }));
            }}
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

      <div className="rounded-lg border border-[var(--border)] p-3">
        <div className="mb-3 flex items-center justify-between gap-2">
          <label htmlFor="mushaf-font-size" className="text-sm font-medium">
            حجم الخط
          </label>
          <span className="text-sm tabular-nums">
            {preferences.fontSize}%
          </span>
        </div>
        <input
          id="mushaf-font-size"
          type="range"
          min="75"
          max="150"
          step="5"
          value={preferences.fontSize}
          onChange={(event) => {
            setSaved(false);
            setPreferences((current) => ({
              ...current,
              fontSize: Number(event.target.value),
            }));
          }}
          className="w-full"
        />
        <p className="mt-2 text-xs text-[var(--muted)]">
          الخط الحالي: KFGQPC Uthmanic Hafs
        </p>
      </div>

      <div
        className="rounded-lg border p-4 text-center"
        style={{
          backgroundColor: palette.background,
          color: palette.text,
          borderColor: palette.border,
          fontSize: `${preferences.fontSize}%`,
        }}
      >
        <p className="font-semibold">معاينة المصحف</p>
        <p className="mt-2 font-serif text-lg">
          بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={savePreferences}
          className="rounded-lg bg-[var(--foreground)] px-4 py-2.5 text-sm font-semibold text-[var(--background)]"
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
      ) : (
        <p className="text-xs text-[var(--muted)]">
          المعاينة فورية. اضغط حفظ الإعدادات للاحتفاظ بالتغييرات.
        </p>
      )}
    </section>
  );
}
