import React from "react";
import { Link } from "react-router-dom";
import type { Post, Section } from "../../types/blog";
import { estimateReadingMinutes } from "../../utils/frontmatter";

interface PostListRowProps {
  post: Post;
  section?: Section;
  canWrite: boolean;
  onRequestDelete?: (post: Post) => void;
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}.${m}.${day}`;
}

export const PostListRow: React.FC<PostListRowProps> = ({
  post,
  section,
  canWrite,
  onRequestDelete,
}) => {
  const readMins = estimateReadingMinutes(post.content);

  return (
    <article className="archive-entry group">
      <time dateTime={post.createdAt}>{formatDateShort(post.createdAt)}</time>
      <div className="entry-meta">
        <div className="flex flex-wrap items-center gap-2.5">
          {section && (
            <Link
              to={`/s/${encodeURIComponent(section.slug)}`}
              className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-1.5 py-0.5 text-[10px] text-[var(--z-ice-bright)] no-underline hover:border-[var(--z-ice)]"
            >
              {section.code} // {section.name}
            </Link>
          )}
          {post.draft && (
            <span className="border border-[var(--z-red)] bg-[var(--z-red-dark)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--z-red-text)]">
              DRAFT // 仅站长可见
            </span>
          )}
          {post.contentLoadError ? (
            <span className="text-[var(--z-red-text)]">[正文加载异常]</span>
          ) : (
            <span>{readMins} MIN READ</span>
          )}
        </div>

        {canWrite && (
          <div className="flex items-center gap-2">
            <Link
              to={`/admin/editor/${encodeURIComponent(post.id)}`}
              className="border border-[var(--z-border-mid)] bg-[var(--z-bg)] px-2 py-0.5 text-[10px] text-[var(--z-ink)] no-underline hover:border-[var(--z-gold)] hover:text-[var(--z-gold)]"
            >
              编辑
            </Link>
            {onRequestDelete && (
              <button
                type="button"
                onClick={() => onRequestDelete(post)}
                className="cursor-pointer border border-[var(--z-red)] bg-[var(--z-bg)] px-2 py-0.5 text-[10px] text-[var(--z-red-text)] hover:bg-[var(--z-red)] hover:text-[var(--z-red-ink)]"
              >
                删除
              </button>
            )}
          </div>
        )}
      </div>

      <Link
        to={`/p/${encodeURIComponent(post.id)}`}
        className="entry-link"
      >
        <h2>
          {post.title}
        </h2>
        <p>
          {post.excerpt}
        </p>
      </Link>

      {post.tags.length > 0 && (
        <div className="entry-tags">
          {post.tags.map((tag) => (
            <span key={tag}>#{tag}</span>
          ))}
        </div>
      )}
    </article>
  );
};
