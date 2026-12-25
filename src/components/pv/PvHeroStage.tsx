import React, { useState } from "react";
import { Link } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { SnowDustCanvas } from "./SnowDustCanvas";
import { SignalWaveCanvas } from "./SignalWaveCanvas";
import { PanelkaSkyline } from "./PanelkaSkyline";

interface PvHeroStageProps {
  sectionCount: number;
  publishedCount: number;
  draftCount: number;
  workCount: number;
  linkCount: number;
}

const CIPHER_CODE = "10 21 14 10 21 14 0 1 18 3 8 9 22 5";
const CIPHER_DECODED = "J  U  N  J  U  N  //  A  R  C  H  I  V  E";

/**
 * Eastern European / Post-Soviet Doomer winter cinema masthead:
 * Concrete Panelka apartment skyline + sparse sodium-lamp windows + drifting
 * snow + flowing oscilloscope signal wave + clean cryptographic footer.
 */
export const PvHeroStage: React.FC<PvHeroStageProps> = ({
  sectionCount,
  publishedCount,
  draftCount,
  workCount,
  linkCount,
}) => {
  const { themeMode, fxEnabled, canWrite } = useBlog();
  const [cipherDecoded, setCipherDecoded] = useState(false);

  return (
    <section className="relative overflow-hidden border border-[var(--z-border)] bg-[var(--z-bg)]">
      {/* Top architectural coordinate bar */}
      <div className="font-zato-mono flex flex-wrap items-center justify-between gap-2 border-b border-[var(--z-border-dim)] bg-[var(--z-surface)] px-4 py-2 text-[10px] tracking-[0.16em] text-[var(--z-ink-dim)]">
        <span>{SITE_CONFIG.tagline}</span>
        <span className="text-[var(--z-red)]">
          SECTORS: {String(sectionCount).padStart(2, "0")} // ENTRIES:{" "}
          {String(publishedCount).padStart(2, "0")}
          {canWrite && draftCount > 0 ? ` (+${draftCount})` : ""} // WORKS:{" "}
          {String(workCount).padStart(2, "0")} // LINKS:{" "}
          {String(linkCount).padStart(2, "0")}
        </span>
      </div>

      {/* Main Post-Soviet Winter Panelka Cinema Stage */}
      <div className="doomer-concrete-grid relative overflow-hidden px-6 py-10 sm:px-9 sm:py-12">
        <PanelkaSkyline themeMode={themeMode} />
        <SignalWaveCanvas themeMode={themeMode} enabled={fxEnabled} />
        <SnowDustCanvas
          themeMode={themeMode}
          enabled={fxEnabled}
          density={32}
        />

        {/* Subtle solid-edge contrast mask behind typography (no blur) */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              themeMode === "light"
                ? "linear-gradient(90deg, rgba(239,237,231,0.92) 0%, rgba(239,237,231,0.72) 55%, rgba(239,237,231,0.18) 100%)"
                : "linear-gradient(90deg, rgba(9,11,13,0.92) 0%, rgba(9,11,13,0.74) 55%, rgba(9,11,13,0.22) 100%)",
          }}
        />

        <div className="relative z-10 max-w-2xl">
          <div className="font-zato-mono mb-3 flex flex-wrap items-center gap-3 text-[11px] tracking-[0.2em] text-[var(--z-gold)]">
            <span>// BLOK-04 · {SITE_CONFIG.author}</span>
            <span className="text-[var(--z-ink-muted)]">TEMP -04°C · OVERCAST</span>
          </div>

          <h1 className="zato-wordmark zato-chroma m-0 text-3xl text-[var(--z-ink-strong)] sm:text-4xl lg:text-[2.75rem]">
            {SITE_CONFIG.homeTitle}
          </h1>

          <p className="font-zato-body mt-4 mb-0 text-base leading-relaxed text-[var(--z-ink-body)]">
            {SITE_CONFIG.homeDescription}
          </p>

          <div className="mt-6 flex flex-wrap gap-2.5">
            <Link to="/works" className="zato-btn">
              作品集 / WORKS ({workCount})
            </Link>
            <Link to="/links" className="zato-btn">
              友链 / LINKS ({linkCount})
            </Link>
            {canWrite && (
              <>
                <Link to="/admin/editor" className="zato-btn zato-btn-gold">
                  + 新建文章
                </Link>
                <Link to="/admin/works/editor" className="zato-btn">
                  + 新建作品
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Bottom numeric cipher / tape counter strip */}
      <div className="font-zato-mono flex flex-wrap items-center justify-between gap-2 border-t border-[var(--z-border-dim)] bg-[var(--z-surface)] px-4 py-1.5 text-[10px] tracking-[0.16em] text-[var(--z-ink-muted)]">
        <button
          type="button"
          onClick={() => setCipherDecoded((v) => !v)}
          title="点击解码 / 编码数字密文"
          className="cursor-pointer border-0 bg-transparent p-0 font-inherit tracking-[0.16em] text-[var(--z-ink-dim)] hover:text-[var(--z-gold)]"
        >
          {cipherDecoded ? CIPHER_DECODED : CIPHER_CODE}
        </button>
        <span>FREQ 104.2 // {SITE_CONFIG.copyrightYear} // SIGNAL_OK</span>
      </div>
    </section>
  );
};
