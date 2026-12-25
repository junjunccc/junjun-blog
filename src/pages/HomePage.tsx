import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import type { Post } from "../types/blog";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { PostListRow } from "../components/common/PostListRow";
import { PvHeroStage } from "../components/pv/PvHeroStage";

export const HomePage: React.FC = () => {
  const {
    sections,
    visiblePosts,
    visibleWorks,
    loading,
    error,
    canWrite,
    deletePost,
    refresh,
  } = useBlog();
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [draftFilter, setDraftFilter] = useState<"all" | "published" | "draft">(
    "all"
  );
  const [pendingDelete, setPendingDelete] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  return (
    <div className="space-y-10">
      {/* Z.A.T.O. PV Cinema Masthead + 3-Panel Stippled Triptych */}
      <PvHeroStage
        sectionCount={sections.length}
        publishedCount={publishedCount}
        draftCount={draftCount}
        workCount={visibleWorks.filter((w) => !w.draft).length}
      />

      {/* Sector Matrix */}
      <section>
        <div className="font-zato-mono mb-3 flex items-center justify-between border-b border-[var(--z-border-dim)] pb-2 text-xs tracking-[0.14em] text-[var(--z-ink-dim)]">
          <span>01 // SECTORS INDEX · 栏目索引</span>
          <span>TOTAL {sections.length}</span>
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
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
                className="zato-card-snap group block border border-[var(--z-border-dim)] bg-[var(--z-bg)] p-4 no-underline transition-colors duration-75 hover:border-[var(--z-gold)] hover:bg-[var(--z-surface-hover)]"
              >
                <div className="font-zato-mono flex items-center justify-between text-[11px] text-[var(--z-ink-muted)]">
                  <span className="text-[var(--z-gold)]">SECTOR {sec.code}</span>
                  <span>
                    [{count}
                    {canWrite && secDrafts > 0 ? `+${secDrafts}` : ""}]
                  </span>
                </div>
                <div className="font-zato-body mt-1.5 text-lg font-bold text-[var(--z-ink-strong)] group-hover:text-[var(--z-gold)]">
                  {sec.name}
                </div>
                <div className="font-zato-body mt-1 line-clamp-2 text-xs text-[var(--z-ink-dim)]">
                  {sec.description || "暂无栏目说明"}
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Entries Feed */}
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--z-border-dim)] pb-2">
          <span className="font-zato-mono text-xs tracking-[0.14em] text-[var(--z-ink-dim)]">
            02 // TRANSMISSION LOG · 全部文章
          </span>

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
          <div className="font-zato-mono mb-4 flex flex-wrap items-center gap-1.5 text-[11px]">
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

        {filteredPosts.length === 0 ? (
          <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-6 py-12 text-center text-xs text-[var(--z-ink-muted)]">
            // NO RECORDS FOUND
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filteredPosts.map((post) => (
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
