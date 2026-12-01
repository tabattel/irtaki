export type SecondaryMode =
  | "qiraa"
  | "listening"
  | "tartil"
  | "talqin"
  | "memorization"
  | "tathbit"
  | "review"
  | "tadabbur"
  | "khatma"
  | "tahajjud"
  | "tarteel1"
  | "tarteel2"
  | "progress"
  | "goals"
  | "history"
  | "exercises"
  | "data";

export const SECONDARY_MODES: Array<{
  id: SecondaryMode;
  label: string;
  icon: string;
}> = [
  { id: "qiraa", label: "القراءة", icon: "📖" },
  { id: "listening", label: "الاستماع", icon: "🎧" },
  { id: "tartil", label: "ترتيل", icon: "🎙️" },
  { id: "talqin", label: "التلقين", icon: "🗣️" },
  { id: "memorization", label: "الحفظ", icon: "🧠" },
  { id: "tathbit", label: "التثبيت", icon: "📌" },
  { id: "review", label: "المراجعة", icon: "🔄" },
  { id: "tadabbur", label: "التدبر", icon: "👓" },
  { id: "khatma", label: "الختمة", icon: "📿" },
  { id: "tahajjud", label: "التهجد", icon: "🌙" },
];

export const MODE_BUTTON_IMAGES: Record<string, string> = {
  qiraa: "/icons/boutons/qiraa.png",
  listening: "/icons/boutons/istima3.png",
  tartil: "/icons/boutons/tartil.png",
  talqin: "/icons/boutons/telkine.png",
  memorization: "/icons/boutons/hifd.png",
  tathbit: "/icons/boutons/tathbit.png",
  review: "/icons/boutons/moraja3a.png",
  tadabbur: "/icons/boutons/tadabor.png",
  khatma: "/icons/boutons/khatma.jpg",
  tahajjud: "/icons/boutons/tahajod.png",
  tarteel1: "/icons/boutons/tarteel1.png",
  tarteel2: "/icons/boutons/tarteel2.png",
};

export const QURAN_ACTIVITY_MODES = new Set<SecondaryMode>([
  "qiraa",
  "listening",
  "tartil",
  "talqin",
  "memorization",
  "tathbit",
  "review",
  "tadabbur",
  "khatma",
  "tahajjud",
]);

// Mode d'activité de la page -> action proposée par défaut dans la fenêtre Tarteel.
