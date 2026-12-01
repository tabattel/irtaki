"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import type {
  ComponentProps,
  Dispatch,
  SetStateAction,
} from "react";

import { getSurahs } from "@/lib/api/quran";
import type { AyahDto } from "@/lib/api/quran";

import {
  SECONDARY_MODES,
  MODE_BUTTON_IMAGES,
  QURAN_ACTIVITY_MODES,
  type SecondaryMode,
} from "./mushaf-mode-config";

import { MushafIcon, type MushafIconName } from "./mushaf-icon";
import { MushafSilentTrackingControl } from "./mushaf-silent-tracking-control";
import { MushafToolbarModifications } from "./mushaf-toolbar-modifications";
import { MushafAdaaPicker } from "./mushaf-adaa-picker";
import type { MushafHistoryView } from "./mushaf-history-content";

type AdaaMode = Parameters<
  ComponentProps<typeof MushafAdaaPicker>["onSelect"]
>[0];

type Props = {
  secondaryMode: SecondaryMode;
  menuExpanded: boolean;
  menuView: "modes" | "details" | "both" | "tools";
  reciterPickerOpen: boolean;
  modePickerOpen: boolean;
  setModePickerOpen: Dispatch<SetStateAction<boolean>>;
  setReciterPickerOpen: Dispatch<SetStateAction<boolean>>;

  listeningAyahsHidden: boolean;
  toggleGlobalTextVisibility: () => void;

  activeTarteelMode: "tarteel1" | "tarteel2" | null;
  silentControlsOpen: boolean;
  setSilentControlsOpen: Dispatch<SetStateAction<boolean>>;

  mushafId: number;
  pageNumber: number;
  ayahs: AyahDto[];
  surahs: Awaited<ReturnType<typeof getSurahs>>;
  riwayaId: number;

  getStoredActiveLearnerId: () => string | null;
  getMushafStorageItem: (key: string) => string | null;
  setMushafStorageItem: (key: string, value: string) => void;

  onAdaaSelect: (mode: AdaaMode) => void;

  navigateAyah: (delta: number) => void;
  isPlaying: boolean;
  togglePlayback: () => void;
  onStopPlayback: () => void;

  ayahRepeatToolbarOpen: boolean;
  setAyahRepeatToolbarOpen: Dispatch<SetStateAction<boolean>>;
  selectionRepeatToolbarOpen: boolean;
  setSelectionRepeatToolbarOpen: Dispatch<SetStateAction<boolean>>;

  ayahRepeatCount: string;
  setAyahRepeatCount: Dispatch<SetStateAction<string>>;
  selectionRepeatCount: string;
  setSelectionRepeatCount: Dispatch<SetStateAction<string>>;
  repeatValues: readonly string[];

  playbackRate: number;
  cyclePlaybackRate: () => void;

  hiddenModificationModes: Record<string, boolean>;
  setHiddenModificationModes: Dispatch<
    SetStateAction<Record<string, boolean>>
  >;

  emojiToIconName: (emoji: string) => MushafIconName;
  previewOriginalOptions: Record<string, boolean>;
  toggleOriginalPreview: (optionId: string) => void;

  historyView: MushafHistoryView;
  setHistoryView: Dispatch<SetStateAction<MushafHistoryView>>;

  moreMenuOpen: boolean;
  setMoreMenuOpen: Dispatch<SetStateAction<boolean>>;
};

