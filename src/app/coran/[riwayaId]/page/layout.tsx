"use client";

import type { ReactNode } from "react";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";

import { MushafPage } from "@/components/quran/mushaf/mushaf-page";

const MUSHAF_BY_RIWAYA: Readonly<Record<number, number>> = {
  2: 4,
  10: 2,
};

export default function MushafPersistentLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  const params = useParams<{
    riwayaId: string;
    page: string;
  }>();

  const searchParams = useSearchParams();

  const riwayaId = Number(params.riwayaId);
  const pageNumber = Number(params.page);

  const ayahParam = searchParams.get("ayah");
  const selectedAyahId = ayahParam ? Number(ayahParam) : undefined;

  if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > 605) {
    return (
      <div
        className="mx-auto max-w-3xl rounded-xl border border-[var(--border)] p-8 text-center"
        dir="rtl"
      >
        <h1 className="mb-3 text-xl font-bold">رقم الصفحة غير صالح</h1>
        <p className="mb-4 text-[var(--muted)]">
          رقم الصفحة يجب أن يكون بين 1 و605.
        </p>
        <Link href={`/coran/${riwayaId === 2 ? 2 : 10}/page/1`} className="underline">
          العودة إلى الصفحة الأولى
        </Link>
        {children}
      </div>
    );
  }

  const mushafId = MUSHAF_BY_RIWAYA[riwayaId];

  if (!mushafId) {
    return (
      <div
        className="mx-auto max-w-3xl rounded-xl border border-[var(--border)] p-8 text-center"
        dir="rtl"
      >
        <h1 className="mb-3 text-xl font-bold">رواية غير متاحة</h1>
        <p className="text-[var(--muted)]">
          الرواية المطلوبة غير متاحة حاليا.
        </p>
        {children}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <MushafPage
        mushafId={mushafId}
        riwayaId={riwayaId}
        pageNumber={pageNumber}
        selectedAyahId={
          Number.isInteger(selectedAyahId) ? selectedAyahId : undefined
        }
      />

      {children}
    </div>
  );
}
