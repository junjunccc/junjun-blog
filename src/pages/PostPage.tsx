import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import { estimateReadingMinutes } from "../utils/frontmatter";
import { extractTocHeadings } from "../utils/toc";
import { MarkdownRenderer } from "../components/markdown/MarkdownRenderer";
import { InlineMathText } from "../components/markdown/InlineMathText";
import { ConfirmDialog } from "../components/common/ConfirmDialog";
import { formatDateShort } from "../components/common/PostListRow";

export const PostPage: React.FC = () => {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const {
    sections,
    visiblePosts,
    loading,
    canWrite,
    savePost,
    deletePost,
    refresh,
  } = useBlog();

  const [activeHeadingId, setActiveHeadingId] = useState<string>("");
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const decodedId = postId ? decodeURIComponent(postId) : "";
  const post = useMemo(
    () =>
      visiblePosts.find((p) => p.id === decodedId || p.slug === decodedId),
    [visiblePosts, decodedId]
  );

  const section = useMemo(
    () => (post ? sections.find((s) => s.id === post.sectionId) : undefined),
    [sections, post]
  );

  const headings = useMemo(
    () => (post ? extractTocHeadings(post.content) : []),
    [post]
  );

  const { prevPost, nextPost } = useMemo(() => {
    if (!post) return { prevPost: null, nextPost: null };
    const sameSec = visiblePosts.filter((p) => p.sectionId === post.sectionId);
    const idx = sameSec.findIndex((p) => p.id === post.id);
    return {
      prevPost: idx > 0 ? sameSec[idx - 1] : null,
      nextPost: idx >= 0 && idx < sameSec.length - 1 ? sameSec[idx + 1] : null,
    };
  }, [post, visiblePosts]);

  useEffect(() => {
    if (headings.length === 0) return;
    const onScroll = () => {
      let current = headings[0]?.id || "";
      for (const h of headings) {
        const el = document.getElementById(h.id);
        if (el) {
          const rect = el.getBoundingClientRect();
          if (rect.top <= 120) {
            current = h.id;
          }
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
    if (!post) return;
    setBusy(true);
    try {
      await savePost({
        ...post,
        draft: !post.draft,
        updatedAt: new Date().toISOString(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!post) return;
    setBusy(true);
    try {
      const targetSectionSlug = section?.slug;
      await deletePost(post);
      setConfirmDeleteOpen(false);
      navigate(
        targetSectionSlug ? `/s/${encodeURIComponent(targetSectionSlug)}` : "/"
      );
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-8 text-xs text-[var(--z-ink-dim)]">
        DECODING RECORD...
      </div>
    );
  }

  if (!post) {
    return (
      <div className="zato-frame p-8">
        <div className="font-zato-mono text-xs text-[var(--z-red)]">
          [404 // RECORD NOT FOUND]
        </div>
        <h1 className="font-zato-body mt-2 text-2xl text-[var(--z-ink-strong)]">
          该文章不存在或仅对站长可见
        </h1>
        <Link to="/" className="zato-btn mt-4">
          返回首页 / RETURN
        </Link>
      </div>
    );
  }

  const readMins = estimateReadingMinutes(post.content);

  return (
    <div className="flex flex-col gap-10 xl:flex-row xl:items-start">
      {/* Main Article Column */}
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
            {section ? (
              <Link
                to={`/s/${encodeURIComponent(section.slug)}`}
                className="text-[var(--z-gold)] no-underline hover:underline"
              >
                {section.code} // {section.name}
              </Link>
            ) : (
              <span>{post.sectionId}</span>
            )}
          </div>

          {canWrite && (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/admin/editor/${encodeURIComponent(post.id)}`}
                className="zato-btn zato-btn-gold py-1 text-xs"
              >
                编辑文章
              </Link>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleToggleDraft()}
                className="zato-btn py-1 text-xs"
              >
                {post.draft ? "转为公开" : "转为草稿"}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmDeleteOpen(true)}
                className="zato-btn zato-btn-danger py-1 text-xs"
              >
                删除文章
              </button>
            </div>
          )}
        </div>

        {/* Title & Metadata Block */}
        <header className="mb-8 border-b border-[var(--z-border)] pb-6">
          {post.draft && (
            <div className="font-zato-mono mb-3 inline-block border border-[var(--z-red)] bg-[var(--z-red-dark)] px-2.5 py-1 text-[11px] font-bold text-[var(--z-red-text)]">
              [ DRAFT // 草稿状态 · 访客不可见 ]
            </div>
          )}

          <h1 className="font-zato-body m-0 text-3xl font-bold leading-snug text-[var(--z-ink-strong)] sm:text-4xl">
            {post.title}
          </h1>

          <div className="font-zato-mono mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[var(--z-ink-dim)]">
            <span>PUBLISHED: {formatDateShort(post.createdAt)}</span>
            <span>UPDATED: {formatDateShort(post.updatedAt)}</span>
            {!post.contentLoadError && <span>EST: {readMins} MIN</span>}
            <span>ID: {post.id}</span>
          </div>

          {post.tags.length > 0 && (
            <div className="font-zato-mono mt-3 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <span
                  key={tag}
                  className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-2 py-0.5 text-[11px] text-[var(--z-ice-bright)]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}
        </header>

        {/* Mobile / Tablet Collapsible TOC */}
        {headings.length > 0 && (
          <details className="mb-8 border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-4 xl:hidden">
            <summary className="font-zato-mono cursor-pointer text-xs tracking-[0.12em] text-[var(--z-gold)]">
              TOC // 目录大纲 ({headings.length})
            </summary>
            <ul className="m-0 mt-3 list-none space-y-1.5 p-0">
              {headings.map((h) => (
                <li
                  key={h.id}
                  style={{ paddingLeft: `${(h.level - 1) * 14}px` }}
                >
                  <button
                    type="button"
                    onClick={() => scrollToHeading(h.id)}
                    className="font-zato-body cursor-pointer border-0 bg-transparent p-0 text-left text-sm text-[var(--z-ink)] hover:text-[var(--z-gold)]"
                  >
                    <InlineMathText text={h.text} />
                  </button>
                </li>
              ))}
            </ul>
          </details>
        )}

        {/* Markdown Body or Load Error Banner */}
        {post.contentLoadError ? (
          <div className="border border-[var(--z-red)] bg-[var(--z-red-dark)] p-6">
            <div className="font-zato-mono text-xs font-bold text-[var(--z-red-text)]">
              [LOAD_ERROR // 正文加载失败]
            </div>
            <p className="font-zato-body mt-2 mb-0 text-sm text-[var(--z-ink)]">
              {post.contentLoadError}
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void refresh()}
                className="zato-btn zato-btn-gold text-xs"
              >
                重新加载 / RETRY
              </button>
              <Link to="/" className="zato-btn text-xs">
                返回首页 / INDEX
              </Link>
            </div>
          </div>
        ) : (
          <MarkdownRenderer content={post.content} />
        )}

        {/* Prev / Next Navigation */}
        {(prevPost || nextPost) && (
          <nav className="mt-12 grid grid-cols-1 gap-4 border-t border-[var(--z-border-dim)] pt-6 sm:grid-cols-2">
            <div>
              {prevPost && (
                <Link
                  to={`/p/${encodeURIComponent(prevPost.id)}`}
                  className="block border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-4 no-underline hover:border-[var(--z-gold)]"
                >
                  <div className="font-zato-mono text-[10px] text-[var(--z-ink-muted)]">
                    ← PREV // 较新一篇
                  </div>
                  <div className="font-zato-body mt-1 text-sm font-bold text-[var(--z-ink-strong)]">
                    {prevPost.title}
                  </div>
                </Link>
              )}
            </div>
            <div>
              {nextPost && (
                <Link
                  to={`/p/${encodeURIComponent(nextPost.id)}`}
                  className="block border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-4 text-right no-underline hover:border-[var(--z-gold)]"
                >
                  <div className="font-zato-mono text-[10px] text-[var(--z-ink-muted)]">
                    NEXT // 较早一篇 →
                  </div>
                  <div className="font-zato-body mt-1 text-sm font-bold text-[var(--z-ink-strong)]">
                    {nextPost.title}
                  </div>
                </Link>
              )}
            </div>
          </nav>
        )}
      </article>

      {/* Desktop Sticky TOC Sidebar */}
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

      {/* Mandatory Delete Confirmation Warning Modal */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        title="确认删除该文章？"
        description={
          <div className="space-y-1.5">
            <div>
              待删除文章：
              <strong className="text-[var(--z-ink-strong)]">{post.title}</strong>
            </div>
            <div className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
              所属栏目：{section?.name || post.sectionId} // 文件：{post.fileName}
            </div>
            <div className="text-xs text-[var(--z-red-text)]">
              警告：删除后文章文件将从仓库/磁盘中移除，操作不可直接撤销。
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
