"use client";

import type { Dispatch, SetStateAction } from "react";

import { SECONDARY_MODES, type SecondaryMode } from "./mushaf-mode-config";
import { MushafIcon, type MushafIconName } from "./mushaf-icon";

type Props = {
  secondaryMode: SecondaryMode;
  hiddenModificationModes: Record<string, boolean>;
  setHiddenModificationModes: Dispatch<
    SetStateAction<Record<string, boolean>>
  >;
  emojiToIconName: (emoji: string) => MushafIconName;
  previewOriginalOptions: Record<string, boolean>;
  toggleOriginalPreview: (optionId: string) => void;
};

export function MushafToolbarModifications({
  secondaryMode,
  hiddenModificationModes,
  setHiddenModificationModes,
  emojiToIconName,
  previewOriginalOptions,
  toggleOriginalPreview,
}: Props) {
  return (
    <>
      {secondaryMode === "progress" && <></>}

      {secondaryMode !== "listening" &&
      secondaryMode === "progress" ? (
        <div
          className="flex max-w-full flex-wrap items-center gap-2"
          role="group"
          aria-label="إظهار وإخفاء تعديلات الأوضاع"
        >
          {SECONDARY_MODES.filter(
            (item) =>
              ![
                "progress",
                "goals",
                "data",
                "history",
                "exercises",
              ].includes(item.id),
          ).map((item) => {
            const visible = hiddenModificationModes[item.id] !== true;

            return (
              <button
                key={item.id}
                type="button"
                role="menuitemcheckbox"
                aria-checked={visible}
                aria-pressed={visible}
                aria-label={`${item.label}: ${visible ? "إخفاء التعديلات" : "إظهار التعديلات"}`}
                title={`${item.label}: ${visible ? "إخفاء تعديلات النشاط" : "إظهار تعديلات النشاط"}`}
                className={
                  visible
                    ? "shrink-0 rounded-lg border bg-[var(--foreground)] px-2 py-2 text-sm text-[var(--background)]"
                    : "shrink-0 rounded-lg border px-2 py-2 text-sm"
                }
                onClick={() =>
                  setHiddenModificationModes((current) => ({
                    ...current,
                    [item.id]: current[item.id] !== true,
                  }))
                }
              >
                <MushafIcon
                  name={emojiToIconName(item.icon)}
                  size={14}
                />
              </button>
            );
          })}
        </div>
      ) : secondaryMode !== "history" &&
        secondaryMode !== "tarteel1" &&
        secondaryMode !== "tarteel2" ? (
        <>
          {[
            { id: "highlight", label: "تظليل", icon: "🖍️" },
            { id: "colors", label: "تلوين", icon: "🎨" },
            { id: "underline", label: "تسطير", icon: "〰️" },
          ].map((option) => {
            const key = `${secondaryMode}:${option.id}`;
            const previewingOriginal =
              previewOriginalOptions[key] === true;
            const enabled = !previewingOriginal;

            return (
              <button
                data-toolbar-labeled="true"
                key={option.id}
                type="button"
                aria-label={`اختصار سريع: ${option.label}`}
                title={`${option.label}: ${previewingOriginal ? "الأصل معروض" : "عرض الأصل"}`}
                aria-pressed={previewingOriginal}
                className={
                  option.id === "highlight" ||
                  option.id === "colors" ||
                  option.id === "underline"
                    ? "flex h-22 w-22 shrink-0 items-center justify-center border-0 bg-transparent p-0 shadow-none"
                    : enabled
                      ? "rounded-lg border bg-[var(--foreground)] px-2 py-2 text-sm text-[var(--background)]"
                      : "rounded-lg border px-2 py-2 text-sm"
                }
                onClick={() => toggleOriginalPreview(option.id)}
              >
                {option.id === "highlight" ? (
                  <img
                    src={
                      enabled
                        ? "/icons/boutons/tadlil-on.png"
                        : "/icons/boutons/tadlil-off.png"
                    }
                    alt=""
                    aria-hidden="true"
                    className="h-20 w-20 object-contain"
                  />
                ) : option.id === "colors" ||
                  option.id === "underline" ? (
                  <img
                    src={
                      option.id === "colors"
                        ? enabled
                          ? "/icons/boutons/talwin-on.png"
                          : "/icons/boutons/talwin-off.png"
                        : enabled
                          ? "/icons/boutons/tastir-on.png"
                          : "/icons/boutons/tastir-off.png"
                    }
                    alt=""
                    aria-hidden="true"
                    className="h-20 w-20 object-contain"
                  />
                ) : (
                  <MushafIcon
                    name={emojiToIconName(option.icon)}
                    size={14}
                  />
                )}{" "}
                {option.id === "highlight" ||
                option.id === "colors" ||
                option.id === "underline" ? (
                  <span data-toolbar-label>{option.label}</span>
                ) : (
                  option.label
                )}
              </button>
            );
          })}
        </>
      ) : null}
    </>
  );
}
