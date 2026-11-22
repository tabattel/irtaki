"use client";

import { useState } from "react";
import { MushafTarteelRecordingsTable } from "./mushaf-tarteel-recordings-table";

type Props = {
  mode: "tartil";
  mushafId: number;
  riwayaId: number;
  readPreference: (key: string) => string | null;
  writePreference: (key: string, value: string) => void;
};

type TarteelDisplayMode = "tartil" | "tarteel1" | "tarteel2";

export function MushafTarteelDetails({
  mode,
  mushafId,
  riwayaId,
}: Props) {
  const [displayMode, setDisplayMode] =
    useState<TarteelDisplayMode>("tartil");

  const options: Array<{
    value: TarteelDisplayMode;
    label: string;
  }> = [
    { value: "tarteel1", label: "ترتيل سريع" },
    { value: "tarteel2", label: "ترتيل محكم" },
    { value: "tartil", label: "كلاهما" },
  ];

  return (
    <section
      data-mode-settings
      dir="rtl"
      aria-label="تفاصيل الترتيل"
      className="flex w-full min-w-0 flex-col gap-2 border-t border-[var(--border)] pt-2"
    >
      <h3 className="text-center text-sm font-semibold">
        تسجيلات الترتيل
      </h3>

      <div
        className="flex flex-wrap items-center justify-center gap-2"
        role="group"
        aria-label="اختيار تسجيلات الترتيل المعروضة"
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={displayMode === option.value}
            onClick={() => setDisplayMode(option.value)}
            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-colors ${
              displayMode === option.value
                ? "border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]"
                : "border-[var(--border)] bg-[var(--background)] text-[var(--foreground)] hover:bg-[var(--muted)]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <MushafTarteelRecordingsTable
        mode={displayMode}
        riwayaId={riwayaId}
        mushafId={mushafId}
      />
    </section>
  );
}
