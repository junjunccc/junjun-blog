import React, { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { SnowDustCanvas } from "./SnowDustCanvas";
import { SignalWaveCanvas } from "./SignalWaveCanvas";
import { ArchiveTitle } from "./ArchiveTitle";
import { useReducedMotion } from "../../hooks/useReducedMotion";

interface PvHeroStageProps {
  sectionCount: number;
  publishedCount: number;
  draftCount: number;
  workCount: number;
  linkCount: number;
}

interface MorseEntry {
  lang: string;
  morse: string;
  decoded: string;
}

/**
 * Multilingual "I love you" Morse code transmissions:
 * Verified ITU International & Russian (GOST) Morse code.
 */
const LOVE_MORSE_LIST: MorseEntry[] = [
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
const RADIO_FREQ_MHZ =
  "151.0911299348601558838763291449003196104144005742150780371551284787537132968225";

// Mount in the persistent shell so changing routes or reloading the feed can't replay it.
export function HomeOpening() {
  const { pathname } = useLocation();
  const { fxEnabled, error } = useBlog();
  const reducedMotion = useReducedMotion();
  const eligible = pathname === "/" && fxEnabled && !reducedMotion && !error;
  const [signal, setSignal] = useState(() =>
    eligible
      ? LOVE_MORSE_LIST[Math.floor(Math.random() * LOVE_MORSE_LIST.length)]
      : null
  );

  useEffect(() => {
    if (!signal) return;
    const finish = () => setSignal(null);
    if (!eligible) {
      finish();
      return;
    }

    // Never capture input or delay the action that dismissed the opening.
    const events = ["pointerdown", "wheel", "keydown", "touchstart", "scroll"] as const;
    for (const event of events) {
      window.addEventListener(event, finish, { passive: true, capture: true });
    }
    // Also release the overlay if a browser extension disables CSS animations.
    const fallback = window.setTimeout(finish, 1600);
    return () => {
      window.clearTimeout(fallback);
      for (const event of events) window.removeEventListener(event, finish, true);
    };
  }, [signal, eligible]);

  if (!signal || !eligible) return null;

  return (
    <div
      className="home-opening"
      aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setSignal(null);
      }}
    >
      <div className="opening-negative" />
      <div className="opening-band">
        <div className="opening-scope">
          <SignalWaveCanvas themeMode="dark" enabled />
        </div>
        <span>{signal.morse}</span>
      </div>
    </div>
  );
}

export const PvHeroStage: React.FC<PvHeroStageProps> = ({
  sectionCount,
  publishedCount,
  draftCount,
  workCount,
  linkCount,
}) => {
  const { fxEnabled, canWrite } = useBlog();
  const reducedMotion = useReducedMotion();
  const [morseIdx, setMorseIdx] = useState(0);
  const [decoded, setDecoded] = useState(false);
  const [paused, setPaused] = useState(false);
  const morseScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (morseScrollRef.current) {
      morseScrollRef.current.scrollLeft = 0;
    }
  }, [morseIdx, decoded]);

  useEffect(() => {
    if (!fxEnabled || paused || reducedMotion) return;
    const id = window.setInterval(() => {
      setMorseIdx((i) => (i + 1) % LOVE_MORSE_LIST.length);
      setDecoded(false);
    }, 6500);
    return () => window.clearInterval(id);
  }, [fxEnabled, paused, reducedMotion]);

  const currentMorse = LOVE_MORSE_LIST[morseIdx];

  const handleNextLanguage = () => {
    setMorseIdx((i) => (i + 1) % LOVE_MORSE_LIST.length);
    setDecoded(false);
  };

  return (
    <section className="masthead">
      <div className="cinema-frame">
        <img
          className="cinema-still"
          src="./art/blok-04.svg"
          alt=""
          fetchPriority="high"
        />
        <SnowDustCanvas themeMode="dark" enabled={fxEnabled} density={38} />
        <div className="frame-copy">
          <div className="frame-index">
            <span className="record-mark" aria-hidden="true" />
            BLOK–04 <span>/</span> NIGHT ARCHIVE
          </div>
          <ArchiveTitle />
          <p>{SITE_CONFIG.homeDescription}</p>
          <div className="frame-links">
            <Link to="/works">作品集 <span>WORKS / {workCount}</span></Link>
            <Link to="/links">友链 <span>LINKS / {linkCount}</span></Link>
            {canWrite && (
              <>
                <Link to="/admin/editor">+ 新建文章</Link>
                <Link to="/admin/works/editor">+ 新建作品</Link>
              </>
            )}
          </div>
        </div>
        <div className="frame-counter" title={SITE_CONFIG.tagline}>
          {String(sectionCount).padStart(2, "0")} SECTORS　/　{String(publishedCount).padStart(2, "0")} ENTRIES
          {canWrite && draftCount > 0 ? ` (+${draftCount})` : ""}
        </div>
      </div>

      <div
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="radio-strip"
      >
        <div className="radio-row">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button
              type="button"
              onClick={handleNextLanguage}
              title="切换语言"
              className="radio-lang"
            >
              {currentMorse.lang} {morseIdx + 1}/{LOVE_MORSE_LIST.length} ↻
            </button>
            <div
              ref={morseScrollRef}
              className="min-w-0 flex-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              <button
                type="button"
                onClick={() => setDecoded((v) => !v)}
                title="点击解码 / 还原摩斯电码（窄屏可左右滑动查看完整电码）"
                className="radio-signal"
              >
                {decoded ? currentMorse.decoded : currentMorse.morse}
              </button>
            </div>
          </div>
          <div className="radio-tuner">
            <div className="radio-scope">
              <SignalWaveCanvas themeMode="dark" enabled={fxEnabled} />
            </div>
          </div>
        </div>
        <div className="radio-freq-line">
          FM　{RADIO_FREQ_MHZ} MHz
        </div>
      </div>
    </section>
  );
};
