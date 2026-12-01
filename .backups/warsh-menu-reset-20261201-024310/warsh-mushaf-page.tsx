"use client";

import { useEffect, useState } from "react";
import { MushafSecondaryModeMenu } from "./mushaf-secondary-mode-menu";
import {
  SECONDARY_MODES,
  MODE_BUTTON_IMAGES,
} from "./mushaf-mode-config";

type WarshLine = {
  lineNumber: number;
  type: "surah-title" | "ayah";
  text: string;
};

type WarshPageState =
  | { status: "loading" }
  | { status: "error" }
  | { status: "ready"; lines: WarshLine[] };

type WarshMushafPageProps = {
  pageNumber: number;
  mushafId: number;
  riwayaId: number;
};

export function WarshMushafPage({
  pageNumber,
  mushafId,
  riwayaId,
}: WarshMushafPageProps) {
  const [pageState, setPageState] = useState<WarshPageState>({
    status: "loading",
  });

  const [secondaryMenuExpanded, setSecondaryMenuExpanded] = useState(false);
  const [selectedSecondaryMode, setSelectedSecondaryMode] =
    useState("qiraa");

  useEffect(() => {
    let cancelled = false;

    async function loadPage() {
      setPageState({ status: "loading" });

      try {
        const filename = `page-${String(pageNumber).padStart(3, "0")}.html`;

        const response = await fetch(
          `/warsh2-html/pages/${filename}`,
        );

        if (!response.ok) {
          throw new Error(`Chargement impossible : HTTP ${response.status}`);
        }

        const html = await response.text();
        const document = new DOMParser().parseFromString(
          html,
          "text/html",
        );

        const elements = Array.from(
          document.querySelectorAll<HTMLElement>(
            ".warsh-lines > .warsh-line",
          ),
        );

        if (elements.length === 0) {
          throw new Error("Aucune ligne Warsh dans le fichier.");
        }

        const lines: WarshLine[] = elements.map((element, index) => {
          const isSurahTitle = element.classList.contains("surah-title");

          const text = isSurahTitle
            ? element.querySelector(".surah-title-text")?.textContent ?? ""
            : element.textContent ?? "";

          return {
            lineNumber:
              Number(element.getAttribute("data-line")) || index + 1,
            type: isSurahTitle ? "surah-title" : "ayah",
            text,
          };
        });

        if (lines.some((line) => line.text.length === 0)) {
          throw new Error("Une ligne Warsh est vide.");
        }

        if (!cancelled) {
          setPageState({
            status: "ready",
            lines,
          });
        }
      } catch {
        if (!cancelled) {
          setPageState({ status: "error" });
        }
      }
    }

    void loadPage();

    return () => {
      cancelled = true;
    };
  }, [pageNumber]);

  return (
    <div
      className="mx-auto w-full max-w-3xl pb-24"
      dir="rtl"
    >



      <MushafSecondaryModeMenu
        expanded={secondaryMenuExpanded}
        selectedMode={selectedSecondaryMode}
        modes={SECONDARY_MODES}
        getImage={(modeId) =>
          MODE_BUTTON_IMAGES[modeId] ?? MODE_BUTTON_IMAGES.qiraa
        }
        onExpandedChange={setSecondaryMenuExpanded}
        onSelectedModeChange={setSelectedSecondaryMode}
      />

      <article
      className="mx-auto max-w-3xl rounded-xl border border-[var(--border)] bg-[var(--background)] p-2 sm:p-8"
      dir="rtl"
      data-mushaf-page={pageNumber}
      data-mushaf-id={mushafId}
      data-mushaf-riwaya={riwayaId}
    >
      {pageState.status === "loading" && (
        <p role="status" className="p-8 text-center text-sm">
          تحميل صفحة المصحف...
        </p>
      )}

      {pageState.status === "error" && (
        <p
          role="alert"
          className="rounded-lg border border-[var(--border)] p-8 text-center text-sm"
        >
          تعذر تحميل صفحة المصحف. يرجى تحديث الصفحة.
        </p>
      )}

      {pageState.status === "ready" && (
        <div
          className="warsh-mushaf-lines"
          data-mushaf-lines={pageState.lines.length}
        >
          {pageState.lines.map((line) => {
            if (line.type === "surah-title") {
              return (
                <div
                  key={`${line.lineNumber}-title`}
                  className="warsh-mushaf-line warsh-mushaf-surah-title"
                  data-mushaf-line
                  data-mushaf-line-type="surah_name"
                  data-mushaf-line-number={line.lineNumber}
                >
                  <img
                    className="warsh-mushaf-surah-frame"
                    src="/warsh2-html/assets/border-aya.png"
                    alt=""
                    aria-hidden="true"
                  />
                  <span className="warsh-mushaf-surah-text" dir="rtl">
                    {line.text}
                  </span>
                </div>
              );
            }

            return (
              <div
                key={`${line.lineNumber}-ayah`}
                className="warsh-mushaf-line"
                dir="rtl"
                data-mushaf-line
                data-mushaf-line-type="ayah"
                data-mushaf-line-number={line.lineNumber}
              >
                {line.text}
              </div>
            );
          })}
        </div>
      )}
      </article>
    </div>
  );
}
