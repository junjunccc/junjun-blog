import React, { useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import type { Post } from "../types/blog";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { PostListRow } from "../components/common/PostListRow";

export const SectionPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { sections, visiblePosts, loading, canWrite, deletePost } = useBlog();
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [draftFilter, setDraftFilter] = useState<"all" | "published" | "draft">(
    "all"
  );
  const [pendingDelete, setPendingDelete] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);

  const decodedSlug = slug ? decodeURIComponent(slug) : "";
  const section = useMemo(
    () =>
      sections.find((s) => s.slug === decodedSlug || s.id === decodedSlug),
    [sections, decodedSlug]
  );

  const sectionPosts = useMemo(() => {
    if (!section) return [];
    return visiblePosts.filter((p) => p.sectionId === section.id);
  }, [section, visiblePosts]);

  const tags = useMemo(() => {
    const set = new Set<string>();
    for (const p of sectionPosts) {
      for (const t of p.tags) set.add(t);
    }
    return [...set];
  }, [sectionPosts]);

  const filteredPosts = useMemo(() => {
    return sectionPosts.filter((p) => {
      if (canWrite && draftFilter === "published" && p.draft) return false;
      if (canWrite && draftFilter === "draft" && !p.draft) return false;
      if (selectedTag && !p.tags.includes(selectedTag)) return false;
      return true;
    });
  }, [sectionPosts, canWrite, draftFilter, selectedTag]);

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
        LOADING SECTOR...
      </div>
    );
  }

  if (!section) {
    return (
      <div className="zato-frame p-8">
        <div className="font-zato-mono text-xs text-[var(--z-red)]">
          [404 // SECTOR NOT FOUND]
        </div>
        <h1 className="font-zato-body mt-2 text-2xl text-[var(--z-ink-strong)]">
          未找到栏目「{decodedSlug}」
        </h1>
        <Link to="/" className="zato-btn mt-4">
          返回首页 / RETURN
        </Link>
      </div>
    );
  }

  const pubCount = sectionPosts.filter((p) => !p.draft).length;
  const draftCount = sectionPosts.filter((p) => p.draft).length;

  return (
    <div className="space-y-8">
      {/* Section Header */}
      <header className="border-y border-[var(--z-border)] bg-[var(--z-bg)] py-6">
        <div className="font-zato-mono mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--z-ink-dim)]">
          <span className="text-[var(--z-gold)]">
            SECTOR {section.code} // SLUG: {section.slug}
          </span>
          <span>
            ENTRIES: {pubCount}
            {canWrite && draftCount > 0 ? ` (+${draftCount} DRAFT)` : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-zato-body m-0 text-3xl font-bold text-[var(--z-ink-strong)]">
              {section.name}
            </h1>
            {section.description && (
              <p className="font-zato-body mt-2 mb-0 text-sm text-[var(--z-ink-dim)]">
                {section.description}
              </p>
            )}
          </div>

          {canWrite && (
            <Link
              to={`/admin/editor?section=${encodeURIComponent(section.id)}`}
              className="zato-btn zato-btn-gold"
            >
              + 在「{section.name}」新建文章
            </Link>
          )}
        </div>
      </header>

      {/* Filters */}
      {(tags.length > 0 || (canWrite && draftCount > 0)) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--z-border-dim)] pb-3">
          <div className="font-zato-mono flex flex-wrap gap-1.5 text-[11px]">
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
            {tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setSelectedTag(selectedTag === tag ? null : tag)}
                className={`cursor-pointer border px-2 py-0.5 ${
                  selectedTag === tag
                    ? "border-[var(--z-gold)] bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                    : "border-[var(--z-border-dim)] bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:border-[var(--z-ice)] hover:text-[var(--z-ink-strong)]"
                }`}
              >
                #{tag}
              </button>
            ))}
          </div>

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
      )}

      {/* Post List */}
      {filteredPosts.length === 0 ? (
        <div className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-6 py-14 text-center">
          <div className="font-zato-mono text-xs text-[var(--z-ink-muted)]">
            // NO RECORDS IN SECTOR [{section.name}]
          </div>
          {canWrite && (
            <Link
              to={`/admin/editor?section=${encodeURIComponent(section.id)}`}
              className="zato-btn zato-btn-gold mt-4"
            >
              + 发布第一篇文章
            </Link>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {filteredPosts.map((post) => (
            <PostListRow
              key={post.id}
              post={post}
              section={section}
              canWrite={canWrite}
              onRequestDelete={(p) => setPendingDelete(p)}
            />
          ))}
        </div>
      )}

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
                所属栏目：{section.name} // 文件：{pendingDelete.fileName}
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