export function MushafSecondaryToolbar(props: Props) {
  const {
    secondaryMode,
    menuExpanded,
    menuView,
    reciterPickerOpen,
    modePickerOpen,
    setModePickerOpen,
    setReciterPickerOpen,
    listeningAyahsHidden,
    toggleGlobalTextVisibility,
    activeTarteelMode,
    silentControlsOpen,
    setSilentControlsOpen,
    mushafId,
    pageNumber,
    ayahs,
    surahs,
    riwayaId,
    getStoredActiveLearnerId,
    getMushafStorageItem,
    setMushafStorageItem,
    onAdaaSelect,
    navigateAyah,
    isPlaying,
    togglePlayback,
    onStopPlayback,
    ayahRepeatToolbarOpen,
    setAyahRepeatToolbarOpen,
    selectionRepeatToolbarOpen,
    setSelectionRepeatToolbarOpen,
    ayahRepeatCount,
    setAyahRepeatCount,
    selectionRepeatCount,
    setSelectionRepeatCount,
    repeatValues,
    playbackRate,
    cyclePlaybackRate,
    hiddenModificationModes,
    setHiddenModificationModes,
    emojiToIconName,
    previewOriginalOptions,
    toggleOriginalPreview,
    historyView,
    setHistoryView,
    moreMenuOpen,
    setMoreMenuOpen,
  } = props;

  const REPEAT_VALUES = repeatValues;

  type RepeatMenuPosition = {
    left: number;
    bottom: number;
  };

  const ayahRepeatButtonRef = useRef<HTMLButtonElement>(null);
  const selectionRepeatButtonRef = useRef<HTMLButtonElement>(null);

  const [ayahRepeatMenuPosition, setAyahRepeatMenuPosition] =
    useState<RepeatMenuPosition | null>(null);
  const [selectionRepeatMenuPosition, setSelectionRepeatMenuPosition] =
    useState<RepeatMenuPosition | null>(null);

  useEffect(() => {
    const updatePositions = () => {
      const calculatePosition = (
        button: HTMLButtonElement | null,
      ): RepeatMenuPosition | null => {
        if (!button) return null;

        const rect = button.getBoundingClientRect();
        const popupWidth = 192;
        const left = rect.left + rect.width / 2 - popupWidth / 2;

        return {
          left: Math.max(
            8,
            Math.min(left, Math.max(8, window.innerWidth - popupWidth - 8)),
          ),
          bottom: Math.max(8, window.innerHeight - rect.top + 8),
        };
      };

      setAyahRepeatMenuPosition(
        ayahRepeatToolbarOpen
          ? calculatePosition(ayahRepeatButtonRef.current)
          : null,
      );

      setSelectionRepeatMenuPosition(
        selectionRepeatToolbarOpen
          ? calculatePosition(selectionRepeatButtonRef.current)
          : null,
      );
    };

    updatePositions();

    window.addEventListener("resize", updatePositions);
    window.addEventListener("scroll", updatePositions, true);

    return () => {
      window.removeEventListener("resize", updatePositions);
      window.removeEventListener("scroll", updatePositions, true);
    };
  }, [ayahRepeatToolbarOpen, selectionRepeatToolbarOpen]);

  return (
            <div
              data-menu-toolbar
              data-wrap={menuExpanded && menuView === "tools" ? "true" : undefined}
              className={`flex items-center ${
                menuExpanded && menuView === "tools"
                  ? "flex-wrap justify-center gap-1.5"
                  : "w-full min-w-0 flex-nowrap gap-1 overflow-x-auto overflow-y-hidden"
              }`}
            >
                <button
                  type="button"
                  data-menu-opener
                  aria-label={
                    SECONDARY_MODES.find((mode) => mode.id === secondaryMode)
                      ?.label
                  }
                  title={
                    SECONDARY_MODES.find((mode) => mode.id === secondaryMode)
                      ?.label
                  }
                  style={{
                    width: 72,
                    height: 72,
                    minWidth: 72,
                    minHeight: 72,
                    padding: 0,
                    border: 0,
                    borderRadius: 0,
                    background: "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  aria-expanded={modePickerOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setModePickerOpen((open) => !open);
                    setReciterPickerOpen(false);
                  }}
                >
                  <img
                    src={MODE_BUTTON_IMAGES[secondaryMode]}
                    alt=""
                    aria-hidden="true"
                    width={72}
                    height={72}
                    style={{
                      width: 72,
                      height: 72,
                      objectFit: "contain",
                    }}
                  />
                </button>

                <button data-toolbar-labeled="true"
                  type="button"
                  className="flex h-22 w-22 shrink-0 items-center justify-center"
                  aria-label={
                    listeningAyahsHidden
                      ? "إظهار آيات الصفحة"
                      : "إخفاء آيات الصفحة"
                  }
                  title={
                    listeningAyahsHidden
                      ? "إظهار آيات الصفحة"
                      : "إخفاء آيات الصفحة"
                  }
                  aria-pressed={listeningAyahsHidden}
                  onClick={toggleGlobalTextVisibility}
                >
                  <img
              src={listeningAyahsHidden ? "/icons/boutons/cacher.png" : "/icons/boutons/afficher.png"}
              alt=""
              aria-hidden="true"
              className="h-20 w-20 object-contain"
            />
                  <span data-toolbar-label>{listeningAyahsHidden ? "إظهار" : "إخفاء"}</span>
</button>


                  {secondaryMode !== "listening" && (
                    <>
                      <MushafAdaaPicker
                        selectedMode={activeTarteelMode ?? "silence"}
                        onSelect={onAdaaSelect}
                      />
                        {QURAN_ACTIVITY_MODES.has(secondaryMode) &&
                            secondaryMode !== "listening" &&
                            activeTarteelMode === null && (
                              <MushafSilentTrackingControl
                                isExpanded={silentControlsOpen}
                                onExpandedChange={setSilentControlsOpen}
                                key={`${mushafId}.${riwayaId}`}
                                mode={secondaryMode}
                                modeLabel={
                                  SECONDARY_MODES.find(
                                    (item) => item.id === secondaryMode,
                                  )?.label ?? secondaryMode
                                }
                                mushafId={mushafId}
                                pageNumber={pageNumber}
                                pageAyahs={ayahs}
                                surahNames={surahs.map((surah) => ({
                                  number: surah.number,
                                  name: surah.name,
                                }))}
                                riwayaId={riwayaId}
                                getLearnerId={getStoredActiveLearnerId}
                                readPreference={getMushafStorageItem}
                                writePreference={setMushafStorageItem}
                              />
                            )}

                      <div
                        id="irtaki-tarteel-inline-slot-tarteel1"
                        style={{ display: "contents" }}
                      />

                      <div
                        id="irtaki-tarteel-inline-slot-tarteel2"
                        style={{ display: "contents" }}
                      />
                    </>
                  )}

                  {secondaryMode === "listening" && (
                  <>
                    <button
                      type="button"
                      className="rounded-lg border px-2 py-1.5 text-xs min-h-[40px]"
                      aria-label="التالي"
                      onClick={() => navigateAyah(1)}
                    >
                      ⏭
                    </button>

                    <button
                      type="button"
                      className="rounded-lg border px-2 py-1.5 text-xs min-h-[40px]"
                      aria-label={isPlaying ? "إيقاف" : "تشغيل"}
                      aria-pressed={isPlaying}
                      onClick={togglePlayback}
                    >
                      {isPlaying ? <MushafIcon name="pause" size={18} /> : <MushafIcon name="play" size={18} />}
                    </button>

                    <button
                      type="button"
                      className="rounded-lg border border-red-500 px-2 py-1.5 text-xs min-h-[40px] text-red-600"
                      aria-label="إنهاء الاستماع"
                      title="إنهاء الاستماع"
                      onClick={onStopPlayback}
                    >
                      <MushafIcon name="stop" size={18} />
                    </button>

                    <button
                      type="button"
                      className="rounded-lg border px-2 py-1.5 text-xs min-h-[40px]"
                      aria-label="السابق"
                      onClick={() => navigateAyah(-1)}
                    >
                      ⏮
                    </button>

                    <div className="relative">
                      <button
                        type="button"
                        className="rounded-lg border px-2 py-1.5 text-xs"
                        ref={ayahRepeatButtonRef}
                        aria-label="عدد تكرار الآية"
                        title="عدد تكرار الآية"
                        aria-expanded={ayahRepeatToolbarOpen}
                        onClick={() => {
                          setAyahRepeatToolbarOpen((open) => !open);
                          setSelectionRepeatToolbarOpen(false);
                          setReciterPickerOpen(false);
                          setModePickerOpen(false);
                        }}
                      >
                        <span aria-hidden="true">↻¹</span>{" "}
                        {ayahRepeatCount === "n" ? "∞" : ayahRepeatCount}
                      </button>

                      {ayahRepeatToolbarOpen && ayahRepeatMenuPosition && createPortal((
                        <div
                          role="group"
                          aria-label="خيارات عدد تكرار الآية"
                          style={{
                            position: "fixed",
                            left: ayahRepeatMenuPosition.left,
                            bottom: ayahRepeatMenuPosition.bottom,
                          }}
                          className="z-[10000] grid w-48 grid-cols-5 gap-1 rounded-lg border bg-[var(--background)] p-2 shadow-lg"
                        >
                          <div className="col-span-5 text-center text-xs font-semibold">
                            تكرار الآية
                          </div>
                          {REPEAT_VALUES.map((value) => (
                            <button
                              key={value}
                              type="button"
                              aria-pressed={ayahRepeatCount === value}
                              onClick={() => {
                                setAyahRepeatCount(value);
                                setAyahRepeatToolbarOpen(false);
                              }}
                              className={
                                ayahRepeatCount === value
                                  ? "rounded-md border bg-[var(--foreground)] px-2 py-2 text-sm text-[var(--background)]"
                                  : "rounded-md border px-2 py-2 text-sm"
                              }
                            >
                              {value === "n" ? "∞" : value}
                            </button>
                          ))}
                        </div>
                      ), document.body)}
                    </div>

                    <div className="relative">
                      <button
                        type="button"
                        className="rounded-lg border px-2 py-1.5 text-xs"
                        ref={selectionRepeatButtonRef}
                        aria-label="عدد تكرار التحديد"
                        title="عدد تكرار التحديد"
                        aria-expanded={selectionRepeatToolbarOpen}
                        onClick={() => {
                          setSelectionRepeatToolbarOpen((open) => !open);
                          setAyahRepeatToolbarOpen(false);
                          setReciterPickerOpen(false);
                          setModePickerOpen(false);
                        }}
                      >
                        <span aria-hidden="true">↻▤</span>{" "}
                        {selectionRepeatCount === "n"
                          ? "∞"
                          : selectionRepeatCount}
                      </button>

                      {selectionRepeatToolbarOpen && selectionRepeatMenuPosition && createPortal((
                        <div
                          role="group"
                          aria-label="خيارات عدد تكرار التحديد"
                          style={{
                            position: "fixed",
                            left: selectionRepeatMenuPosition.left,
                            bottom: selectionRepeatMenuPosition.bottom,
                          }}
                          className="z-[10000] grid w-48 grid-cols-5 gap-1 rounded-lg border bg-[var(--background)] p-2 shadow-lg"
                        >
                          <div className="col-span-5 text-center text-xs font-semibold">
                            تكرار التحديد
                          </div>
                          {REPEAT_VALUES.map((value) => (
                            <button
                              key={value}
                              type="button"
                              aria-pressed={selectionRepeatCount === value}
                              onClick={() => {
                                setSelectionRepeatCount(value);
                                setSelectionRepeatToolbarOpen(false);
                              }}
                              className={
                                selectionRepeatCount === value
                                  ? "rounded-md border bg-[var(--foreground)] px-2 py-2 text-sm text-[var(--background)]"
                                  : "rounded-md border px-2 py-2 text-sm"
                              }
                            >
                              {value === "n" ? "∞" : value}
                            </button>
                          ))}
                        </div>
                      ), document.body)}
                    </div>

                    <button
                      type="button"
                      className="rounded-lg border px-2 py-1.5 text-xs"
                      aria-label="سرعة التشغيل"
                      onClick={cyclePlaybackRate}
                    >
                      ⏱ {playbackRate}×
                    </button>

                    <button
                      type="button"
                      className="rounded-lg border px-2 py-1.5 text-xs"
                      aria-label="اختيار القارئ"
                      aria-expanded={reciterPickerOpen}
                      onClick={() => {
                        setReciterPickerOpen((open) => !open);
                        setModePickerOpen(false);
                      }}
                    >
                      🎙️ القارئ
                    </button>
                  </>
                )}

                <MushafToolbarModifications
                  secondaryMode={secondaryMode}
                  hiddenModificationModes={hiddenModificationModes}
                  setHiddenModificationModes={setHiddenModificationModes}
                  emojiToIconName={emojiToIconName}
                  previewOriginalOptions={previewOriginalOptions}
                  toggleOriginalPreview={toggleOriginalPreview}
                />

                {secondaryMode === "history" && (
                  <div
                    className="flex flex-wrap items-center justify-center gap-1"
                    role="group"
                    aria-label="اختيار عرض السجل"
                  >
                    {[
                      { id: "day", label: "اليوم", view: "day" },
                      { id: "ayahs", label: "الآية", view: "ayahs" },
                      { id: "pages", label: "الصفحة", view: "pages" },
                      { id: "action", label: "الإجراء", view: "action" },
                      { id: "activity", label: "النشاط", view: "activity" },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        className={
                          historyView === item.view
                            ? "rounded-lg border bg-[var(--foreground)] px-2 py-2 text-sm text-[var(--background)]"
                            : "rounded-lg border px-2 py-2 text-sm"
                        }
                        aria-pressed={historyView === item.view}
                        aria-label={`history-view-${item.id}`}
                        title={item.label}
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setModePickerOpen(false);
                          setReciterPickerOpen(false);
                          setHistoryView(item.view as MushafHistoryView);
                        }}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}

              <button
                  type="button"
                  className={
                    moreMenuOpen
                      ? "rounded-lg border bg-[var(--foreground)] px-3 py-2 text-[var(--background)]"
                      : "rounded-lg border px-3 py-2"
                  }
                  aria-label="المزيد من الخيارات"
                  aria-expanded={moreMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setMoreMenuOpen((open) => !open);
                    setModePickerOpen(false);
                    setReciterPickerOpen(false);
                  }}
                >
                  <img
                    src="/icons/boutons/detail.png"
                    alt=""
                    aria-hidden="true"
                    width={40}
                    height={40}
                    className="h-10 w-10 object-contain"
                  />
                </button>
              </div>
  );
}
