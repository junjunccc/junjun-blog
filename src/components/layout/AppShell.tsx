import React, { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import { Sidebar } from "./Sidebar";
import { FilmSpliceTransition } from "../pv/FilmSpliceTransition";
import { TelemetryEdge } from "../pv/TelemetryEdge";

interface AppShellProps {
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({ children }) => {
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [shutterKey, setShutterKey] = useState(0);
  const { toasts, dismissToast, storageMode, canWrite, themeBlinkNonce } =
    useBlog();

  useEffect(() => {
    if (themeBlinkNonce === 0) return;
    setShutterKey(themeBlinkNonce);
    const t = window.setTimeout(() => setShutterKey(0), 170);
    return () => window.clearTimeout(t);
  }, [themeBlinkNonce]);

  return (
    <div className="flex min-h-screen bg-[var(--z-bg)] text-[var(--z-ink)]">
      {/* Optional PV scanline layer */}
      <div className="zato-fx-layer" aria-hidden="true" />

      {/* mm_extra1.png style film-gate slip on route change */}
      <FilmSpliceTransition />

      {/* Brief darkroom shutter blink on Dark/Light toggle */}
      {shutterKey > 0 && (
        <div key={shutterKey} className="zato-shutter-blink" aria-hidden="true" />
      )}

      {/* Desktop Left Fixed Rail */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-screen">
        <Sidebar />
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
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
        <header className="flex items-center justify-between border-b border-[var(--z-border)] bg-[var(--z-bg)] px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="zato-btn px-2.5 py-1 text-xs"
          >
            [ MENU ]
          </button>
          <span className="zato-wordmark zato-chroma text-base text-[var(--z-ink-strong)]">
            {SITE_CONFIG.title}
          </span>
          <span className="font-zato-mono text-[10px] text-[var(--z-red)]">
            {canWrite ? "RW" : "RO"}
          </span>
        </header>

        {/* Main Content Viewport with 3-step hard-cut route settle */}
        <main className="relative mx-auto w-full max-w-[1160px] flex-1 px-5 py-8 sm:px-8 lg:px-12 lg:py-10">
          <div key={location.pathname} className="zato-page-cut">
            {children}
          </div>
        </main>

        {/* Footer */}
        <footer className="border-t border-[var(--z-border-dim)] bg-[var(--z-bg)] px-5 py-4 sm:px-8 lg:px-12">
          <div className="font-zato-mono mx-auto flex max-w-[1160px] flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--z-ink-muted)]">
            <span>
              {SITE_CONFIG.author} // {SITE_CONFIG.copyrightYear}
            </span>
            <span>
              MODE: {storageMode.toUpperCase()} ({canWrite ? "OWNER_WRITE" : "PUBLIC_READ"})
            </span>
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
              className={`font-zato-mono zato-modal-snap flex items-start justify-between gap-3 border bg-[var(--z-bg)] px-3.5 py-2.5 text-xs ${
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
