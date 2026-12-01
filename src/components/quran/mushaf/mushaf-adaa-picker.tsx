"use client";

import type { ReactNode } from "react";

export type MushafAdaaMode = "silence" | "tarteel1" | "tarteel2";

type MushafAdaaOption = {
  id: MushafAdaaMode;
  label: string;
  image: string;
  description: string;
};

type MushafAdaaPickerProps = {
  selectedMode: MushafAdaaMode;
  onSelect: (mode: MushafAdaaMode) => void;
  disabled?: boolean;
  className?: string;
  children?: ReactNode;
};

const ADAA_OPTIONS: MushafAdaaOption[] = [
  {
    id: "silence",
    label: "صامت",
    image: "/icons/boutons/silence.png",
    description: "تسجيل الأداء دون التعرف الصوتي",
  },
  {
    id: "tarteel1",
    label: "ترتيل سريع",
    image: "/icons/boutons/tarteel1.png",
    description: "التسميع بالتعرف الصوتي",
  },
  {
    id: "tarteel2",
    label: "ترتيل محكم",
    image: "/icons/boutons/tarteel2.png",
    description: "التسميع بالتعرف الصوتي مع إعدادات إضافية",
  },
];

export function MushafAdaaPicker({
  selectedMode,
  onSelect,
  disabled = false,
  className = "",
}: MushafAdaaPickerProps) {
  return (
    <div
      dir="rtl"
      role="group"
      aria-label="اختيار الأداء"
      data-mushaf-adaa-picker
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      {ADAA_OPTIONS.map((option) => {
        const selected = selectedMode === option.id;

        return (
          <button
            key={option.id}
            type="button"
            data-mushaf-adaa={option.id}
            aria-label={option.label}
            aria-pressed={selected}
            title={option.description}
            disabled={disabled}
            onClick={() => onSelect(option.id)}
            className={[
              "flex shrink-0 flex-col items-center justify-center gap-1",
              "rounded-lg border px-2 py-1 transition",
              "disabled:cursor-not-allowed disabled:opacity-40",
              selected
                ? "border-[var(--jannah-green)] bg-[var(--jannah-green)]/10"
                : "border-[var(--border)] bg-transparent",
            ].join(" ")}
          >
            <img
              src={option.image}
              alt=""
              aria-hidden="true"
              width={48}
              height={48}
              className="h-12 w-12 object-contain"
            />

            <span
              data-toolbar-label
              className="text-xs font-medium"
            >
              {option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export default MushafAdaaPicker;
