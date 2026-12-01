"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type HadefTargetSummary = {
  scope?: string;
  _count?: {
    ayahs?: number;
  };
};

type HadefItem = {
  id: string;
  title: string;
  description?: string | null;
  nachat?: string | null;
  status?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  targets?: HadefTargetSummary[] | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

function isHadef(value: unknown): value is HadefItem {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.title === "string"
  );
}

const NACHAT_LABELS: Record<string, string> = {
  qiraa: "القراءة",
  listen: "الاستماع",
  tartil: "الترتيل",
  talkin: "التلقين",
  memorize: "الحفظ",
  tathbit: "التثبيت",
  revise: "المراجعة",
  tadabbur: "التدبر",
  khatma: "الختمة",
  tahajjud: "التهجد",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "مسودة",
  active: "نشط",
  paused: "متوقف مؤقتًا",
  completed: "مكتمل",
  cancelled: "ملغى",
  archived: "مؤرشف",
};

const ERROR_LABELS: Record<string, string> = {
  UNAUTHORIZED: "يرجى تسجيل الدخول أولاً.",
  LEARNER_NOT_FOUND: "المستخدم الحالي غير موجود أو لا تملك صلاحية الوصول إليه.",
  LEARNER_ID_REQUIRED: "يرجى اختيار المستخدم الحالي من قائمة الحساب.",
  INTERNAL_SERVER_ERROR: "تعذر تحميل الأهداف بسبب خطأ في الخادم.",
};

function formatDate(value?: string | null): string | null {
  if (!value) return null;

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;

  return new Intl.DateTimeFormat("ar", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(date);
}

function getTargetAyahCount(hadef: HadefItem): number {
  return (hadef.targets ?? []).reduce(
    (total, target) => total + (target._count?.ayahs ?? 0),
    0,
  );
}

export default function HadefsPage() {
  const [learnerId, setLearnerId] = useState<string | null>(null);
  const [hadefs, setHadefs] = useState<HadefItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    function syncLearner() {
      try {
        const stored = window.localStorage.getItem("irtaki.activeLearnerId");
        setLearnerId(stored?.trim() || null);
      } catch {
        setLearnerId(null);
      }
    }

    syncLearner();

    window.addEventListener("storage", syncLearner);
    window.addEventListener("irtaki:learner-changed", syncLearner);

    return () => {
      window.removeEventListener("storage", syncLearner);
      window.removeEventListener("irtaki:learner-changed", syncLearner);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function loadHadefs() {
      setHadefs([]);
      setError(null);

      if (!learnerId) {
        setLoading(false);
        return;
      }

      setLoading(true);

      try {
        const query = new URLSearchParams({ learnerId });

        const response = await fetch(`/api/hadefs?${query.toString()}`, {
          method: "GET",
          cache: "no-store",
          credentials: "include",
        });

        const payload: unknown = await response.json().catch(() => null);

        if (!response.ok) {
          const code =
            isRecord(payload) && typeof payload.error === "string"
              ? payload.error
              : "INTERNAL_SERVER_ERROR";

          throw new Error(
            ERROR_LABELS[code] ?? "تعذر تحميل الأهداف.",
          );
        }

        const items =
          isRecord(payload) && Array.isArray(payload.hadefs)
            ? payload.hadefs.filter(isHadef)
            : [];

        if (!cancelled) {
          setHadefs(items);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "تعذر الاتصال بالخادم.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadHadefs();

    return () => {
      cancelled = true;
    };
  }, [learnerId, reloadVersion]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 py-4" dir="rtl">
      <header className="space-y-2">
        <p className="text-sm font-semibold text-[var(--jannah-gold)]">
          IRTAKI
        </p>

        <h1 className="text-2xl font-bold text-[var(--jannah-green)] sm:text-3xl">
          أهداف Ahdaf
        </h1>

        <p className="text-sm leading-7 text-[var(--muted)]">
          متابعة الأهداف والبرامج المرتبطة بالمستخدم الحالي.
        </p>
      </header>

      {!learnerId ? (
        <section className="space-y-3 rounded-xl border border-[var(--border)] p-5">
          <h2 className="font-bold text-[var(--jannah-green)]">
            لم يتم تحديد المستخدم الحالي
          </h2>

          <p className="text-sm leading-7 text-[var(--muted)]">
            اختر الحساب الرئيسي أو أحد الحسابات المرتبطة قبل عرض الأهداف.
          </p>

          <Link
            href="/coran/compte"
            className="inline-flex min-h-11 items-center rounded-lg border border-[var(--jannah-gold)] px-4 py-2 font-semibold text-[var(--jannah-green)] transition hover:bg-[var(--jannah-cream)]"
          >
            فتح الحساب واختيار المستخدم
          </Link>
        </section>
      ) : loading ? (
        <div
          className="rounded-xl border border-[var(--border)] p-6 text-center text-sm text-[var(--muted)]"
          role="status"
        >
          جارٍ تحميل الأهداف...
        </div>
      ) : error ? (
        <section className="space-y-3 rounded-xl border border-red-300 p-5">
          <p className="text-sm leading-7 text-red-700">{error}</p>

          <button
            type="button"
            onClick={() => setReloadVersion((version) => version + 1)}
            className="min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--surface)]"
          >
            إعادة المحاولة
          </button>
        </section>
      ) : hadefs.length === 0 ? (
        <section className="space-y-2 rounded-xl border border-[var(--border)] p-6 text-center">
          <h2 className="font-bold text-[var(--jannah-green)]">
            لا توجد أهداف بعد
          </h2>

          <p className="text-sm leading-7 text-[var(--muted)]">
            لا توجد أهداف مسجلة لهذا المستخدم الحالي.
          </p>
        </section>
      ) : (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-bold text-[var(--jannah-green)]">
              قائمة الأهداف
            </h2>

            <span className="text-sm text-[var(--muted)]">
              {hadefs.length} هدف
            </span>
          </div>

          <div className="grid gap-3">
            {hadefs.map((hadef) => {
              const startDate = formatDate(hadef.startDate);
              const endDate = formatDate(hadef.endDate);
              const ayahCount = getTargetAyahCount(hadef);

              return (
                <article
                  key={hadef.id}
                  className="space-y-3 rounded-xl border border-[var(--border)] bg-[var(--background)] p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="font-bold text-[var(--jannah-green)]">
                      {hadef.title}
                    </h3>

                    {hadef.status ? (
                      <span className="rounded-full border border-[var(--border)] px-3 py-1 text-xs">
                        {STATUS_LABELS[hadef.status] ?? hadef.status}
                      </span>
                    ) : null}
                  </div>

                  {hadef.description ? (
                    <p className="whitespace-pre-wrap text-sm leading-7 text-[var(--muted)]">
                      {hadef.description}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-[var(--muted)]">
                    {hadef.nachat ? (
                      <span>
                        النشاط: {NACHAT_LABELS[hadef.nachat] ?? hadef.nachat}
                      </span>
                    ) : null}

                    {ayahCount > 0 ? (
                      <span>عدد الآيات المستهدفة: {ayahCount}</span>
                    ) : null}

                    {startDate ? <span>البداية: {startDate}</span> : null}
                    {endDate ? <span>النهاية: {endDate}</span> : null}
                  </div>
                </article>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setReloadVersion((version) => version + 1)}
            className="min-h-11 rounded-lg border border-[var(--border)] px-4 py-2 text-sm font-semibold transition hover:bg-[var(--surface)]"
          >
            تحديث القائمة
          </button>
        </section>
      )}
    </div>
  );
}
