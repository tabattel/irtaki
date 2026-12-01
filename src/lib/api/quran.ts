import { apiGet } from "./client";

export interface SurahDto {
  id: number;
  number: number;
  name: string;
  codedName: string | null;
  translatedName: string | null;
  numberOfAyahs: number;
  firstPage: number;
  lastPage: number;
  firstJuz: number;
  revelationType: string;
  revelationOrder: number;
}

export interface AyahDto {
  id: number;
  mushafId?: number;
  number: number;
  surahNumber: number;
  text: string;
  pageNumber: number;
  juz: number;
  hizb: number;
  manzil: number;
  ruku: number;
  marker: string;
  numberInHafs: number[];
}

interface CollectionResponse<T> {
  data: T[];
}

export async function getSurahs(): Promise<SurahDto[]> {
  const response = await apiGet<CollectionResponse<SurahDto>>("/api/surahs");

  return response.data;
}

export async function getAyahsBySurah(
  surahNumber: number,
  mushafId?: number,
): Promise<AyahDto[]> {
  const query = mushafId !== undefined ? `?mushafId=${mushafId}` : "";
  const response = await apiGet<CollectionResponse<AyahDto>>(
    `/api/surahs/${surahNumber}/ayahs${query}`,
  );

  return response.data;
}

export async function getAyahsByPage(
  pageNumber: number,
  mushafId?: number,
): Promise<AyahDto[]> {
  const query = mushafId !== undefined ? `?mushafId=${mushafId}` : "";
  const response = await apiGet<CollectionResponse<AyahDto>>(
    `/api/ayahs/page/${pageNumber}${query}`,
  );

  return response.data;
}

export async function getAllAyahs(mushafId?: number): Promise<AyahDto[]> {
  const query = mushafId !== undefined ? `?mushafId=${mushafId}` : "";
  const response = await apiGet<CollectionResponse<AyahDto>>(
    `/api/ayahs/catalog${query}`,
  );

  return response.data;
}
