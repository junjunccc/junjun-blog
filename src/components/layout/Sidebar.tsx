import React from "react";
import { Link, useLocation } from "react-router-dom";
import { SITE_CONFIG } from "../../config/site.config";
import { useBlog } from "../../context/BlogContext";
import type { FontMode, ThemeMode } from "../../types/blog";
import { DitherRailBg } from "./DitherRailBg";
import { SnowDustCanvas } from "../pv/SnowDustCanvas";

interface SidebarProps {
  onNavigate?: () => void;
}

const FONT_OPTIONS: { id: FontMode; label: string }[] = [
  { id: "kinghwa", label: "铅字" },
  { id: "boya", label: "标准" },
  { id: "sans", label: "黑体" },
];

const THEME_OPTIONS: { id: ThemeMode; label: string }[] = [
  { id: "dark", label: "暗黑" },
  { id: "light", label: "浅色" },
];

export const Sidebar: React.FC<SidebarProps> = ({ onNavigate }) => {
  const location = useLocation();
  const {
    sections,
    visiblePosts,
    visibleWorks,
    links,
    canWrite,
    isDevEnv,
    visitorPreview,
    setVisitorPreview,
    onlineSession,
    gitStatus,
    fontMode,
    setFontMode,
    themeMode,
    setThemeMode,
    fxEnabled,
    setFxEnabled,
    localDrafts,
    setSearchOpen,
    setPublishModalOpen,
    setLoginModalOpen,
  } = useBlog();

  const isHome = location.pathname === "/";
  const isWorks = location.pathname.startsWith("/works");
  const isLinks = location.pathname === "/links";
  const isSectionsMgr = location.pathname === "/admin/sections";
  const isNewPost = location.pathname === "/admin/editor";
  const isNewWork = location.pathname === "/admin/works/editor";

  const publishedCountBySection = (sectionId: string) =>
    visiblePosts.filter((p) => p.sectionId === sectionId && !p.draft).length;

  const draftCountBySection = (sectionId: string) =>
    visiblePosts.filter((p) => p.sectionId === sectionId && p.draft).length;

  const pubWorksCount = visibleWorks.filter((w) => !w.draft).length;
  const draftWorksCount = visibleWorks.filter((w) => w.draft).length;
  const pendingChanges = gitStatus?.changedFiles.length ?? 0;

  return (
    <aside className="relative flex h-full w-[264px] shrink-0 flex-col overflow-hidden border-r border-[var(--z-border)] bg-[var(--z-bg)] text-[var(--z-ink)]">
      <DitherRailBg themeMode={themeMode} />
      <SnowDustCanvas
        themeMode={themeMode}
        enabled={fxEnabled}
        density={14}
        className="opacity-65"
      />

      {/* Top Stamp Identity with Favicon Portrait */}
      <div className="relative z-10 border-b border-[var(--z-border-dim)] px-5 pt-6 pb-5">
        <Link
          to="/"
          onClick={onNavigate}
          className="flex items-center gap-3.5 text-[var(--z-ink-strong)] no-underline hover:text-[var(--z-gold)]"
        >
          <img
            src="./favicon.jpg"
            alt={SITE_CONFIG.author}
            className="h-11 w-11 shrink-0 border border-[var(--z-border-mid)] object-cover"
          />
          <div className="min-w-0">
            <div className="zato-wordmark zato-chroma text-xl">
              {SITE_CONFIG.title}
            </div>
            <div className="font-zato-mono mt-1.5 truncate text-[10px] tracking-[0.16em] text-[var(--z-ink-dim)]">
              // ARCHIVE
            </div>
          </div>
        </Link>
        <div className="font-zato-mono mt-3.5 flex items-center justify-between text-[10px] tracking-[0.14em] text-[var(--z-ink-muted)]">
          <span>BLOK-04 // NIGHT</span>
          <span className="doomer-rec-pulse text-[var(--z-red)]">REC ●</span>
        </div>
      </div>

      {/* Main Menu Style Frameless Navigation */}
      <nav className="relative z-10 flex-1 overflow-y-auto px-5 py-5">
        <div className="mb-5 flex flex-col gap-1">
          <Link
            to="/"
            onClick={onNavigate}
            className={`zato-menu-item font-zato-mono flex items-center justify-between border-l-2 py-1.5 pl-3 text-xs tracking-[0.14em] no-underline ${
              isHome
                ? "border-[var(--z-gold)] font-bold text-[var(--z-gold)]"
                : "border-transparent text-[var(--z-ink)] hover:border-[var(--z-border)] hover:text-[var(--z-ink-strong)]"
            }`}
          >
            <span>00 // INDEX</span>
            <span className="text-[11px] opacity-75">
              [{visiblePosts.filter((p) => !p.draft).length}]
            </span>
          </Link>

          <Link
            to="/works"
            onClick={onNavigate}
            className={`zato-menu-item font-zato-mono flex items-center justify-between border-l-2 py-1.5 pl-3 text-xs tracking-[0.14em] no-underline ${
              isWorks
                ? "border-[var(--z-gold)] font-bold text-[var(--z-gold)]"
                : "border-transparent text-[var(--z-ink)] hover:border-[var(--z-border)] hover:text-[var(--z-ink-strong)]"
            }`}
          >
            <span>WORKS // 作品集</span>
            <span className="text-[11px] opacity-75">
              [{pubWorksCount}
              {canWrite && draftWorksCount > 0 ? (
                <span className="text-[var(--z-red)]">+{draftWorksCount}</span>
              ) : null}
              ]
            </span>
          </Link>

          <Link
            to="/links"
            onClick={onNavigate}
            className={`zato-menu-item font-zato-mono flex items-center justify-between border-l-2 py-1.5 pl-3 text-xs tracking-[0.14em] no-underline ${
              isLinks
                ? "border-[var(--z-gold)] font-bold text-[var(--z-gold)]"
                : "border-transparent text-[var(--z-ink)] hover:border-[var(--z-border)] hover:text-[var(--z-ink-strong)]"
            }`}
          >
            <span>LINKS // 友链</span>
            <span className="text-[11px] opacity-75">[{links.length}]</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              onNavigate?.();
              setSearchOpen(true);
            }}
            className="zato-menu-item font-zato-mono flex w-full cursor-pointer items-center justify-between border-0 border-l-2 border-transparent bg-transparent py-1.5 pl-3 text-left text-xs tracking-[0.14em] text-[var(--z-ink-dim)] hover:border-[var(--z-ice)] hover:text-[var(--z-ink-strong)]"
          >
            <span>SEARCH // 检索</span>
            <span className="text-[10px] text-[var(--z-ink-muted)]">Ctrl+K</span>
          </button>
        </div>

        {/* Dynamic Blog Sections */}
        <div className="mb-2 flex items-center justify-between border-b border-[var(--z-border-dim)] pb-1.5 pl-3">
          <span className="font-zato-mono text-[10px] tracking-[0.18em] text-[var(--z-ink-muted)]">
            SECTORS // 栏目
          </span>
          <span className="font-zato-mono text-[10px] text-[var(--z-ink-muted)]">
            {String(sections.length).padStart(2, "0")}
          </span>
        </div>

        <ul className="m-0 flex list-none flex-col gap-0.5 p-0">
          {sections.map((sec) => {
            const targetPath = `/s/${encodeURIComponent(sec.slug)}`;
            const active = location.pathname === targetPath;
            const pubCount = publishedCountBySection(sec.id);
            const draftCount = draftCountBySection(sec.id);

            return (
              <li key={sec.id}>
                <Link
                  to={targetPath}
                  onClick={onNavigate}
                  className={`zato-menu-item group flex items-center justify-between border-l-2 py-2 pl-3 pr-1 no-underline ${
                    active
                      ? "border-[var(--z-gold)] text-[var(--z-gold)]"
                      : "border-transparent text-[var(--z-ink)] hover:border-[var(--z-ice-bright)] hover:text-[var(--z-ink-strong)]"
                  }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <span
                      className={`font-zato-mono text-[11px] ${
                        active
                          ? "font-bold text-[var(--z-gold)]"
                          : "text-[var(--z-ink-muted)] group-hover:text-[var(--z-ice-bright)]"
                      }`}
                    >
                      {active ? ">" : sec.code}
                    </span>
                    <span className="font-zato-body truncate text-[15px] tracking-wider">
                      {sec.name}
                    </span>
                  </span>
                  <span className="font-zato-mono ml-2 shrink-0 text-[11px] text-[var(--z-ink-muted)]">
                    [{pubCount}
                    {canWrite && draftCount > 0 ? (
                      <span className="text-[var(--z-red)]">+{draftCount}</span>
                    ) : null}
                    ]
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Owner Management Controls */}
        {canWrite && (
          <div className="mt-6 border-t border-[var(--z-border-dim)] pt-4">
            <div className="font-zato-mono mb-2 flex items-center justify-between pl-1 text-[10px] tracking-[0.16em] text-[var(--z-gold)]">
              <span>{onlineSession ? "ONLINE_CMS // 云端编辑" : "LOCAL_CMS // 本地写作"}</span>
              <span>RW</span>
            </div>
            <div className="flex flex-col gap-1.5">
              <Link
                to="/admin/editor"
                onClick={onNavigate}
                className={`font-zato-mono block border px-3 py-1.5 text-xs tracking-[0.08em] no-underline ${
                  isNewPost
                    ? "border-[var(--z-gold)] bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                    : "border-[var(--z-gold)] bg-[var(--z-bg)] text-[var(--z-gold)] hover:bg-[var(--z-gold)] hover:text-[var(--z-gold-ink)]"
                }`}
              >
                + 新建文章 / NEW POST
              </Link>
              <Link
                to="/admin/works/editor"
                onClick={onNavigate}
                className={`font-zato-mono block border px-3 py-1.5 text-xs tracking-[0.08em] no-underline ${
                  isNewWork
                    ? "border-[var(--z-gold)] bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                    : "border-[var(--z-border-mid)] bg-[var(--z-bg)] text-[var(--z-ink)] hover:border-[var(--z-gold)] hover:text-[var(--z-gold)]"
                }`}
              >
                + 新建作品 / NEW WORK
              </Link>
              <Link
                to="/admin/sections"
                onClick={onNavigate}
                className={`font-zato-mono block border px-3 py-1.5 text-xs tracking-[0.08em] no-underline ${
                  isSectionsMgr
                    ? "border-[var(--z-ink-strong)] bg-[var(--z-ink-strong)] font-bold text-[var(--z-ink-on-strong)]"
                    : "border-[var(--z-border-mid)] bg-[var(--z-bg)] text-[var(--z-ink)] hover:border-[var(--z-ink-strong)] hover:bg-[var(--z-ink-strong)] hover:text-[var(--z-ink-on-strong)]"
                }`}
              >
                栏目管理 / SECTORS
              </Link>
              {isDevEnv && !onlineSession && (
                <button
                  type="button"
                  onClick={() => {
                    onNavigate?.();
                    setPublishModalOpen(true);
                  }}
                  className="font-zato-mono flex w-full cursor-pointer items-center justify-between border border-[var(--z-red)] bg-[var(--z-bg)] px-3 py-1.5 text-left text-xs tracking-[0.08em] text-[var(--z-red-text)] hover:bg-[var(--z-red)] hover:text-[var(--z-red-ink)]"
                >
                  <span>↑↓ 同步 GitHub / SYNC</span>
                  {pendingChanges > 0 && <span>[{pendingChanges}]</span>}
                </button>
              )}
              {localDrafts.length > 0 && (
                <Link
                  to="/admin/editor?localDrafts=1"
                  onClick={onNavigate}
                  className="font-zato-mono flex items-center justify-between border border-[var(--z-ice)] bg-[var(--z-bg)] px-3 py-1 text-[11px] text-[var(--z-ice-bright)] no-underline hover:bg-[var(--z-surface-hover)]"
                >
                  <span>本地暂存</span>
                  <span>[{localDrafts.length}]</span>
                </Link>
              )}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom Preferences & Password Login Entry */}
      <div className="relative z-10 border-t border-[var(--z-border-dim)] bg-[var(--z-bg)] px-4 py-3.5">
        {/* Theme Switcher */}
        <div className="mb-2.5">
          <div className="font-zato-mono mb-1 flex items-center justify-between text-[10px] tracking-[0.12em] text-[var(--z-ink-dim)]">
            <span>显示模式 / THEME</span>
            <span className="text-[var(--z-ink-muted)]">
              {themeMode.toUpperCase()}
            </span>
          </div>
          <div className="grid grid-cols-2 border border-[var(--z-border-mid)]">
            {THEME_OPTIONS.map((opt, i) => {
              const selected = themeMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setThemeMode(opt.id)}
                  className={`font-zato-mono cursor-pointer py-1 text-[11px] ${
                    i > 0 ? "border-l border-[var(--z-border-mid)]" : ""
                  } ${
                    selected
                      ? "bg-[var(--z-ink-strong)] font-bold text-[var(--z-ink-on-strong)]"
                      : "bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:bg-[var(--z-surface-2)] hover:text-[var(--z-ink-strong)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Font Switcher */}
        <div className="mb-2.5">
          <div className="font-zato-mono mb-1 flex items-center justify-between text-[10px] tracking-[0.12em] text-[var(--z-ink-dim)]">
            <span>字体风格 / FONT</span>
            <span className="text-[var(--z-ink-muted)]">
              {fontMode.toUpperCase()}
            </span>
          </div>
          <div className="grid grid-cols-3 border border-[var(--z-border-mid)]">
            {FONT_OPTIONS.map((opt, i) => {
              const selected = fontMode === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFontMode(opt.id)}
                  className={`font-zato-mono cursor-pointer py-1 text-[11px] ${
                    i > 0 ? "border-l border-[var(--z-border-mid)]" : ""
                  } ${
                    selected
                      ? "bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                      : "bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:bg-[var(--z-surface-2)] hover:text-[var(--z-ink-strong)]"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* FX Toggle + Visitor Preview (dev) + Password Login */}
        <div className="font-zato-mono flex items-center justify-between border-t border-[var(--z-border-dim)] pt-2.5 text-[10px]">
          <button
            type="button"
            onClick={() => setFxEnabled(!fxEnabled)}
            className="cursor-pointer border border-[var(--z-border-mid)] bg-[var(--z-bg)] px-2 py-0.5 tracking-[0.08em] text-[var(--z-ink-dim)] hover:border-[var(--z-border)] hover:text-[var(--z-ink-strong)]"
          >
            FX: {fxEnabled ? "ON" : "OFF"}
          </button>

          <div className="flex items-center gap-2">
            {isDevEnv && (
              <button
                type="button"
                onClick={() => setVisitorPreview(!visitorPreview)}
                title="切换线上访客只读视图预览"
                className={`cursor-pointer border px-1.5 py-0.5 ${
                  visitorPreview
                    ? "border-[var(--z-ice)] bg-[var(--z-ice-deep)] text-white"
                    : "border-[var(--z-border-mid)] bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
                }`}
              >
                {visitorPreview ? "访客中" : "只读预览"}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                setLoginModalOpen(true);
              }}
              className={`cursor-pointer border-0 bg-transparent p-0 tracking-[0.1em] ${
                onlineSession
                  ? "text-[var(--z-gold)] hover:underline"
                  : "text-[var(--z-ink-muted)] hover:text-[var(--z-ink-strong)]"
              }`}
            >
              {onlineSession
                ? `// @${onlineSession.username}`
                : isDevEnv
                ? "// 密码设置"
                : "// LOGIN"}
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
};
