export interface MorseEntry {
  lang: string;
  morse: string;
  decoded: string;
}

/**
 * Multilingual "I love you" Morse code transmissions:
 * Verified ITU International & Russian (GOST) Morse code.
 */
export const LOVE_MORSE_LIST: MorseEntry[] = [
  {
    lang: "EN",
    morse: ".. / .-.. --- ...- . / -.-- --- ..-",
    decoded: "I LOVE YOU",
  },
  {
    lang: "RU",
    morse: ".-.- / .-.. ..-- -... .-.. ..-- / - . -... .-.-",
    decoded: "Я ЛЮБЛЮ ТЕБЯ",
  },
  {
    lang: "ZH",
    morse: ".-- --- / .- .. / -. ..",
    decoded: "我爱你 · WO AI NI",
  },
  {
    lang: "JA",
    morse: ".- .. ... .... .. - . .-. ..-",
    decoded: "愛してる · AISHITERU",
  },
  {
    lang: "FR",
    morse: ".--- . / - .- .. -- .",
    decoded: "JE T'AIME",
  },
  {
    lang: "DE",
    morse: ".. -.-. .... / .-.. .. . -... . / -.. .. -.-. ....",
    decoded: "ICH LIEBE DICH",
  },
  {
    lang: "PL",
    morse: "-.- --- -.-. .... .- -- / -.-. .. .",
    decoded: "KOCHAM CIĘ",
  },
  {
    lang: "ES",
    morse: "- . / .- -- ---",
    decoded: "TE AMO",
  },
];

/**
 * Cipher frequency derived from "WELCOME TO THE INTERNET":
 * 1) 2-rail Rail Fence -> WLOEOHITREECMTTENENT
 * 2) Standard QWERTY row-col coordinates (11..37) -> 1229191319261815141313333715151336133615
 * 3) Square (BigInt exact) + decimal point after 3 digits -> 151.091129...8225 MHz
 */
export const RADIO_FREQ_MHZ =
  "151.0911299348601558838763291449003196104144005742150780371551284787537132968225";

/** Shared initial Morse index so HomeOpening and PvHeroStage lock onto the exact same transmission */
export const INITIAL_MORSE_INDEX: number = Math.floor(
  Math.random() * LOVE_MORSE_LIST.length
);

export interface ActiveChapterInfo {
  code: string;
  label: string;
}

let currentChapter: ActiveChapterInfo | null = null;
const chapterListeners = new Set<(info: ActiveChapterInfo | null) => void>();

export function getActiveChapter(): ActiveChapterInfo | null {
  return currentChapter;
}

export function setActiveChapter(info: ActiveChapterInfo | null): void {
  if (
    currentChapter?.code === info?.code &&
    currentChapter?.label === info?.label
  ) {
    return;
  }
  currentChapter = info;
  chapterListeners.forEach((fn) => fn(currentChapter));
}

export function subscribeActiveChapter(
  fn: (info: ActiveChapterInfo | null) => void
): () => void {
  chapterListeners.add(fn);
  return () => {
    chapterListeners.delete(fn);
  };
}
