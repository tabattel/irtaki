"use client";

import { MushafSecondaryMenuShell } from "./mushaf-secondary-menu";
import { MushafModePicker } from "./mushaf-mode-picker";

type ModeOption = {
  id: string;
  label: string;
};

type MushafSecondaryModeMenuProps = {
  expanded: boolean;
  selectedMode: string;
  modes: readonly ModeOption[];
  getImage: (modeId: string) => string;
  onExpandedChange: (expanded: boolean) => void;
  onSelectedModeChange: (modeId: string) => void;
};

export function MushafSecondaryModeMenu({
  expanded,
  selectedMode,
  modes,
  getImage,
  onExpandedChange,
  onSelectedModeChange,
}: MushafSecondaryModeMenuProps) {
  const selectedLabel =
    modes.find((mode) => mode.id === selectedMode)?.label ?? "القراءة";

  return (
    <MushafSecondaryMenuShell
      expanded={expanded}
      barsVisible={true}
      view="modes"
      snap="half"
      onClickCapture={(event) => {
        const target = event.target;

        if (!(target instanceof Element)) return;
        if (target.closest("[data-sheet-close]")) return;

        if (target.closest("[data-menu-opener]")) {
          event.preventDefault();
          event.stopPropagation();
          onExpandedChange(!expanded);
        }
      }}
    >
      <div
        data-menu-sheet
        className={`mx-auto flex w-full max-w-3xl flex-col ${
          expanded ? "overflow-y-auto" : "overflow-visible"
        }`}
      >
        <div
          data-menu-toolbar
          className="flex min-h-[58px] items-center gap-2 px-2"
        >
          <button
            type="button"
            data-menu-opener
            aria-label="اختيار النشاط"
            aria-haspopup="menu"
            aria-expanded={expanded}
            title="اختيار النشاط"
            className="flex h-[52px] w-[52px] shrink-0 items-center justify-center"
          >
            <img
              src={getImage(selectedMode)}
              alt=""
              aria-hidden="true"
              width={48}
              height={48}
              className="h-12 w-12 object-contain"
            />
          </button>

          <span className="text-sm font-semibold">{selectedLabel}</span>
        </div>

        <div
          className={`${
            expanded
              ? "flex flex-col gap-3 px-2 pb-4"
              : "[&>*:not([data-menu-toolbar])]:hidden"
          }`}
          data-sheet-body
        >
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="القائمة الثانوية"
            className="relative flex h-11 shrink-0 items-center justify-center"
          >
            <div className="h-1.5 w-12 rounded-full bg-[var(--muted-foreground)] opacity-60" />

            <button
              type="button"
              data-sheet-close
              aria-label="إغلاق"
              title="إغلاق"
              onClick={() => onExpandedChange(false)}
              className="absolute end-0 flex h-10 w-10 items-center justify-center rounded-lg"
            >
              ✕
            </button>
          </div>

          <div data-mode-picker className="border-t border-[var(--border)] pt-3">
            <MushafModePicker
              modes={modes}
              getImage={getImage}
              selectedMode={selectedMode}
              onSelect={(modeId) => {
                onSelectedModeChange(modeId);
                onExpandedChange(false);
              }}
            />
          </div>
        </div>
      </div>
    </MushafSecondaryMenuShell>
  );
}
