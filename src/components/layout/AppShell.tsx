import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { useReducedMotion } from "../../hooks/useReducedMotion";
import { Sidebar } from "./Sidebar";
import { FilmSpliceTransition } from "../pv/FilmSpliceTransition";
import { HomeOpening } from "../pv/PvHeroStage";
import { TelemetryEdge } from "../pv/TelemetryEdge";

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { toasts, dismissToast, storageMode, canWrite, fxEnabled } = useBlog();
  const reducedMotion = useReducedMotion();

  // Reset viewport scroll position on route transitions (desktop & mobile)
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [location.pathname]);

  const handleRewindTop = () => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: fxEnabled && !reducedMotion ? "smooth" : "auto",
    });
  };

  return (
    <div className="doomer-concrete-wall flex min-h-screen text-[var(--z-ink)]">
      {/* Raw brutalist concrete mineral grain overlay */}
      <div className="doomer-concrete-grain" aria-hidden="true" />

      {/* Optional subtle scanline layer */}
      <div className="zato-fx-layer" aria-hidden="true" />

      <HomeOpening />

      {/* Quiet 35mm celluloid film-advance on route change */}
      <FilmSpliceTransition />

      {/* Desktop Left Fixed Rail */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-screen">
        <Sidebar />
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="zato-backdrop-fade fixed inset-0 z-50 flex lg:hidden">
          <Sidebar onNavigate={() => setMobileMenuOpen(false)} />
          <div
            className="flex-1"
            style={{ backgroundColor: "var(--z-scrim)" }}
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
        </div>
      )}

      {/* Right Main Stage */}
      <div className="relative flex min-w-0 flex-1 flex-col">
        {/* Mobile Header Bar */}
        <header className="mobile-rail flex items-center justify-between border-b border-[var(--z-border-dim)] bg-[var(--z-bg)] px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="菜单 MENU"
            className="menu-trigger"
          >
            <span aria-hidden="true" /> MENU
          </button>
          <span className="rail-title text-base text-[var(--z-ink-strong)]">
            {SITE_CONFIG.title}
          </span>
          <span className="font-zato-mono text-xs text-[var(--z-red-text)]">
            {canWrite ? "RW" : "RO"}
          </span>
        </header>

        {/* Keyed main viewport, separate from the film overlay */}
        <main className="relative mx-auto w-full max-w-[1192px] flex-1 px-4 pt-4 pb-10 sm:px-8 sm:pt-7 xl:px-12">
          <div key={location.pathname} className="zato-page-cut">
            {children}
          </div>
        </main>

        {/* End-of-Reel Closure Footer */}
        <footer className="reel-footer px-4 pt-6 pb-7 sm:px-8 xl:px-12">
          <div className="mx-auto max-w-[1192px]">
            <div className="reel-footer-leader" aria-hidden="true">
              <span>END OF REEL // BLOK–10</span>
            </div>
            <div className="reel-footer-bar">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span className="text-[var(--z-ink-dim)]">
                  {SITE_CONFIG.author} // {SITE_CONFIG.copyrightYear}
                </span>
                <span className="text-[var(--z-ink-muted)]">
                  {storageMode.toUpperCase()} ({canWrite ? "RW" : "RO"})
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {location.pathname !== "/works" && (
                  <Link to="/works" className="reel-footer-link">
                    WORKS // 作品集 →
                  </Link>
                )}
                {location.pathname !== "/links" && (
                  <Link to="/links" className="reel-footer-link">
                    LINKS // 友链 →
                  </Link>
                )}
                <button
                  type="button"
                  onClick={handleRewindTop}
                  className="reel-footer-rewind"
                >
                  ↑ REWIND / 回到顶部
                </button>
              </div>
            </div>
          </div>
        </footer>

        {/* Live ticking PV crimson telemetry along right edge */}
        <TelemetryEdge />
      </div>

      {/* Stark Z.A.T.O. Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex max-w-sm flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`font-zato-mono zato-toast-enter flex items-start justify-between gap-3 border bg-[var(--z-bg)] px-3.5 py-2.5 text-xs ${
                t.tone === "error"
                  ? "border-[var(--z-red)] text-[var(--z-red-text)]"
                  : t.tone === "success"
                  ? "border-[var(--z-gold)] text-[var(--z-gold)]"
                  : "border-[var(--z-border)] text-[var(--z-ink)]"
              }`}
            >
              <span>
                [{t.tone === "error" ? "ERR" : t.tone === "success" ? "OK" : "SYS"}]{" "}
                {t.text}
              </span>
              <button
                type="button"
                onClick={() => dismissToast(t.id)}
                className="cursor-pointer border-0 bg-transparent p-0 text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
