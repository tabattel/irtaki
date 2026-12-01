"use client";

import type { Dispatch, MutableRefObject, SetStateAction } from "react";
import type { getSurahs } from "@/lib/api/quran";

type Surah = Awaited<ReturnType<typeof getSurahs>>[number];

type MushafAudioRangePanelProps = {
  TOTAL_PAGES: number;
  surahs: Surah[];

  audioStartSurah: string;
  audioStartAyah: string;
  audioEndSurah: string;
  audioEndAyah: string;

  audioStartSurahQuery: string;
  audioEndSurahQuery: string;

  audioStartSurahPickerOpen: boolean;
  audioEndSurahPickerOpen: boolean;
  audioStartSurahPickerQuery: string;
  audioEndSurahPickerQuery: string;

  audioStartPage: string;
  audioEndPage: string;

  setAudioStartPage: Dispatch<SetStateAction<string>>;
  setAudioEndPage: Dispatch<SetStateAction<string>>;

  setAudioStartAyah: Dispatch<SetStateAction<string>>;
  setAudioEndAyah: Dispatch<SetStateAction<string>>;

  setAudioStartSurahPickerOpen: Dispatch<SetStateAction<boolean>>;
  setAudioEndSurahPickerOpen: Dispatch<SetStateAction<boolean>>;

  setAudioStartSurahPickerQuery: Dispatch<SetStateAction<string>>;
  setAudioEndSurahPickerQuery: Dispatch<SetStateAction<string>>;

  audioRangeUserModifiedRef: MutableRefObject<boolean>;

  getFilteredAudioSurahs: (query: string) => Surah[];
  getAudioSurahLabel: (surah: Surah) => string;

  changeAudioStartSurah: (value: string) => void;
  changeAudioEndSurah: (value: string) => void;

  applyAudioPages: (
    startPageValue?: string,
    endPageValue?: string,
  ) => Promise<void>;

  onApplyAyahRange: () => void;
};

