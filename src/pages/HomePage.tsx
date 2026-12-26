import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import type { Post, WorkStatus } from "../types/blog";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { formatDateShort, PostListRow } from "../components/common/PostListRow";
import { PvHeroStage } from "../components/pv/PvHeroStage";
import { setActiveChapter } from "../components/pv/signalState";
import { estimateReadingMinutes } from "../utils/frontmatter";
import { useRevealOnce } from "../hooks/useRevealOnce";
import { useReducedMotion } from "../hooks/useReducedMotion";

const WORK_STATUS_TEXT: Record<WorkStatus, string> = {
  active: "ACTIVE",
  shipped: "SHIPPED",
  archived: "ARCHIVED",
};

const HOME_CHAPTERS: Record<string, string> = {
  "00": "SIGNAL",
  "01": "SECTORS",
  "02": "PORTFOLIO",
  "03": "TRANSMISSION_LOG",
};

export const HomePage: React.FC = () => {
  const {
    sections,
    visiblePosts,
    visibleWorks,
    links,
    loading,
    error,
    canWrite,
    fxEnabled,
    deletePost,
    resolveAssetUrl,
    refresh,
  } = useBlog();
  const reducedMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedTag = searchParams.get("tag") || null;
  const rawStatus = searchParams.get("status");
  const draftFilter: "all" | "published" | "draft" =
    rawStatus === "published" || rawStatus === "draft" ? rawStatus : "all";
  const [pendingDelete, setPendingDelete] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [activeChap, setActiveChap] = useState<string>("00");

  const homeRootRef = useRef<HTMLDivElement | null>(null);
  const sectorsRef = useRef<HTMLElement | null>(null);

  const reveal01 = useRevealOnce(fxEnabled);
  const reveal02 = useRevealOnce(fxEnabled);
  const reveal03 = useRevealOnce(fxEnabled);

  const setSelectedTag = (tag: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (tag) next.set("tag", tag);
    else next.delete("tag");
    setSearchParams(next, { replace: true });
  };

  const setDraftFilter = (status: "all" | "published" | "draft") => {
    const next = new URLSearchParams(searchParams);
    if (status === "all") next.delete("status");
    else next.set("status", status);
    setSearchParams(next, { replace: true });
  };

  const sectionMap = useMemo(
    () => new Map(sections.map((s) => [s.id, s])),
    [sections]
  );

  const allTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of visiblePosts) {
      for (const t of p.tags) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [visiblePosts]);

  const filteredPosts = useMemo(() => {
    return visiblePosts.filter((p) => {
      if (canWrite && draftFilter === "published" && p.draft) return false;
      if (canWrite && draftFilter === "draft" && !p.draft) return false;
      if (selectedTag && !p.tags.includes(selectedTag)) return false;
      return true;
    });
  }, [visiblePosts, canWrite, draftFilter, selectedTag]);

  // Track which narrative chapter (00..03) is currently centered in viewport
  useEffect(() => {
    if (loading || error) return;
    const root = homeRootRef.current;
    if (!root) return;

    const updateActive = () => {
      const nodes = Array.from(
        root.querySelectorAll<HTMLElement>("[data-chapter]")
      );
      if (nodes.length === 0) return;

      const anchorY = window.innerHeight * 0.58;
      let current = "00";
      for (const el of nodes) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= anchorY) {
          current = el.dataset.chapter || current;
        }
      }
      if (
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 24
      ) {
        current = "03";
      }
      setActiveChap(current);
      setActiveChapter({
        code: current,
        label: HOME_CHAPTERS[current] || "ARCHIVE",
      });
    };

    updateActive();
    window.addEventListener("scroll", updateActive, { passive: true });
    window.addEventListener("resize", updateActive, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateActive);
      window.removeEventListener("resize", updateActive);
      setActiveChapter(null);
    };
  }, [loading, error]);

  const handleScrollToSectors = () => {
    sectorsRef.current?.scrollIntoView({
      behavior: fxEnabled && !reducedMotion ? "smooth" : "auto",
      block: "start",
    });
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deletePost(pendingDelete);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-8 text-xs text-[var(--z-ink-dim)]">
        LOADING ARCHIVE INDEX...
      </div>
    );
  }

  if (error) {
    return (
      <div className="border border-[var(--z-red)] bg-[var(--z-red-dark)] p-6">
        <div className="font-zato-mono text-xs text-[var(--z-red-text)]">
          [ERROR // 加载失败] {error}
        </div>
        <button
          type="button"
          onClick={() => void refresh()}
          className="zato-btn mt-4"
        >
          重试 / RETRY
        </button>
      </div>
    );
  }

  const publishedCount = visiblePosts.filter((p) => !p.draft).length;
  const draftCount = visiblePosts.filter((p) => p.draft).length;
  const homeWorks = visibleWorks.slice(0, 4);

  // Highlight the newest entry as a focal "Lead Dispatch" when viewing the unfiltered full feed
  const showLeadDispatch =
    !selectedTag && draftFilter === "all" && filteredPosts.length > 0;
  const leadPost = showLeadDispatch ? filteredPosts[0] : null;
  const feedPosts = showLeadDispatch ? filteredPosts.slice(1) : filteredPosts;
  const leadSection = leadPost ? sectionMap.get(leadPost.sectionId) : undefined;

  return (
    <div ref={homeRootRef} className="archive-home">
      <PvHeroStage
        sectionCount={sections.length}
        publishedCount={publishedCount}
        draftCount={draftCount}
        workCount={visibleWorks.filter((w) => !w.draft).length}
        linkCount={links.length}
        onScrollToSectors={handleScrollToSectors}
      />

      {/* Continuous 1px narrative signal spine guiding visitor through 01 -> 02 -> 03 */}
      <div className="archive-spine">
        {/* 01 // Sector Matrix */}
        <section
          ref={(el) => {
            sectorsRef.current = el;
            reveal01.ref(el);
          }}
          data-chapter="01"
          data-active={activeChap === "01" ? "true" : undefined}
          data-revealed={reveal01.revealed ? "true" : undefined}
          className="spine-section film-reveal"
        >
          <span className="spine-node" aria-hidden="true" />
          <div className="roll-heading">
            <h2>
              <i>01</i> 栏目索引 <span>SECTORS</span>
            </h2>
            <span>TOTAL {String(sections.length).padStart(2, "0")}</span>
          </div>

          <div className="sector-index">
            {sections.map((sec) => {
              const count = visiblePosts.filter(
                (p) => p.sectionId === sec.id && !p.draft
              ).length;
              const secDrafts = visiblePosts.filter(
                (p) => p.sectionId === sec.id && p.draft
              ).length;
              return (
                <Link
                  key={sec.id}
                  to={`/s/${encodeURIComponent(sec.slug)}`}
                  className="sector-choice"
                >
                  <div className="sector-label">
                    <span>{sec.code}</span>
                    <strong>{sec.name}</strong>
                    <span className="sector-count">
                      [ {String(count).padStart(2, "0")}
                      {canWrite && secDrafts > 0 ? `+${secDrafts}` : ""} ]
                    </span>
                  </div>
                  <div className="sector-description">
                    {sec.description || "暂无栏目说明"}
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* 02 // Portfolio Works Showcase (permanently anchored at 02) */}
        <section
          ref={reveal02.ref}
          data-chapter="02"
          data-active={activeChap === "02" ? "true" : undefined}
          data-revealed={reveal02.revealed ? "true" : undefined}
          className="spine-section film-reveal"
        >
          <span className="spine-node" aria-hidden="true" />
          <div className="roll-heading">
            <h2>
              <i>02</i> 作品集 <span>PORTFOLIO</span>
            </h2>
            <div className="flex items-center gap-3">
              {canWrite && (
                <Link
                  to="/admin/works/editor"
                  className="text-[var(--z-gold)] no-underline hover:underline"
                >
                  + 新建作品
                </Link>
              )}
              <Link
                to="/works"
                className="text-[var(--z-ink)] no-underline hover:text-[var(--z-gold)]"
              >
                全部作品 ({visibleWorks.length}) →
              </Link>
            </div>
          </div>

          {homeWorks.length === 0 ? (
            <div className="portfolio-leader">
              <span>STANDBY // 待显影 · WORKS IN PROGRESS</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {homeWorks.map((work) => (
                <article
                  key={work.id}
                  className="doomer-corner-box zato-card-snap group flex flex-col border border-[var(--z-border-dim)] bg-[var(--z-bg)] hover:border-[var(--z-border)]"
                >
                  {work.coverImage && (
                    <Link
                      to={`/works/${encodeURIComponent(work.id)}`}
                      className="doomer-film-thumb block overflow-hidden border-b border-[var(--z-border-dim)] bg-[var(--z-surface)]"
                    >
                      <img
                        src={resolveAssetUrl(work.coverImage)}
                        alt={work.title}
                        className="h-36 w-full object-cover"
                        loading="lazy"
                      />
                    </Link>
                  )}

                  <div className="flex flex-1 flex-col p-4">
                    <div className="font-zato-mono mb-1.5 flex items-center justify-between gap-2 text-[10px]">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`border px-1.5 py-0.5 ${
                            work.status === "active"
                              ? "border-[var(--z-gold)] text-[var(--z-gold)]"
                              : work.status === "shipped"
                              ? "border-[var(--z-ice)] text-[var(--z-ice-bright)]"
                              : "border-[var(--z-border-dim)] text-[var(--z-ink-muted)]"
                          }`}
                        >
                          {WORK_STATUS_TEXT[work.status]}
                        </span>
                        {work.featured && (
                          <span className="border border-[var(--z-gold)] bg-[var(--z-gold)] px-1.5 py-0.5 font-bold text-[var(--z-gold-ink)]">
                            PINNED
                          </span>
                        )}
                        {work.draft && (
                          <span className="border border-[var(--z-red)] bg-[var(--z-red-dark)] px-1.5 py-0.5 font-bold text-[var(--z-red-text)]">
                            DRAFT
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      to={`/works/${encodeURIComponent(work.id)}`}
                      className="block flex-1 no-underline"
                    >
                      <h3 className="font-zato-body m-0 text-lg font-bold text-[var(--z-ink-strong)] group-hover:text-[var(--z-gold)]">
                        {work.title}
                      </h3>
                      <p className="font-zato-body mt-1.5 mb-0 line-clamp-2 text-xs leading-relaxed text-[var(--z-ink-dim)]">
                        {work.summary}
                      </p>
                    </Link>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--z-border-dim)] pt-3">
                      <div className="font-zato-mono flex flex-wrap gap-1">
                        {work.techStack.slice(0, 4).map((tech) => (
                          <span
                            key={tech}
                            className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-1.5 py-0.5 text-[10px] text-[var(--z-ink-dim)]"
                          >
                            {tech}
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          to={`/works/${encodeURIComponent(work.id)}`}
                          className="zato-btn py-0.5 text-[11px]"
                        >
                          详情 →
                        </Link>
                        {work.githubUrl && (
                          <a
                            href={work.githubUrl}
                            target="_blank"
                            rel="noreferrer noopener"
                            className="zato-btn zato-btn-gold py-0.5 text-[11px]"
                          >
                            GITHUB ↗
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* 03 // Entries Feed */}
        <section
          ref={reveal03.ref}
          data-chapter="03"
          data-active={activeChap === "03" ? "true" : undefined}
          data-revealed={reveal03.revealed ? "true" : undefined}
          className="spine-section film-reveal"
        >
          <span className="spine-node" aria-hidden="true" />
          <div className="roll-heading">
            <h2>
              <i>03</i> 全部文章 <span>TRANSMISSION LOG</span>
            </h2>
            {!canWrite && (
              <span>{String(filteredPosts.length).padStart(2, "0")} ENTRIES</span>
            )}

            {canWrite && (
              <div className="font-zato-mono flex border border-[var(--z-border-mid)] text-[11px]">
                {(
                  [
                    ["all", "全部"],
                    ["published", "公开"],
                    ["draft", "草稿"],
                  ] as const
                ).map(([id, label], idx) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setDraftFilter(id)}
                    className={`cursor-pointer px-2.5 py-1 ${
                      idx > 0 ? "border-l border-[var(--z-border-mid)]" : ""
                    } ${
                      draftFilter === id
                        ? "bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                        : "bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Tag Filter Strip */}
          {allTags.length > 0 && (
            <div className="archive-tags">
              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className={`cursor-pointer border px-2 py-0.5 ${
                  selectedTag === null
                    ? "border-[var(--z-ink-strong)] bg-[var(--z-ink-strong)] font-bold text-[var(--z-ink-on-strong)]"
                    : "border-[var(--z-border-mid)] bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
                }`}
              >
                ALL
              </button>
              {allTags.map(([tag, count]) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setSelectedTag(selectedTag === tag ? null : tag)
                  }
                  className={`cursor-pointer border px-2 py-0.5 ${
                    selectedTag === tag
                      ? "border-[var(--z-gold)] bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                      : "border-[var(--z-border-dim)] bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:border-[var(--z-ice)] hover:text-[var(--z-ink-strong)]"
                  }`}
                >
                  #{tag} ({count})
                </button>
              ))}
            </div>
          )}

          {/* Focal Lead Dispatch (newest entry) */}
          {leadPost && (
            <article className="lead-dispatch doomer-corner-box group">
              <div className="lead-dispatch-meta">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="lead-badge">LATEST // 最新归档</span>
                  <time dateTime={leadPost.createdAt}>
                    {formatDateShort(leadPost.createdAt)}
                  </time>
                  {leadSection && (
                    <Link
                      to={`/s/${encodeURIComponent(leadSection.slug)}`}
                      className="border border-[var(--z-border-dim)] bg-[var(--z-bg)] px-1.5 py-0.5 text-[10px] text-[var(--z-ice-bright)] no-underline hover:border-[var(--z-ice)]"
                    >
                      {leadSection.code} // {leadSection.name}
                    </Link>
                  )}
                  {leadPost.draft && (
                    <span className="border border-[var(--z-red)] bg-[var(--z-red-dark)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--z-red-text)]">
                      DRAFT
                    </span>
                  )}
                  {leadPost.contentLoadError ? (
                    <span className="text-[var(--z-red-text)]">[正文加载异常]</span>
                  ) : (
                    <span>
                      {estimateReadingMinutes(leadPost.content)} MIN READ
                    </span>
                  )}
                </div>

                {canWrite && (
                  <div className="flex items-center gap-2">
                    <Link
                      to={`/admin/editor/${encodeURIComponent(leadPost.id)}`}
                      className="border border-[var(--z-border-mid)] bg-[var(--z-bg)] px-2 py-0.5 text-[10px] text-[var(--z-ink)] no-underline hover:border-[var(--z-gold)] hover:text-[var(--z-gold)]"
                    >
                      编辑
                    </Link>
                    <button
                      type="button"
                      onClick={() => setPendingDelete(leadPost)}
                      className="cursor-pointer border border-[var(--z-red)] bg-[var(--z-bg)] px-2 py-0.5 text-[10px] text-[var(--z-red-text)] hover:bg-[var(--z-red)] hover:text-[var(--z-red-ink)]"
                    >
                      删除
                    </button>
                  </div>
                )}
              </div>

              <Link
                to={`/p/${encodeURIComponent(leadPost.id)}`}
                className="lead-dispatch-body"
              >
                <h3>{leadPost.title}</h3>
                <p>{leadPost.excerpt}</p>
              </Link>

              <div className="lead-dispatch-foot">
                <div className="entry-tags !m-0">
                  {leadPost.tags.map((tag) => (
                    <span key={tag}>#{tag}</span>
                  ))}
                </div>
                <Link
                  to={`/p/${encodeURIComponent(leadPost.id)}`}
                  className="zato-btn zato-btn-gold py-1 text-xs"
                >
                  进入阅读 / READ →
                </Link>
              </div>
            </article>
          )}

          {filteredPosts.length === 0 ? (
            <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-6 py-12 text-center text-xs text-[var(--z-ink-muted)]">
              // NO RECORDS FOUND
            </div>
          ) : (
            <div className="archive-feed">
              {feedPosts.map((post) => (
                <PostListRow
                  key={post.id}
                  post={post}
                  section={sectionMap.get(post.sectionId)}
                  canWrite={canWrite}
                  onRequestDelete={(p) => setPendingDelete(p)}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="确认删除该文章？"
        description={
          pendingDelete && (
            <div className="space-y-1.5">
              <div>
                目标文章：
                <strong className="text-[var(--z-ink-strong)]">
                  {pendingDelete.title}
                </strong>
              </div>
              <div className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
                所属栏目：
                {sectionMap.get(pendingDelete.sectionId)?.name ||
                  pendingDelete.sectionId}{" "}
                // 文件：{pendingDelete.fileName}
              </div>
              <div className="text-xs text-[var(--z-red-text)]">
                警告：删除后文章文件将从仓库/磁盘中移除，请确认后再执行。
              </div>
            </div>
          )
        }
        busy={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
