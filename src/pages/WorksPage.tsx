import React, { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import type { Work, WorkStatus } from "../types/blog";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { formatDateShort } from "../components/common/PostListRow";

const STATUS_LABEL: Record<WorkStatus, string> = {
  active: "ACTIVE // 进行中",
  shipped: "SHIPPED // 已发布",
  archived: "ARCHIVED // 归档",
};

export const WorksPage: React.FC = () => {
  const { visibleWorks, loading, canWrite, deleteWork, resolveAssetUrl } =
    useBlog();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedTech = searchParams.get("tech") || null;
  const rawStatus = searchParams.get("status");
  const statusFilter: "all" | WorkStatus =
    rawStatus === "active" || rawStatus === "shipped" || rawStatus === "archived"
      ? rawStatus
      : "all";
  const [pendingDelete, setPendingDelete] = useState<Work | null>(null);
  const [deleting, setDeleting] = useState(false);

  const setSelectedTech = (tech: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (tech) next.set("tech", tech);
    else next.delete("tech");
    setSearchParams(next, { replace: true });
  };

  const setStatusFilter = (status: "all" | WorkStatus) => {
    const next = new URLSearchParams(searchParams);
    if (status === "all") next.delete("status");
    else next.set("status", status);
    setSearchParams(next, { replace: true });
  };

  const allTechs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const w of visibleWorks) {
      for (const t of w.techStack) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [visibleWorks]);

  const filteredWorks = useMemo(() => {
    return visibleWorks.filter((w) => {
      if (statusFilter !== "all" && w.status !== statusFilter) return false;
      if (selectedTech && !w.techStack.includes(selectedTech)) return false;
      return true;
    });
  }, [visibleWorks, statusFilter, selectedTech]);

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteWork(pendingDelete);
      setPendingDelete(null);
    } finally {
      setDeleting(false);
    }
  };

  if (loading) {
    return (
      <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-8 text-xs text-[var(--z-ink-dim)]">
        LOADING PORTFOLIO...
      </div>
    );
  }

  const pubCount = visibleWorks.filter((w) => !w.draft).length;
  const draftCount = visibleWorks.filter((w) => w.draft).length;

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="border-y border-[var(--z-border)] bg-[var(--z-bg)] py-6">
        <div className="font-zato-mono mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--z-ink-dim)]">
          <span className="text-[var(--z-gold)]">
            PORTFOLIO // 作品集
          </span>
          <span>
            WORKS: {pubCount}
            {canWrite && draftCount > 0 ? ` (+${draftCount} DRAFT)` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="zato-wordmark zato-chroma m-0 text-3xl text-[var(--z-ink-strong)]">
              WORKS // 作品集
            </h1>
            <p className="font-zato-body mt-2 mb-0 text-sm text-[var(--z-ink-dim)]">
              展示个人项目与开源仓库。
            </p>
          </div>

          {canWrite && (
            <Link to="/admin/works/editor" className="zato-btn zato-btn-gold">
              + 新建作品 / NEW WORK
            </Link>
          )}
        </div>
      </header>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--z-border-dim)] pb-3">
        <div className="font-zato-mono flex flex-wrap gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => setSelectedTech(null)}
            className={`cursor-pointer border px-2 py-0.5 ${
              selectedTech === null
                ? "border-[var(--z-ink-strong)] bg-[var(--z-ink-strong)] font-bold text-[var(--z-ink-on-strong)]"
                : "border-[var(--z-border-mid)] bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
            }`}
          >
            ALL
          </button>
          {allTechs.map(([tech, count]) => (
            <button
              key={tech}
              type="button"
              onClick={() =>
                setSelectedTech(selectedTech === tech ? null : tech)
              }
              className={`cursor-pointer border px-2 py-0.5 ${
                selectedTech === tech
                  ? "border-[var(--z-gold)] bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                  : "border-[var(--z-border-dim)] bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:border-[var(--z-ice)] hover:text-[var(--z-ink-strong)]"
              }`}
            >
              {tech} ({count})
            </button>
          ))}
        </div>

        <div className="font-zato-mono flex border border-[var(--z-border-mid)] text-[11px]">
          {(
            [
              ["all", "全部"],
              ["active", "进行中"],
              ["shipped", "已发布"],
              ["archived", "归档"],
            ] as const
          ).map(([id, label], idx) => (
            <button
              key={id}
              type="button"
              onClick={() => setStatusFilter(id)}
              className={`cursor-pointer px-2.5 py-1 ${
                idx > 0 ? "border-l border-[var(--z-border-mid)]" : ""
              } ${
                statusFilter === id
                  ? "bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                  : "bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Works Grid */}
      {filteredWorks.length === 0 ? (
        <div className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-6 py-14 text-center">
          <div className="font-zato-mono text-xs text-[var(--z-ink-muted)]">
            // NO PORTFOLIO WORKS RECORDED YET
          </div>
          {canWrite && (
            <Link
              to="/admin/works/editor"
              className="zato-btn zato-btn-gold mt-4"
            >
              + 发布第一个作品
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredWorks.map((work) => (
            <article
              key={work.id}
              className="doomer-corner-box zato-card-snap group flex flex-col border border-[var(--z-border-dim)] bg-[var(--z-bg)] transition-colors duration-75 hover:border-[var(--z-border)]"
            >
              {work.coverImage && (
                <Link
                  to={`/works/${encodeURIComponent(work.id)}`}
                  className="doomer-film-thumb block overflow-hidden border-b border-[var(--z-border-dim)] bg-[var(--z-surface)]"
                >
                  <img
                    src={resolveAssetUrl(work.coverImage)}
                    alt={work.title}
                    className="h-44 w-full object-cover"
                    loading="lazy"
                  />
                </Link>
              )}

              <div className="flex flex-1 flex-col p-5">
                <div className="font-zato-mono mb-2 flex flex-wrap items-center justify-between gap-2 text-[10px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`border px-1.5 py-0.5 ${
                        work.status === "active"
                          ? "border-[var(--z-gold)] text-[var(--z-gold)]"
                          : work.status === "shipped"
                          ? "border-[var(--z-ice)] text-[var(--z-ice-bright)]"
                          : "border-[var(--z-border-dim)] text-[var(--z-ink-muted)]"
                      }`}
                    >
                      {STATUS_LABEL[work.status]}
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
                  <span className="text-[var(--z-ink-muted)]">
                    {formatDateShort(work.createdAt)}
                  </span>
                </div>

                <Link
                  to={`/works/${encodeURIComponent(work.id)}`}
                  className="block flex-1 no-underline"
                >
                  <h2 className="font-zato-body m-0 text-xl font-bold text-[var(--z-ink-strong)] group-hover:text-[var(--z-gold)]">
                    {work.title}
                  </h2>
                  <p className="font-zato-body mt-2 mb-0 text-sm leading-relaxed text-[var(--z-ink-dim)]">
                    {work.summary}
                  </p>
                </Link>

                {work.techStack.length > 0 && (
                  <div className="font-zato-mono mt-4 flex flex-wrap gap-1.5">
                    {work.techStack.map((tech) => (
                      <span
                        key={tech}
                        className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-1.5 py-0.5 text-[10px] text-[var(--z-ink-dim)]"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                )}

                {/* Card Footer Links */}
                <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--z-border-dim)] pt-3.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/works/${encodeURIComponent(work.id)}`}
                      className="zato-btn py-1 text-xs"
                    >
                      查看文章 →
                    </Link>
                    {work.githubUrl && (
                      <a
                        href={work.githubUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="zato-btn zato-btn-gold py-1 text-xs"
                      >
                        GITHUB ↗
                      </a>
                    )}
                    {work.demoUrl && (
                      <a
                        href={work.demoUrl}
                        target="_blank"
                        rel="noreferrer noopener"
                        className="zato-btn py-1 text-xs"
                      >
                        DEMO ↗
                      </a>
                    )}
                  </div>

                  {canWrite && (
                    <div className="font-zato-mono flex items-center gap-1.5">
                      <Link
                        to={`/admin/works/editor/${encodeURIComponent(work.id)}`}
                        className="border border-[var(--z-border-mid)] bg-[var(--z-bg)] px-2 py-0.5 text-[10px] text-[var(--z-ink)] no-underline hover:border-[var(--z-gold)] hover:text-[var(--z-gold)]"
                      >
                        编辑
                      </Link>
                      <button
                        type="button"
                        onClick={() => setPendingDelete(work)}
                        className="cursor-pointer border border-[var(--z-red)] bg-[var(--z-bg)] px-2 py-0.5 text-[10px] text-[var(--z-red-text)] hover:bg-[var(--z-red)] hover:text-[var(--z-red-ink)]"
                      >
                        删除
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="确认删除该作品？"
        description={
          pendingDelete && (
            <div className="space-y-1.5">
              <div>
                目标作品：
                <strong className="text-[var(--z-ink-strong)]">
                  {pendingDelete.title}
                </strong>
              </div>
              <div className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
                文件：{pendingDelete.fileName}
              </div>
              <div className="text-xs text-[var(--z-red-text)]">
                警告：删除后作品记录将从仓库/磁盘中移除，请确认后再执行。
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
