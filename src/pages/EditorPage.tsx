import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import type { LocalDraft, Post } from "../types/blog";
import {
  extractPlainExcerpt,
  generateId,
  slugify,
} from "../utils/frontmatter";
import { MarkdownRenderer } from "../components/markdown/MarkdownRenderer";
import { ConfirmDialog } from "../components/common/ConfirmDialog";

type ViewLayout = "split" | "edit" | "preview";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export const EditorPage: React.FC = () => {
  const { postId } = useParams<{ postId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    sections,
    posts,
    canWrite,
    savePost,
    deletePost,
    uploadAsset,
    localDrafts,
    upsertLocalDraft,
    removeLocalDraft,
    pushToast,
    setLoginModalOpen,
  } = useBlog();

  const existingPost = useMemo(
    () => (postId ? posts.find((p) => p.id === decodeURIComponent(postId)) : undefined),
    [postId, posts]
  );

  const initialSectionId =
    existingPost?.sectionId ||
    searchParams.get("section") ||
    sections[0]?.id ||
    "sec_oi";

  const [title, setTitle] = useState(existingPost?.title || "");
  const [sectionId, setSectionId] = useState(initialSectionId);
  const [slug, setSlug] = useState(existingPost?.slug || "");
  const [tagsText, setTagsText] = useState(existingPost?.tags.join(", ") || "");
  const [excerpt, setExcerpt] = useState(existingPost?.excerpt || "");
  const [draft, setDraft] = useState(existingPost?.draft ?? false);
  const [content, setContent] = useState(existingPost?.content || "");
  const [layout, setLayout] = useState<ViewLayout>("split");
  const [showLocalDrafts, setShowLocalDrafts] = useState(
    searchParams.get("localDrafts") === "1"
  );
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [pendingRestoreDraft, setPendingRestoreDraft] = useState<LocalDraft | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const loadedTargetRef = useRef<string | null>(null);
  const [activeLocalDraftKey, setActiveLocalDraftKey] = useState<string | null>(null);

  const restoreDraftKey = searchParams.get("restoreDraft");

  useEffect(() => {
    // 1. If a specific local draft restore was requested via query param, apply it ONLY
    //    when the editor's target post matches the draft's owner (prevents overwriting another post).
    if (restoreDraftKey) {
      const targetDraft = localDrafts.find((d) => d.key === restoreDraftKey);
      if (targetDraft) {
        const matchesExisting =
          Boolean(targetDraft.postId) && targetDraft.postId === existingPost?.id;
        const matchesNew = !targetDraft.postId && !postId;
        if (matchesExisting || matchesNew) {
          setTitle(targetDraft.title);
          setSectionId(targetDraft.sectionId);
          setSlug(targetDraft.slug);
          setTagsText(targetDraft.tags.join(", "));
          setExcerpt(targetDraft.excerpt);
          setDraft(targetDraft.draft);
          setContent(targetDraft.content);
          setActiveLocalDraftKey(targetDraft.key);
          setShowLocalDrafts(false);
          loadedTargetRef.current = existingPost?.id || "__new__";
          pushToast(`已载入本地暂存「${targetDraft.title}」`, "info");
          const nextParams = new URLSearchParams(searchParams);
          nextParams.delete("restoreDraft");
          setSearchParams(nextParams, { replace: true });
          return;
        }
        // Wait if postId exists in URL but posts haven't finished loading yet
        if (targetDraft.postId && postId && !existingPost) {
          return;
        }
      }
    }

    // 2. Normal target initialization when switching between posts or into new-post mode
    const targetKey = existingPost?.id || (postId ? `__loading_${postId}` : "__new__");
    if (loadedTargetRef.current === targetKey) return;

    if (existingPost) {
      loadedTargetRef.current = existingPost.id;
      setTitle(existingPost.title);
      setSectionId(existingPost.sectionId);
      setSlug(existingPost.slug);
      setTagsText(existingPost.tags.join(", "));
      setExcerpt(existingPost.excerpt);
      setDraft(existingPost.draft);
      setContent(existingPost.content);
      setActiveLocalDraftKey(null);
    } else if (!postId) {
      loadedTargetRef.current = "__new__";
      const qSec = searchParams.get("section");
      setTitle("");
      setSlug("");
      setTagsText("");
      setExcerpt("");
      setDraft(false);
      setContent("");
      setActiveLocalDraftKey(null);
      if (qSec && sections.some((s) => s.id === qSec)) {
        setSectionId(qSec);
      } else if (sections.length > 0) {
        setSectionId((prev) =>
          sections.some((s) => s.id === prev) ? prev : sections[0].id
        );
      }
    }
  }, [
    existingPost,
    postId,
    restoreDraftKey,
    localDrafts,
    searchParams,
    sections,
    setSearchParams,
    pushToast,
  ]);

  if (!canWrite) {
    return (
      <div className="zato-frame p-8">
        <div className="font-zato-mono text-xs text-[var(--z-red)]">
          [ACCESS DENIED // 仅限站长发布]
        </div>
        <h1 className="font-zato-body mt-2 text-2xl text-[var(--z-ink-strong)]">
          当前为访客只读模式，请先输入站长密码登录
        </h1>
        <button
          type="button"
          onClick={() => setLoginModalOpen(true)}
          className="zato-btn zato-btn-gold mt-4"
        >
          密码登录 / LOGIN
        </button>
      </div>
    );
  }

  const insertSnippet = (before: string, after = "", placeholder = "") => {
    const el = textareaRef.current;
    if (!el) {
      setContent((prev) => `${prev}${before}${placeholder}${after}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = content.slice(start, end) || placeholder;
    const next =
      content.slice(0, start) + before + selected + after + content.slice(end);
    setContent(next);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursorPos = start + before.length + selected.length;
      el.setSelectionRange(cursorPos, cursorPos);
    });
  };

  const handleImageFiles = async (files: FileList | File[]) => {
    const imageFile = Array.from(files).find((f) => f.type.startsWith("image/"));
    if (!imageFile) return;
    setUploading(true);
    try {
      const b64 = await fileToBase64(imageFile);
      const uploaded = await uploadAsset(imageFile.name || "pasted.png", b64);
      const alt = imageFile.name.replace(/\.[^.]+$/, "") || "image";
      insertSnippet(`\n![${alt}](${uploaded.markdownPath})\n`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (targetDraft: boolean) => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      pushToast("请填写文章标题", "error");
      return;
    }
    if (!sectionId) {
      pushToast("请选择所属栏目", "error");
      return;
    }

    const nowIso = new Date().toISOString();
    const id = existingPost?.id || generateId("post");
    const finalSlug = slugify(slug.trim() || trimmedTitle);
    const fileName = existingPost?.fileName || `${id}.md`;
    const tags = tagsText
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const postPayload: Post = {
      id,
      sectionId,
      title: trimmedTitle,
      slug: finalSlug,
      createdAt: existingPost?.createdAt || nowIso,
      updatedAt: nowIso,
      tags,
      draft: targetDraft,
      excerpt: excerpt.trim() || extractPlainExcerpt(content),
      fileName,
      content,
    };

    setSaving(true);
    try {
      const saved = await savePost(postPayload);
      if (activeLocalDraftKey) {
        removeLocalDraft(activeLocalDraftKey);
        setActiveLocalDraftKey(null);
      }
      navigate(`/p/${encodeURIComponent(saved.id)}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLocalOnly = () => {
    const key = existingPost?.id
      ? `edit_${existingPost.id}`
      : activeLocalDraftKey || `new_${Date.now()}`;
    const localItem: LocalDraft = {
      key,
      postId: existingPost?.id,
      sectionId,
      title: title.trim() || "未命名本地草稿",
      slug: slug.trim(),
      tags: tagsText
        .split(/[,，]/)
        .map((t) => t.trim())
        .filter(Boolean),
      draft,
      excerpt: excerpt.trim(),
      content,
      savedAt: new Date().toISOString(),
    };
    setActiveLocalDraftKey(key);
    upsertLocalDraft(localItem);
  };

  const isDirty = useMemo(() => {
    const baseTitle = existingPost?.title || "";
    const baseSectionId = existingPost?.sectionId || initialSectionId;
    const baseSlug = existingPost?.slug || "";
    const baseTags = existingPost?.tags.join(", ") || "";
    const baseExcerpt = existingPost?.excerpt || "";
    const baseDraft = existingPost?.draft ?? false;
    const baseContent = existingPost?.content || "";
    return (
      title !== baseTitle ||
      sectionId !== baseSectionId ||
      slug !== baseSlug ||
      tagsText !== baseTags ||
      excerpt !== baseExcerpt ||
      draft !== baseDraft ||
      content !== baseContent
    );
  }, [
    existingPost,
    initialSectionId,
    title,
    sectionId,
    slug,
    tagsText,
    excerpt,
    draft,
    content,
  ]);

  const executeRestoreLocalDraft = (d: LocalDraft) => {
    // Guard against cross-article overwrite:
    // If this local draft belongs to another post (or is a new-post draft while editing an existing post),
    // switch the editor route to the draft's actual target before loading it.
    if (d.postId && d.postId !== existingPost?.id) {
      const targetExists = posts.some((p) => p.id === d.postId);
      if (!targetExists) {
        pushToast(
          `原文章 (${d.postId}) 已不存在，将以新建文章载入该暂存`,
          "info"
        );
        const detached: LocalDraft = { ...d, postId: undefined };
        upsertLocalDraft(detached);
        setShowLocalDrafts(false);
        navigate(`/admin/editor?restoreDraft=${encodeURIComponent(d.key)}`);
        return;
      }
      setShowLocalDrafts(false);
      navigate(
        `/admin/editor/${encodeURIComponent(d.postId)}?restoreDraft=${encodeURIComponent(
          d.key
        )}`
      );
      return;
    }

    if (!d.postId && existingPost) {
      setShowLocalDrafts(false);
      navigate(`/admin/editor?restoreDraft=${encodeURIComponent(d.key)}`);
      return;
    }

    setTitle(d.title);
    setSectionId(d.sectionId);
    setSlug(d.slug);
    setTagsText(d.tags.join(", "));
    setExcerpt(d.excerpt);
    setDraft(d.draft);
    setContent(d.content);
    setActiveLocalDraftKey(d.key);
    setShowLocalDrafts(false);
    pushToast(`已载入本地暂存「${d.title}」`, "info");
  };

  const restoreLocalDraft = (d: LocalDraft) => {
    if (isDirty) {
      setPendingRestoreDraft(d);
      return;
    }
    executeRestoreLocalDraft(d);
  };

  const handleConfirmDelete = async () => {
    if (!existingPost) return;
    setSaving(true);
    try {
      const sec = sections.find((s) => s.id === existingPost.sectionId);
      await deletePost(existingPost);
      setConfirmDeleteOpen(false);
      navigate(sec ? `/s/${encodeURIComponent(sec.slug)}` : "/");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <header className="flex flex-wrap items-center justify-between gap-4 border-y border-[var(--z-border)] py-4">
        <div>
          <div className="font-zato-mono text-[11px] text-[var(--z-gold)]">
            OPERATOR // {existingPost ? `EDITING ${existingPost.id}` : "NEW MARKDOWN ENTRY"}
          </div>
          <h1 className="font-zato-body m-0 mt-1 text-2xl font-bold text-[var(--z-ink-strong)]">
            {existingPost ? "编辑文章" : "新建文章"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowLocalDrafts(!showLocalDrafts)}
            className="zato-btn text-xs"
          >
            本地暂存 ({localDrafts.length})
          </button>
          <button
            type="button"
            onClick={handleSaveLocalOnly}
            className="zato-btn text-xs"
            title="仅保存到当前浏览器 localStorage，不提交仓库"
          >
            暂存到本地
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="zato-btn text-xs"
          >
            存为云端草稿
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="zato-btn zato-btn-gold text-xs"
          >
            {saving ? "提交中..." : existingPost && !draft ? "保存更新" : "公开发布"}
          </button>
          {existingPost && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmDeleteOpen(true)}
              className="zato-btn zato-btn-danger text-xs"
            >
              删除文章
            </button>
          )}
        </div>
      </header>

      {/* Local-Only Drafts Drawer */}
      {showLocalDrafts && (
        <section className="border border-[var(--z-ice)] bg-[var(--z-quote-bg)] p-4">
          <div className="font-zato-mono mb-3 flex items-center justify-between text-xs text-[var(--z-ice-bright)]">
            <span>LOCAL_BROWSER_DRAFTS // 仅存本地浏览器，绝不上传 GitHub</span>
            <button
              type="button"
              onClick={() => setShowLocalDrafts(false)}
              className="cursor-pointer border-0 bg-transparent text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
            >
              [ 关闭 ]
            </button>
          </div>
          {localDrafts.length === 0 ? (
            <div className="font-zato-mono text-xs text-[var(--z-ink-muted)]">
              // 暂无本地暂存草稿
            </div>
          ) : (
            <div className="space-y-2">
              {localDrafts.map((d) => (
                <div
                  key={d.key}
                  className="flex flex-wrap items-center justify-between gap-2 border border-[var(--z-border-dim)] bg-[var(--z-bg)] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-zato-body font-bold text-[var(--z-ink-strong)]">
                      {d.title}
                    </span>
                    <span className="font-zato-mono ml-2 border border-[var(--z-border-dim)] px-1.5 py-0.5 text-[10px] text-[var(--z-ice-bright)]">
                      {d.postId ? `归属: ${d.postId}` : "新建草稿"}
                    </span>
                    <span className="font-zato-mono ml-3 text-[11px] text-[var(--z-ink-muted)]">
                      {new Date(d.savedAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => restoreLocalDraft(d)}
                      className="zato-btn zato-btn-gold py-0.5 text-[11px]"
                    >
                      载入
                    </button>
                    <button
                      type="button"
                      onClick={() => removeLocalDraft(d.key)}
                      className="zato-btn zato-btn-danger py-0.5 text-[11px]"
                    >
                      移除
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Metadata Fields */}
      <section className="grid grid-cols-1 gap-4 border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-4 md:grid-cols-12">
        <div className="md:col-span-6">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            文章标题 / TITLE *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="输入标题..."
            className="zato-input"
          />
        </div>

        <div className="md:col-span-3">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            所属栏目 / SECTOR *
          </label>
          <select
            value={sectionId}
            onChange={(e) => setSectionId(e.target.value)}
            className="zato-input"
          >
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} // {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            当前状态 / STATUS
          </label>
          <div className="font-zato-mono grid grid-cols-2 border border-[var(--z-border-mid)] text-xs">
            <button
              type="button"
              onClick={() => setDraft(false)}
              className={`cursor-pointer py-2 ${
                !draft
                  ? "bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                  : "bg-[var(--z-bg)] text-[var(--z-ink-dim)]"
              }`}
            >
              公开
            </button>
            <button
              type="button"
              onClick={() => setDraft(true)}
              className={`cursor-pointer border-l border-[var(--z-border-mid)] py-2 ${
                draft
                  ? "bg-[var(--z-red)] font-bold text-[var(--z-red-ink)]"
                  : "bg-[var(--z-bg)] text-[var(--z-ink-dim)]"
              }`}
            >
              草稿
            </button>
          </div>
        </div>

        <div className="md:col-span-4">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            路径 SLUG (选填)
          </label>
          <input
            type="text"
            value={slug}
            onChange={(e) => setSlug(e.target.value)}
            placeholder={title ? slugify(title) : "auto-generated"}
            className="zato-input"
          />
        </div>

        <div className="md:col-span-4">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            标签 / TAGS (逗号分隔)
          </label>
          <input
            type="text"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
            placeholder="例如：数据结构, 动态规划, C++"
            className="zato-input"
          />
        </div>

        <div className="md:col-span-4">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            摘要 / EXCERPT (留空自动生成)
          </label>
          <input
            type="text"
            value={excerpt}
            onChange={(e) => setExcerpt(e.target.value)}
            placeholder="一句话概述文章内容..."
            className="zato-input"
          />
        </div>
      </section>

      {/* Markdown Toolbar + Layout Mode Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-3 py-2">
        <div className="font-zato-mono flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => insertSnippet("\n## ", "\n", "二级标题")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            H2
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("\n### ", "\n", "三级标题")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            H3
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("**", "**", "强调文本")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            粗体
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("`", "`", "code")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            行内代码
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("\n```cpp\n", "\n```\n", "// code")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            代码块
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("$", "$", "E = mc^2")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            $行内公式$
          </button>
          <button
            type="button"
            onClick={() =>
              insertSnippet("\n$$\n", "\n$$\n", "\\sum_{i=1}^{n} a_i")
            }
            className="zato-btn px-2 py-1 text-[11px]"
          >
            $$块级公式$$
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
            className="zato-btn zato-btn-gold px-2 py-1 text-[11px]"
          >
            {uploading ? "上传中..." : "上传图片"}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleImageFiles(e.target.files);
              e.target.value = "";
            }}
          />
        </div>

        <div className="font-zato-mono flex border border-[var(--z-border-mid)] text-[11px]">
          {(
            [
              ["split", "左右分栏"],
              ["edit", "仅编辑"],
              ["preview", "仅预览"],
            ] as const
          ).map(([id, label], idx) => (
            <button
              key={id}
              type="button"
              onClick={() => setLayout(id)}
              className={`cursor-pointer px-2.5 py-1 ${
                idx > 0 ? "border-l border-[var(--z-border-mid)]" : ""
              } ${
                layout === id
                  ? "bg-[var(--z-ink-strong)] font-bold text-[var(--z-ink-on-strong)]"
                  : "bg-[var(--z-bg)] text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Split Pane Editor + Live Preview */}
      <div
        className={`grid min-h-[560px] border border-[var(--z-border-mid)] ${
          layout === "split" ? "grid-cols-1 lg:grid-cols-2" : "grid-cols-1"
        }`}
      >
        {layout !== "preview" && (
          <div
            className={`flex flex-col bg-[var(--z-input-bg)] ${
              layout === "split"
                ? "border-b border-[var(--z-border-mid)] lg:border-r lg:border-b-0"
                : ""
            }`}
          >
            <div className="font-zato-mono flex items-center justify-between border-b border-[var(--z-border-dim)] bg-[var(--z-surface)] px-3 py-1.5 text-[10px] text-[var(--z-ink-dim)]">
              <span>RAW_MARKDOWN // 支持粘贴或拖拽图片上传</span>
              <span>{content.length} CHARS</span>
            </div>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Tab") {
                  e.preventDefault();
                  insertSnippet("  ");
                }
              }}
              onPaste={(e) => {
                const files = e.clipboardData?.files;
                if (files && files.length > 0) {
                  const hasImg = Array.from(files).some((f) =>
                    f.type.startsWith("image/")
                  );
                  if (hasImg) {
                    e.preventDefault();
                    void handleImageFiles(files);
                  }
                }
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                const files = e.dataTransfer?.files;
                if (files && files.length > 0) {
                  e.preventDefault();
                  void handleImageFiles(files);
                }
              }}
              placeholder="在此编写 Markdown 正文，支持 $行内公式$、$$块级公式$$ 以及多语言代码块..."
              className="font-zato-mono min-h-[520px] w-full flex-1 resize-y border-0 bg-[var(--z-input-bg)] p-4 text-sm leading-relaxed text-[var(--z-ink)] outline-none"
            />
          </div>
        )}

        {layout !== "edit" && (
          <div className="flex flex-col bg-[var(--z-bg)]">
            <div className="font-zato-mono border-b border-[var(--z-border-dim)] bg-[var(--z-surface)] px-3 py-1.5 text-[10px] text-[var(--z-gold)]">
              LIVE_PREVIEW // 实时渲染（含 KaTeX 公式与代码高亮）
            </div>
            <div className="max-h-[680px] flex-1 overflow-y-auto p-6">
              {content.trim() ? (
                <MarkdownRenderer content={content} />
              ) : (
                <div className="font-zato-mono py-12 text-center text-xs text-[var(--z-ink-muted)]">
                  // PREVIEW EMPTY
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Unsaved Changes Guard before Restoring Another Local Draft */}
      <ConfirmDialog
        open={Boolean(pendingRestoreDraft)}
        title="当前编辑尚未保存，确认载入该暂存？"
        warningTag="UNSAVED // 未保存改动提醒"
        confirmLabel="放弃当前改动并载入"
        cancelLabel="返回继续编辑"
        danger={false}
        description={
          pendingRestoreDraft && (
            <div className="space-y-1.5">
              <div>
                当前页面存在未保存的修改。载入暂存「
                <strong className="text-[var(--z-ink-strong)]">
                  {pendingRestoreDraft.title}
                </strong>
                」将丢失当前未保存的内容。
              </div>
              <div className="text-xs text-[var(--z-ink-dim)]">
                如需保留当前修改，请先点击取消并点击「暂存到本地」。
              </div>
            </div>
          )
        }
        onConfirm={() => {
          const target = pendingRestoreDraft;
          setPendingRestoreDraft(null);
          if (target) executeRestoreLocalDraft(target);
        }}
        onCancel={() => setPendingRestoreDraft(null)}
      />

      {/* Mandatory Delete Confirmation Warning Modal */}
      <ConfirmDialog
        open={confirmDeleteOpen}
        title="确认删除该文章？"
        description={
          existingPost && (
            <div className="space-y-1.5">
              <div>
                待删除文章：
                <strong className="text-[var(--z-ink-strong)]">
                  {existingPost.title}
                </strong>
              </div>
              <div className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
                文件：{existingPost.fileName}
              </div>
              <div className="text-xs text-[var(--z-red-text)]">
                警告：删除后文章将从仓库/磁盘中移除，请确认后再执行。
              </div>
            </div>
          )
        }
        busy={saving}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setConfirmDeleteOpen(false)}
      />
    </div>
  );
};
