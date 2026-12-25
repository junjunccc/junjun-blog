import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useBlog } from "../../context/BlogContext";
import { formatDateShort } from "../common/PostListRow";

export const SearchModal: React.FC = () => {
  const { searchOpen, setSearchOpen, visiblePosts, visibleWorks, sections } =
    useBlog();
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (searchOpen) {
      setQuery("");
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [searchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSearchOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, setSearchOpen]);

  const sectionMap = useMemo(
    () => new Map(sections.map((s) => [s.id, s])),
    [sections]
  );

  const matchedWorks = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return visibleWorks.slice(0, 3);
    return visibleWorks.filter(
      (w) =>
        w.title.toLowerCase().includes(q) ||
        w.summary.toLowerCase().includes(q) ||
        w.content.toLowerCase().includes(q) ||
        w.techStack.some((t) => t.toLowerCase().includes(q))
    );
  }, [query, visibleWorks]);

  const matchedPosts = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return visiblePosts.slice(0, 8);
    return visiblePosts.filter((p) => {
      const secName = sectionMap.get(p.sectionId)?.name.toLowerCase() || "";
      return (
        p.title.toLowerCase().includes(q) ||
        p.excerpt.toLowerCase().includes(q) ||
        p.content.toLowerCase().includes(q) ||
        secName.includes(q) ||
        p.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [query, visiblePosts, sectionMap]);

  if (!searchOpen) return null;

  const hasAny = matchedWorks.length > 0 || matchedPosts.length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="站内搜索"
      className="zato-backdrop-fade fixed inset-0 z-50 flex items-start justify-center px-4 pt-16 sm:pt-24"
      style={{ backgroundColor: "var(--z-scrim)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setSearchOpen(false);
      }}
    >
      <div className="zato-frame zato-modal-snap flex max-h-[75vh] w-full max-w-2xl flex-col bg-[var(--z-bg)]">
        <div className="font-zato-mono flex items-center justify-between border-b border-[var(--z-border-dim)] bg-[var(--z-surface)] px-4 py-2 text-xs text-[var(--z-ink-dim)]">
          <span>ARCHIVE_SEARCH // 站内检索（文章 + 作品集）</span>
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="cursor-pointer border-0 bg-transparent p-0 text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
          >
            [ ESC ]
          </button>
        </div>

        <div className="border-b border-[var(--z-border-dim)] p-4">
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入文章标题、作品名、技术栈、标签或正文关键词..."
            className="zato-input"
          />
        </div>

        <div className="flex-1 overflow-y-auto">
          {!hasAny ? (
            <div className="font-zato-mono px-6 py-10 text-center text-xs text-[var(--z-ink-muted)]">
              // NO MATCHING RECORDS FOUND
            </div>
          ) : (
            <ul className="m-0 list-none divide-y divide-[var(--z-border-dim)] p-0">
              {matchedWorks.map((work) => (
                <li key={work.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/works/${encodeURIComponent(work.id)}`);
                    }}
                    className="block w-full cursor-pointer border-0 bg-[var(--z-bg)] px-5 py-3.5 text-left hover:bg-[var(--z-surface-hover)]"
                  >
                    <div className="font-zato-mono flex items-center gap-2 text-[11px] text-[var(--z-ink-dim)]">
                      <span className="text-[var(--z-gold)]">[WORKS // 作品]</span>
                      <span>{formatDateShort(work.createdAt)}</span>
                      {work.draft && (
                        <span className="text-[var(--z-red)]">[DRAFT]</span>
                      )}
                    </div>
                    <div className="font-zato-body mt-1 text-base font-bold text-[var(--z-ink-strong)]">
                      {work.title}
                    </div>
                    <div className="font-zato-body mt-1 line-clamp-2 text-xs text-[var(--z-ink-dim)]">
                      {work.summary}
                    </div>
                  </button>
                </li>
              ))}

              {matchedPosts.map((post) => {
                const sec = sectionMap.get(post.sectionId);
                return (
                  <li key={post.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/p/${encodeURIComponent(post.id)}`);
                      }}
                      className="block w-full cursor-pointer border-0 bg-[var(--z-bg)] px-5 py-3.5 text-left hover:bg-[var(--z-surface-hover)]"
                    >
                      <div className="font-zato-mono flex items-center gap-2 text-[11px] text-[var(--z-ink-dim)]">
                        <span className="text-[var(--z-gold)]">
                          {formatDateShort(post.createdAt)}
                        </span>
                        {sec && (
                          <span className="text-[var(--z-ice-bright)]">
                            [{sec.code} // {sec.name}]
                          </span>
                        )}
                        {post.draft && (
                          <span className="text-[var(--z-red)]">[DRAFT]</span>
                        )}
                      </div>
                      <div className="font-zato-body mt-1 text-base font-bold text-[var(--z-ink-strong)]">
                        {post.title}
                      </div>
                      <div className="font-zato-body mt-1 line-clamp-2 text-xs text-[var(--z-ink-dim)]">
                        {post.excerpt}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};
