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
    <aside className="archive-rail" data-writable={canWrite || undefined}>
      <DitherRailBg themeMode={themeMode} />
      <SnowDustCanvas themeMode={themeMode} enabled={fxEnabled} density={10} className="opacity-35" />

      {/* Top Stamp Identity with Favicon Portrait */}
      <div className="rail-identity">
        <Link to="/" onClick={onNavigate}>
          <img src="./favicon.jpg" alt="" width="49" height="49" />
          <div>
            <div className="rail-title">{SITE_CONFIG.title}</div>
            <span>PERSONAL ARCHIVE</span>
          </div>
        </Link>
        <div className="rail-stamp">
          <span>BLOK–04　//　{SITE_CONFIG.copyrightYear}</span>
          <span className="doomer-rec-pulse">● REC</span>
        </div>
      </div>

      <nav aria-label="主菜单">
        <div className="rail-menu">
          <Link to="/" onClick={onNavigate} aria-current={isHome ? "page" : undefined}>
            <span>首页 <small>INDEX</small></span>
            <span>[{visiblePosts.filter((p) => !p.draft).length}]</span>
          </Link>
          <Link to="/works" onClick={onNavigate} aria-current={isWorks ? "page" : undefined}>
            <span>作品集 <small>WORKS</small></span>
            <span>
              [{pubWorksCount}
              {canWrite && draftWorksCount > 0 && <b>+{draftWorksCount}</b>}]
            </span>
          </Link>
          <Link to="/links" onClick={onNavigate} aria-current={isLinks ? "page" : undefined}>
            <span>友链 <small>LINKS</small></span>
            <span>[{links.length}]</span>
          </Link>
          <button type="button" onClick={() => {
            onNavigate?.();
            setSearchOpen(true);
          }}>
            <span>检索 <small>SEARCH</small></span>
            <span>Ctrl+K</span>
          </button>
        </div>

        {/* Dynamic Blog Sections */}
        <div className="rail-label">
          <span>栏目　/　SECTORS</span>
          <span>{String(sections.length).padStart(2, "0")}</span>
        </div>

        <ul className="rail-sections">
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
                  aria-current={active ? "page" : undefined}
                >
                  <span>{sec.code}</span>
                  <span className="truncate">{sec.name}</span>
                  <span>
                    [{pubCount}
                    {canWrite && draftCount > 0 && <b>+{draftCount}</b>}]
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>

        {/* Owner Management Controls */}
        {canWrite && (
          <div className="rail-owner mt-6 border-t border-[var(--z-border-dim)] pt-4">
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
      <div className="rail-prefs">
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
                  aria-pressed={selected}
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
                  aria-pressed={selected}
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