export function MushafAudioRangePanel({
  TOTAL_PAGES,
  surahs,

  audioStartSurah,
  audioStartAyah,
  audioEndSurah,
  audioEndAyah,

  audioStartSurahQuery,
  audioEndSurahQuery,

  audioStartSurahPickerOpen,
  audioEndSurahPickerOpen,
  audioStartSurahPickerQuery,
  audioEndSurahPickerQuery,

  audioStartPage,
  audioEndPage,

  setAudioStartPage,
  setAudioEndPage,
  setAudioStartAyah,
  setAudioEndAyah,

  setAudioStartSurahPickerOpen,
  setAudioEndSurahPickerOpen,
  setAudioStartSurahPickerQuery,
  setAudioEndSurahPickerQuery,

  audioRangeUserModifiedRef,

  getFilteredAudioSurahs,
  getAudioSurahLabel,
  changeAudioStartSurah,
  changeAudioEndSurah,
  applyAudioPages,
  onApplyAyahRange,
}: MushafAudioRangePanelProps) {
  return (
<div
                    className="flex min-w-[min(92vw,42rem)] flex-col gap-3 border-t border-[var(--border)] pt-3"
                    role="menu"
                    aria-label="تحديد"
                  >
                    <div className="text-center text-sm font-semibold">
                      تحديد
                    </div>

                    <div className="flex flex-col gap-3">
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-3 text-sm font-semibold">
                          البداية
                        </div>
                        <label className="flex min-w-0 flex-col gap-1 text-xs">
                          الصفحة
                          <input
                            type="number"
                            min="1"
                            max={TOTAL_PAGES}
                            value={audioStartPage}
                            onChange={(event) =>
                              setAudioStartPage(event.target.value)
                            }
                            onBlur={() => {
                              setAudioEndPage(audioStartPage);
                              void applyAudioPages(
                                audioStartPage,
                                audioStartPage,
                              );
                            }}
                            className="w-full min-w-0 rounded-lg border bg-transparent px-2 py-2 text-sm"
                          />
                        </label>
                        <label className="relative flex min-w-0 flex-col gap-1 text-xs">
                          السورة
                          <input
                            role="combobox"
                            aria-label="سورة البداية"
                            aria-expanded={audioStartSurahPickerOpen}
                            aria-controls="audio-start-surah-options"
                            autoComplete="off"
                            value={audioStartSurahQuery}
                            placeholder="اسم أو رقم"
                            onFocus={() => {
                              setAudioStartSurahPickerQuery("");
                              setAudioStartSurahPickerOpen(true);
                            }}
                            onClick={() => {
                              if (!audioStartSurahPickerOpen) {
                                setAudioStartSurahPickerQuery("");
                                setAudioStartSurahPickerOpen(true);
                              }
                            }}
                            onBlur={() => setAudioStartSurahPickerOpen(false)}
                            onChange={(event) => {
                              setAudioStartSurahPickerQuery(event.target.value);
                              setAudioStartSurahPickerOpen(true);
                              changeAudioStartSurah(event.target.value);
                            }}
                            className="w-full min-w-0 rounded-lg border bg-transparent px-2 py-2 text-sm"
                          />
                          {audioStartSurahPickerOpen && (
                            <div
                              id="audio-start-surah-options"
                              role="listbox"
                              aria-label="اختيار سورة البداية"
                              className="absolute top-full right-0 left-0 z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-[var(--border)] bg-white text-gray-900 shadow-lg dark:bg-gray-900 dark:text-white"
                            >
                              {getFilteredAudioSurahs(
                                audioStartSurahPickerQuery,
                              ).map((surah) => (
                                <button
                                  key={surah.number}
                                  type="button"
                                  role="option"
                                  aria-selected={
                                    Number(audioStartSurah) === surah.number
                                  }
                                  onMouseDown={(event) =>
                                    event.preventDefault()
                                  }
                                  onClick={() => {
                                    changeAudioStartSurah(
                                      `${surah.number} - ${getAudioSurahLabel(surah)}`,
                                    );
                                    setAudioStartSurahPickerQuery("");
                                    setAudioStartSurahPickerOpen(false);
                                  }}
                                  className="block w-full px-3 py-2 text-right text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                  {surah.number} - {getAudioSurahLabel(surah)}
                                </button>
                              ))}
                              {getFilteredAudioSurahs(
                                audioStartSurahPickerQuery,
                              ).length === 0 && (
                                <div className="px-3 py-2 text-sm">
                                  لا توجد سورة مطابقة
                                </div>
                              )}
                            </div>
                          )}
                        </label>
                        <label className="flex min-w-0 flex-col gap-1 text-xs">
                          الآية
                          <input
                            type="number"
                            min="1"
                            max={
                              surahs.find(
                                (surah) =>
                                  surah.number === Number(audioStartSurah),
                              )?.numberOfAyahs ?? 1
                            }
                            value={audioStartAyah}
                            onChange={(event) => {
                              audioRangeUserModifiedRef.current = true;
                              setAudioStartAyah(event.target.value);
                            }}
                            className="w-full min-w-0 rounded-lg border bg-transparent px-2 py-2 text-sm"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-3 text-sm font-semibold">
                          النهاية
                        </div>
                        <label className="flex min-w-0 flex-col gap-1 text-xs">
                          الصفحة
                          <input
                            type="number"
                            min="1"
                            max={TOTAL_PAGES}
                            value={audioEndPage}
                            onChange={(event) =>
                              setAudioEndPage(event.target.value)
                            }
                            onBlur={() => {
                              void applyAudioPages(
                                audioStartPage,
                                audioEndPage,
                              );
                            }}
                            className="w-full min-w-0 rounded-lg border bg-transparent px-2 py-2 text-sm"
                          />
                        </label>
                        <label className="relative flex min-w-0 flex-col gap-1 text-xs">
                          السورة
                          <input
                            role="combobox"
                            aria-label="سورة النهاية"
                            aria-expanded={audioEndSurahPickerOpen}
                            aria-controls="audio-end-surah-options"
                            autoComplete="off"
                            value={
                              audioEndSurahPickerOpen
                                ? audioEndSurahPickerQuery
                                : audioEndSurahQuery
                            }
                            placeholder="اسم أو رقم"
                            onFocus={() => {
                              setAudioEndSurahPickerQuery("");
                              setAudioEndSurahPickerOpen(true);
                            }}
                            onClick={() => {
                              if (!audioEndSurahPickerOpen) {
                                setAudioEndSurahPickerQuery("");
                                setAudioEndSurahPickerOpen(true);
                              }
                            }}
                            onBlur={() => setAudioEndSurahPickerOpen(false)}
                            onChange={(event) => {
                              setAudioEndSurahPickerQuery(event.target.value);
                              setAudioEndSurahPickerOpen(true);
                            }}
                            className="w-full min-w-0 rounded-lg border bg-transparent px-2 py-2 text-sm"
                          />
                          {audioEndSurahPickerOpen && (
                            <div
                              id="audio-end-surah-options"
                              role="listbox"
                              aria-label="اختيار سورة النهاية"
                              className="absolute top-full right-0 left-0 z-50 mt-1 max-h-64 overflow-y-auto rounded-lg border border-[var(--border)] bg-white text-gray-900 shadow-lg dark:bg-gray-900 dark:text-white"
                            >
                              {getFilteredAudioSurahs(
                                audioEndSurahPickerQuery,
                              ).map((surah) => (
                                <button
                                  key={surah.number}
                                  type="button"
                                  role="option"
                                  aria-selected={
                                    Number(audioEndSurah) === surah.number
                                  }
                                  onMouseDown={(event) =>
                                    event.preventDefault()
                                  }
                                  onClick={() => {
                                    changeAudioEndSurah(
                                      `${surah.number} - ${getAudioSurahLabel(surah)}`,
                                    );
                                    setAudioEndSurahPickerQuery("");
                                    setAudioEndSurahPickerOpen(false);
                                  }}
                                  className="block w-full px-3 py-2 text-right text-sm hover:bg-gray-100 dark:hover:bg-gray-800"
                                >
                                  {surah.number} - {getAudioSurahLabel(surah)}
                                </button>
                              ))}
                              {getFilteredAudioSurahs(audioEndSurahPickerQuery)
                                .length === 0 && (
                                <div className="px-3 py-2 text-sm">
                                  لا توجد سورة مطابقة
                                </div>
                              )}
                            </div>
                          )}
                        </label>
                        <label className="flex min-w-0 flex-col gap-1 text-xs">
                          الآية
                          <input
                            type="number"
                            min="1"
                            max={
                              surahs.find(
                                (surah) =>
                                  surah.number === Number(audioEndSurah),
                              )?.numberOfAyahs ?? 1
                            }
                            value={audioEndAyah}
                            onChange={(event) => {
                              audioRangeUserModifiedRef.current = true;
                              setAudioEndAyah(event.target.value);
                            }}
                            className="w-full min-w-0 rounded-lg border bg-transparent px-2 py-2 text-sm"
                          />
                        </label>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => void applyAudioPages()}
                          className="rounded-lg border px-3 py-2 text-sm font-semibold"
                        >
                          تطبيق نطاق الصفحات
                        </button>
                        <button
                          type="button"
                          onClick={() => onApplyAyahRange()}
                          className="rounded-lg border px-3 py-2 text-sm font-semibold"
                        >
                          تطبيق نطاق الآيات
                        </button>
                      </div>
                    </div>
                  </div>
  );
}
