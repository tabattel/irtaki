"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

import { MushafLearnerIndicator } from "@/components/quran/mushaf/mushaf-learner-indicator";

type Riwaya = {
  id: number;
  name?: string | null;
  latinName?: string | null;
};

type MushafDisplayMode = "text" | "pages";

function openAccountPanel() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("irtaki:open-account-panel"));
  }
}

export function MushafContextHeader() {
  const pathname = usePathname();
  const match = pathname?.match(/\/coran\/(\d+)/);
  const riwayaId = match ? Number(match[1]) : null;

  const [riwayaName, setRiwayaName] = useState<string | null>(null);

  useEffect(() => {
    if (!riwayaId || Number.isNaN(riwayaId)) {
      setRiwayaName(null);
      return;
    }

    let cancelled = false;

    fetch(`/api/riwayat/${riwayaId}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (cancelled) return;
        const riwaya = payload?.data as Riwaya | undefined;
        const resolved =
          riwaya?.name ??
          riwaya?.latinName ??
          (riwayaId === 10 ? "حفص عن عاصم" : null);
        setRiwayaName(resolved);
      })
      .catch(() => {
        if (!cancelled) setRiwayaName(null);
      });

    return () => {
      cancelled = true;
    };
  }, [riwayaId]);

  if (!riwayaId || Number.isNaN(riwayaId)) {
    return null;
  }

  return (
    <div
      className="mb-3 overflow-hidden rounded-xl border border-[var(--jannah-gold)]/50 bg-gradient-to-l from-[var(--jannah-cream)] via-white to-[var(--jannah-cream)]/70 shadow-sm"
      dir="rtl"
    >
      <div className="flex items-center justify-between gap-2 px-3 py-3">
        <div className="min-w-0 flex-1">
          <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[var(--jannah-gold)]">
            المصحف
          </div>
          <div className="truncate text-lg font-bold leading-tight text-[var(--jannah-green)]">
            {riwayaName ?? (riwayaId === 10 ? "حفص عن عاصم" : "")}
          </div>
        </div>

        <div
          role="button"
          tabIndex={0}
          onClick={openAccountPanel}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              openAccountPanel();
            }
          }}
          aria-label="فتح لوحة الحساب"
          className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--jannah-gold)]/60 bg-white px-2.5 py-1.5 text-sm font-semibold text-[var(--jannah-green)] shadow-sm transition hover:bg-[var(--jannah-cream)] hover:shadow active:scale-95"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="12" cy="8" r="4" />
            <path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
          </svg>
          <MushafLearnerIndicator />
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-3 w-3 opacity-60"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d="M6 9l6 6 6-6" />
          </svg>
        </div>
      </div>
    </div>
  );
}


function isSameRoute(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

function getStaticCompactTitle(pathname: string | null): string | null {
  const path = pathname ?? "/";

  if (path === "/") return "الرئيسية";

  const routes: Array<{ path: string; title: string }> = [
    { path: "/suivis", title: "إنجازاتي" },
    { path: "/statistiques", title: "تقدمي" },
    { path: "/exercices", title: "التمارين" },
    { path: "/donnees", title: "البيانات" },
    { path: "/dashboard", title: "لوحة التحكم" },
    { path: "/coran/compte", title: "الحساب" },
  ];

  for (const route of routes) {
    if (isSameRoute(path, route.path)) {
      return route.title;
    }
  }

  if (path === "/coran") return "المصحف";

  return null;
}

// Header compact global : titre de la page ou nom du Mushaf,
// avec le compte utilisateur toujours disponible sur mobile.
export function MushafBarHeader() {
  const pathname = usePathname();

  const match = pathname?.match(/^\/coran\/(\d+)(?:\/|$)/);
  const riwayaId = match ? Number(match[1]) : null;

  const staticTitle = getStaticCompactTitle(pathname);

  const displayModeStorageKey =
    riwayaId === null
      ? null
      : `irtaki.mushaf.display-mode.v1.${riwayaId}`;

  const [displayMode, setDisplayMode] =
    useState<MushafDisplayMode>("text");

  useEffect(() => {
    if (displayModeStorageKey === null) {
      setDisplayMode("text");
      return;
    }

    try {
      setDisplayMode(
        window.localStorage.getItem(displayModeStorageKey) === "pages"
          ? "pages"
          : "text",
      );
    } catch {
      setDisplayMode("text");
    }
  }, [displayModeStorageKey]);

  const [resolved, setResolved] = useState<{
    id: number;
    name: string | null;
  } | null>(null);

  const [detectedTitle, setDetectedTitle] = useState<{
    pathname: string;
    title: string | null;
  } | null>(null);

  // Chargement du nom réel de la riwaya.
  useEffect(() => {
    if (riwayaId === null || Number.isNaN(riwayaId)) {
      setResolved(null);
      return;
    }

    let cancelled = false;

    fetch(`/api/riwayat/${riwayaId}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload) => {
        if (cancelled) return;

        const riwaya = payload?.data as
          | (Riwaya & {
              fullName?: string | null;
              shortName?: string | null;
            })
          | undefined;

        setResolved({
          id: riwayaId,
          name:
            riwaya?.name?.trim() ||
            riwaya?.fullName?.trim() ||
            riwaya?.shortName?.trim() ||
            riwaya?.latinName?.trim() ||
            (riwayaId === 10 ? "حفص عن عاصم" : null),
        });
      })
      .catch(() => {
        if (!cancelled) {
          setResolved({ id: riwayaId, name: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [riwayaId]);

  // Pour les autres pages, récupération du titre réel du h1.
  // MutationObserver permet aussi de suivre les titres chargés après navigation.
  useEffect(() => {
    const currentPath = pathname ?? "/";

    if (riwayaId !== null || staticTitle !== null) {
      setDetectedTitle(null);
      return;
    }

    const main = document.querySelector("main");

    if (!main) {
      setDetectedTitle({ pathname: currentPath, title: null });
      return;
    }

    function updateTitle() {
      const heading = main?.querySelector("h1");
      const title = heading?.textContent
        ?.replace(/\s+/g, " ")
        .trim();

      setDetectedTitle({
        pathname: currentPath,
        title: title || null,
      });
    }

    updateTitle();

    const observer = new MutationObserver(updateTitle);

    observer.observe(main, {
      childList: true,
      subtree: true,
      characterData: true,
    });

    return () => {
      observer.disconnect();
    };
  }, [pathname, riwayaId, staticTitle]);

  const isMushaf = riwayaId !== null;

  const mushafName =
    resolved?.id === riwayaId && resolved.name
      ? resolved.name
      : riwayaId === 10
        ? "حفص عن عاصم"
        : "المصحف";

  const pageTitle =
    isMushaf
      ? mushafName
      : staticTitle ??
        (detectedTitle?.pathname === (pathname ?? "/")
          ? detectedTitle.title
          : null) ??
        "الصفحة الحالية";

  function selectMushafDisplayMode(mode: MushafDisplayMode) {
    if (riwayaId === null) return;

    setDisplayMode(mode);

    if (displayModeStorageKey !== null) {
      try {
        window.localStorage.setItem(displayModeStorageKey, mode);
      } catch {
        // Le sélecteur reste utilisable si le stockage est indisponible.
      }
    }

    window.dispatchEvent(
      new CustomEvent("irtaki:mushaf-display-mode-change", {
        detail: { riwayaId, mode },
      }),
    );
  }

  return (
    <div
      className="flex min-w-0 flex-1 items-center gap-1"
      dir="rtl"
    >
      {isMushaf && (
        <button
          type="button"
          onClick={() => selectMushafDisplayMode("pages")}
          aria-label="عرض صفحات المصحف"
          aria-pressed={displayMode === "pages"}
          className={[
            "shrink-0 rounded-md border px-1.5 py-1.5",
            "text-[10px] font-bold leading-none transition",
            "focus-visible:outline-none focus-visible:ring-2",
            "focus-visible:ring-[var(--jannah-gold)]",
            displayMode === "pages"
              ? "border-[var(--jannah-green)] bg-[var(--jannah-green)] text-white"
              : "border-[var(--jannah-gold)]/50 bg-white text-[var(--jannah-green)]",
          ].join(" ")}
        >
          صفحات
        </button>
      )}

      <div className="min-w-0 flex-1 text-center">
        <div className="text-[9px] font-semibold leading-none tracking-[0.15em] text-[var(--jannah-gold)]">
          {isMushaf ? "المصحف" : "الصفحة"}
        </div>

        <div
          className="truncate text-sm font-bold leading-tight text-[var(--jannah-green)]"
          aria-live="polite"
        >
          {pageTitle}
        </div>
      </div>

      {isMushaf && (
        <button
          type="button"
          onClick={() => selectMushafDisplayMode("text")}
          aria-label="عرض نص المصحف"
          aria-pressed={displayMode === "text"}
          className={[
            "shrink-0 rounded-md border px-1.5 py-1.5",
            "text-[10px] font-bold leading-none transition",
            "focus-visible:outline-none focus-visible:ring-2",
            "focus-visible:ring-[var(--jannah-gold)]",
            displayMode === "text"
              ? "border-[var(--jannah-green)] bg-[var(--jannah-green)] text-white"
              : "border-[var(--jannah-gold)]/50 bg-white text-[var(--jannah-green)]",
          ].join(" ")}
        >
          نص
        </button>
      )}

      <button
        type="button"
        onClick={openAccountPanel}
        aria-label="فتح لوحة الحساب"
        className="flex min-w-0 max-w-[45%] shrink cursor-pointer items-center gap-1 overflow-hidden whitespace-nowrap rounded-full border border-[var(--jannah-gold)]/60 bg-white px-2 py-1 text-xs font-semibold text-[var(--jannah-green)] shadow-sm transition hover:bg-[var(--jannah-cream)] active:scale-95"
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-4 w-4 shrink-0"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 4-7 8-7s8 3 8 7" />
        </svg>

        <MushafLearnerIndicator />

        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="h-3 w-3 shrink-0 opacity-60"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
        >
          <path d="M6 9l6 6 6-6" />
        </svg>
      </button>
    </div>
  );
}
