import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import { estimateReadingMinutes } from "../utils/frontmatter";
import { extractTocHeadings } from "../utils/toc";
import { MarkdownRenderer } from "../components/markdown/MarkdownRenderer";
import { InlineMathText } from "../components/markdown/InlineMathText";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { formatDateShort } from "../components/common/PostListRow";

export const WorkDetailPage: React.FC = () => {
  const { workId } = useParams<{ workId: string }>();
  const navigate = useNavigate();
  const {
    visibleWorks,
    loading,
    canWrite,
    saveWork,
    deleteWork,
    resolveAssetUrl,
    refresh,
  } = useBlog();

  const [activeHeadingId, setActiveHeadingId] = useState("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const decodedId = workId ? decodeURIComponent(workId) : "";
  const work = useMemo(
    () =>
      visibleWorks.find((w) => w.id === decodedId || w.slug === decodedId),
    [visibleWorks, decodedId]
  );

  const headings = useMemo(
    () => (work ? extractTocHeadings(work.content) : []),
    [work]
  );

  useEffect(() => {
    if (headings.length === 0) return;
    const onScroll = () => {
      let current = headings[0]?.id || "";
      for (const h of headings) {
        const el = document.getElementById(h.id);
        if (el && el.getBoundingClientRect().top <= 120) {
          current = h.id;
        }
      }
      setActiveHeadingId(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [headings]);

  const scrollToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      setActiveHeadingId(id);
    }
  };

  const handleToggleDraft = async () => {
    if (!work) return;
    setBusy(true);
    try {
      await saveWork({
        ...work,
        draft: !work.draft,
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!work) return;
    setBusy(true);
    try {
      await deleteWork(work);
      setConfirmDeleteOpen(false);
      navigate("/works");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-8 text-xs text-[var(--z-ink-dim)]">
        DECODING WORK RECORD...
      </div>
    );
  }

  if (!work) {
    return (
      <div className="zato-frame p-8">
        <div className="font-zato-mono text-xs text-[var(--z-red)]">
          [404 // WORK NOT FOUND]
        </div>
        <h1 className="font-zato-body mt-2 text-2xl text-[var(--z-ink-strong)]">
          未找到该作品或仅站长可见
        </h1>
        <Link to="/works" className="zato-btn mt-4">
          返回作品集 / RETURN
        </Link>
      </div>
    );
  }

  const readMins = estimateReadingMinutes(work.content);

  return (
    <div className="flex flex-col gap-10 xl:flex-row xl:items-start">
      <article className="min-w-0 flex-1">
        {/* Top Breadcrumb & Owner Controls */}
        <div className="font-zato-mono mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--z-border-dim)] pb-3 text-xs">
          <div className="flex items-center gap-2 text-[var(--z-ink-dim)]">
            <Link
              to="/"
              className="text-[var(--z-ink-dim)] no-underline hover:text-[var(--z-ink-strong)]"
            >
              INDEX
            </Link>
            <span>/</span>
            <Link
              to="/works"
              className="text-[var(--z-gold)] no-underline hover:underline"
            >
              WORKS // 作品集
            </Link>
          </div>

          {canWrite && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/admin/works/editor/${encodeURIComponent(work.id)}`}
                className="zato-btn zato-btn-gold py-1 text-xs"
              >
                编辑作品
              </Link>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleDraft()}
                className="zato-btn py-1 text-xs"
              >
                {work.draft ? "转为公开" : "转为草稿"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDeleteOpen(true)}
                className="zato-btn zato-btn-danger py-1 text-xs"
              >
                删除作品
              </button>
            </div>
          )}
        </div>

        {/* Project Header & GitHub Link Strip */}
        <header className="mb-8 border border-[var(--z-border)] bg-[var(--z-bg)]">
          {work.coverImage && (
            <div className="border-b border-[var(--z-border-dim)] bg-[var(--z-surface)]">
              <img
                src={resolveAssetUrl(work.coverImage)}
                alt={work.title}
                className="max-h-80 w-full object-cover"
              />
            </div>
          )}

          <div className="p-6">
            <div className="font-zato-mono mb-3 flex flex-wrap items-center gap-2 text-[11px]">
              <span className="border border-[var(--z-gold)] px-2 py-0.5 text-[var(--z-gold)]">
                STATUS: {work.status.toUpperCase()}
              </span>
              {work.featured && (
                <span className="border border-[var(--z-gold)] bg-[var(--z-gold)] px-2 py-0.5 font-bold text-[var(--z-gold-ink)]">
                  PINNED
                </span>
              )}
              {work.draft && (
                <span className="border border-[var(--z-red)] bg-[var(--z-red-dark)] px-2 py-0.5 font-bold text-[var(--z-red-text)]">
                  DRAFT // 仅站长可见
                </span>
              )}
            </div>

            <h1 className="font-zato-body m-0 text-3xl font-bold leading-snug text-[var(--z-ink-strong)] sm:text-4xl">
              {work.title}
            </h1>
            {work.summary && (
              <p className="font-zato-body mt-3 mb-0 text-base text-[var(--z-ink-body)]">
                {work.summary}
              </p>
            )}

            <div className="font-zato-mono mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--z-ink-dim)]">
              <span>CREATED: {formatDateShort(work.createdAt)}</span>
              <span>UPDATED: {formatDateShort(work.updatedAt)}</span>
              {!work.contentLoadError && <span>EST: {readMins} MIN</span>}
            </div>

            {work.techStack.length > 0 && (
              <div className="font-zato-mono mt-3 flex flex-wrap gap-2">
                {work.techStack.map((tech) => (
                  <span
                    key={tech}
                    className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-2 py-0.5 text-[11px] text-[var(--z-ice-bright)]"
                  >
                    {tech}
                  </span>
                ))}
              </div>
            )}

            {/* Prominent GitHub & Demo links */}
            {(work.githubUrl || work.demoUrl) && (
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--z-border-dim)] pt-4">
                {work.githubUrl && (
                  <a
                    href={work.githubUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="zato-btn zato-btn-gold"
                  >
                    GITHUB 仓库 / REPOSITORY ↗
                  </a>
                )}
                {work.demoUrl && (
                  <a
                    href={work.demoUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="zato-btn"
                  >
                    在线演示 / LIVE DEMO ↗
                  </a>
                )}
              </div>
            )}
          </div>
        </header>

        {/* Markdown Body or Load Error Banner */}
        {work.contentLoadError ? (
          <div className="border border-[var(--z-red)] bg-[var(--z-red-dark)] p-6">
            <div className="font-zato-mono text-xs font-bold text-[var(--z-red-text)]">
              [LOAD_ERROR // 作品正文加载失败]
            </div>
            <p className="font-zato-body mt-2 mb-0 text-sm text-[var(--z-ink)]">
              {work.contentLoadError}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void refresh()}
                className="zato-btn zato-btn-gold text-xs"
              >
                重新加载 / RETRY
              </button>
              <Link to="/works" className="zato-btn text-xs">
                返回作品集 / WORKS
              </Link>
            </div>
          </div>
        ) : (
          <MarkdownRenderer content={work.content} />
        )}
      </article>

      {/* Desktop Sticky TOC */}
      {headings.length > 0 && (
        <aside className="hidden w-60 shrink-0 xl:sticky xl:top-8 xl:block">
          <div className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-4">
            <div className="font-zato-mono mb-3 border-b border-[var(--z-border-dim)] pb-2 text-[11px] tracking-[0.14em] text-[var(--z-gold)]">
              TOC // 目录大纲
            </div>
            <ul className="m-0 max-h-[70vh] list-none space-y-1.5 overflow-y-auto p-0">
              {headings.map((h) => {
                const isActive = activeHeadingId === h.id;
                return (
                  <li
                    key={h.id}
                    style={{ paddingLeft: `${(h.level - 1) * 12}px` }}
                  >
                    <button
                      type="button"
                      onClick={() => scrollToHeading(h.id)}
                      className={`font-zato-body block w-full cursor-pointer border-0 border-l bg-transparent py-0.5 pl-2.5 text-left text-xs leading-snug ${
                        isActive
                          ? "border-[var(--z-gold)] font-bold text-[var(--z-gold)]"
                          : "border-[var(--z-border-dim)] text-[var(--z-ink-dim)] hover:border-[var(--z-ice)] hover:text-[var(--z-ink-strong)]"
                      }`}
                    >
                      <InlineMathText text={h.text} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>
      )}

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="确认删除该作品？"
        description={
          <div className="space-y-1.5">
            <div>
              待删除作品：
              <strong className="text-[var(--z-ink-strong)]">{work.title}</strong>
            </div>
            <div className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
              文件：{work.fileName}
            </div>
            <div className="text-xs text-[var(--z-red-text)]">
              警告：删除后作品文件将从仓库/磁盘中移除，操作不可直接撤销。
            </div>
          </div>
        }
        busy={busy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
