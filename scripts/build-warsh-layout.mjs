#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";

const HTML_DIR = path.join(process.cwd(), "public/warsh2-html/pages");
const OUT_DIR = path.join(
  process.cwd(),
  "storage/mushaf/layout/kfgqpc-warsh-v30",
);

const ARABIC_DIGIT_MAP = {
  "٠": "0",
  "١": "1",
  "٢": "2",
  "٣": "3",
  "٤": "4",
  "٥": "5",
  "٦": "6",
  "٧": "7",
  "٨": "8",
  "٩": "9",
};

function arabicDigitsToInt(text) {
  return Number(text.replace(/[٠-٩]/g, (d) => ARABIC_DIGIT_MAP[d] ?? d));
}

function isAyahMarkerToken(token) {
  return /^\u06DD[\u0660-\u0669]+$/.test(token);
}

/**
 * Splits a Warsh HTML line into tokens while keeping the rub' el-hizb marker
 * (`۞`) attached to the following word so it is never selectable alone.
 */
function tokenizeWarshLine(rawText) {
  const cleaned = rawText.replace(/\u00a0/g, " ").trim();
  if (!cleaned) return [];
  const rawTokens = cleaned.split(/\s+/).filter(Boolean);
  const tokens = [];

  for (let i = 0; i < rawTokens.length; i += 1) {
    const current = rawTokens[i];
    if (current === "\u06DE" && i + 1 < rawTokens.length) {
      tokens.push(`${current}\u00a0${rawTokens[i + 1]}`);
      i += 1;
    } else {
      tokens.push(current);
    }
  }

  return tokens;
}

fs.mkdirSync(OUT_DIR, { recursive: true });

let currentSurah = 0;
let currentAyah = 1;
let currentWordInAyah = 0;
let globalWordId = 1;
let totalAyahs = 0;
let totalSurahs = 0;

for (let page = 1; page <= 604; page += 1) {
  const filename = `page-${String(page).padStart(3, "0")}.html`;
  const html = fs.readFileSync(path.join(HTML_DIR, filename), "utf8");
  const lines = [];

  const lineRegex =
    /<div class="warsh-line([^"]*)"[^>]*data-line="(\d+)"[^>]*>([\s\S]*?)<\/div>/g;
  let match;

  while ((match = lineRegex.exec(html)) !== null) {
    const classes = match[1];
    const lineNumber = Number(match[2]);
    const innerHtml = match[3];
    const plainText = innerHtml.replace(/<[^>]+>/g, "").replace(/\u00a0/g, " ").trim();

    if (classes.includes("surah-title")) {
      currentSurah += 1;
      currentAyah = 1;
      currentWordInAyah = 0;
      totalSurahs += 1;

      lines.push({
        line: lineNumber,
        type: "surah_name",
        centered: true,
        surahNumber: currentSurah,
        text: plainText,
        words: [],
      });
      continue;
    }

    if (
      !plainText.includes("\u06DD") &&
      plainText.startsWith("بِسْمِ") &&
      currentAyah === 1 &&
      currentWordInAyah === 0
    ) {
      lines.push({
        line: lineNumber,
        type: "basmallah",
        centered: true,
        surahNumber: null,
        text: plainText,
        words: [],
      });
      continue;
    }

    const tokens = tokenizeWarshLine(innerHtml.replace(/<[^>]+>/g, ""));
    const words = [];

    for (const token of tokens) {
      if (isAyahMarkerToken(token)) {
        const ayahNum = arabicDigitsToInt(token.slice(1));
        if (ayahNum !== currentAyah) {
          throw new Error(
            `Unexpected ayah number on page ${page} line ${lineNumber}: got ${ayahNum}, expected ${currentAyah} (surah ${currentSurah})`,
          );
        }
        currentWordInAyah += 1;
        words.push({
          id: globalWordId++,
          key: `${currentSurah}:${currentAyah}:${currentWordInAyah}`,
          surah: currentSurah,
          ayah: currentAyah,
          word: currentWordInAyah,
          text: token,
        });
        totalAyahs += 1;
        currentAyah += 1;
        currentWordInAyah = 0;
      } else {
        currentWordInAyah += 1;
        words.push({
          id: globalWordId++,
          key: `${currentSurah}:${currentAyah}:${currentWordInAyah}`,
          surah: currentSurah,
          ayah: currentAyah,
          word: currentWordInAyah,
          text: token,
        });
      }
    }

    lines.push({
      line: lineNumber,
      type: "ayah",
      centered: false,
      surahNumber: null,
      words,
    });
  }

  fs.writeFileSync(
    path.join(OUT_DIR, `page-${String(page).padStart(3, "0")}.json`),
    JSON.stringify({ page, lines }, null, 2) + "\n",
    "utf8",
  );
}

console.log(
  `Built Warsh layout: 604 pages, ${totalSurahs} surahs, ${totalAyahs} ayahs, ${globalWordId - 1} word tokens.`,
);
