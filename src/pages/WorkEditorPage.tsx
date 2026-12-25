import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useBlog } from "../context/BlogContext";
import type { Work, WorkStatus } from "../types/blog";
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

export const WorkEditorPage: React.FC = () => {
  const { workId } = useParams<{ workId?: string }>();
  const navigate = useNavigate();
  const { works, canWrite, saveWork, deleteWork, uploadAsset, pushToast, setLoginModalOpen } =
    useBlog();

  const existingWork = useMemo(
    () => (workId ? works.find((w) => w.id === decodeURIComponent(workId)) : undefined),
    [workId, works]
  );

  const [title, setTitle] = useState(existingWork?.title || "");
  const [summary, setSummary] = useState(existingWork?.summary || "");
  const [githubUrl, setGithubUrl] = useState(existingWork?.githubUrl || "");
  const [demoUrl, setDemoUrl] = useState(existingWork?.demoUrl || "");
  const [coverImage, setCoverImage] = useState(existingWork?.coverImage || "");
  const [techText, setTechText] = useState(existingWork?.techStack.join(", ") || "");
  const [status, setStatus] = useState<WorkStatus>(existingWork?.status || "shipped");
  const [featured, setFeatured] = useState(existingWork?.featured ?? false);
  const [draft, setDraft] = useState(existingWork?.draft ?? false);
  const [content, setContent] = useState(existingWork?.content || "");
  const [layout, setLayout] = useState<ViewLayout>("split");
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bodyImgRef = useRef<HTMLInputElement | null>(null);
  const coverImgRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (existingWork) {
      setTitle(existingWork.title);
      setSummary(existingWork.summary);
      setGithubUrl(existingWork.githubUrl);
      setDemoUrl(existingWork.demoUrl);
      setCoverImage(existingWork.coverImage);
      setTechText(existingWork.techStack.join(", "));
      setStatus(existingWork.status);
      setFeatured(existingWork.featured);
      setDraft(existingWork.draft);
      setContent(existingWork.content);
    }
  }, [existingWork]);

  if (!canWrite) {
    return (
      <div className="zato-frame p-8">
        <div className="font-zato-mono text-xs text-[var(--z-red)]">
          [ACCESS DENIED // 仅限站长编辑]
        </div>
        <h1 className="font-zato-body mt-2 text-2xl text-[var(--z-ink-strong)]">
          当前为访客只读模式，无法新建或编辑作品集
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

  const handleBodyImages = async (files: FileList | File[]) => {
    const imageFile = Array.from(files).find((f) => f.type.startsWith("image/"));
    if (!imageFile) return;
    setUploading(true);
    try {
      const b64 = await fileToBase64(imageFile);
      const uploaded = await uploadAsset(imageFile.name || "work.png", b64);
      const alt = imageFile.name.replace(/\.[^.]+$/, "") || "screenshot";
      insertSnippet(`\n![${alt}](${uploaded.markdownPath})\n`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setUploading(false);
    }
  };

  const handleCoverUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const imageFile = files[0];
    setUploading(true);
    try {
      const b64 = await fileToBase64(imageFile);
      const uploaded = await uploadAsset(`cover-${imageFile.name}`, b64);
      setCoverImage(uploaded.markdownPath);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setUploading(false);
    }
  };

  const handleSave = async (targetDraft: boolean) => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      pushToast("请填写作品名称", "error");
      return;
    }

    const nowIso = new Date().toISOString();
    const id = existingWork?.id || generateId("work");
    const fileName = existingWork?.fileName || `${id}.md`;
    const techStack = techText
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const payload: Work = {
      id,
      title: trimmedTitle,
      slug: existingWork?.slug || slugify(trimmedTitle),
      summary: summary.trim() || extractPlainExcerpt(content, 140),
      githubUrl: githubUrl.trim(),
      demoUrl: demoUrl.trim(),
      coverImage: coverImage.trim(),
      techStack,
      status,
      featured,
      draft: targetDraft,
      createdAt: existingWork?.createdAt || nowIso,
      updatedAt: nowIso,
      fileName,
      content,
    };

    setSaving(true);
    try {
      const saved = await saveWork(payload);
      navigate(`/works/${encodeURIComponent(saved.id)}`);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!existingWork) return;
    setSaving(true);
    try {
      await deleteWork(existingWork);
      setConfirmDeleteOpen(false);
      navigate("/works");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 border-y border-[var(--z-border)] py-4">
        <div>
          <div className="font-zato-mono text-[11px] text-[var(--z-gold)]">
            PORTFOLIO // {existingWork ? `EDITING ${existingWork.id}` : "NEW WORK SHOWCASE"}
          </div>
          <h1 className="font-zato-body m-0 mt-1 text-2xl font-bold text-[var(--z-ink-strong)]">
            {existingWork ? "编辑作品" : "新建作品"}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(true)}
            className="zato-btn text-xs"
          >
            存为草稿
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave(false)}
            className="zato-btn zato-btn-gold text-xs"
          >
            {saving ? "保存中..." : existingWork && !draft ? "保存更新" : "发布作品"}
          </button>
          {existingWork && (
            <button
              type="button"
              disabled={saving}
              onClick={() => setConfirmDeleteOpen(true)}
              className="zato-btn zato-btn-danger text-xs"
            >
              删除作品
            </button>
          )}
        </div>
      </header>

      {/* Work Metadata */}
      <section className="grid grid-cols-1 gap-4 border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-4 md:grid-cols-12">
        <div className="md:col-span-6">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            作品名称 / PROJECT TITLE *
          </label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="例如：TinyOS Kernel / UE5 水体渲染管线..."
            className="zato-input"
          />
        </div>

        <div className="md:col-span-3">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            项目状态 / STATUS
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as WorkStatus)}
            className="zato-input"
          >
            <option value="active">ACTIVE // 进行中</option>
            <option value="shipped">SHIPPED // 已发布</option>
            <option value="archived">ARCHIVED // 已归档</option>
          </select>
        </div>

        <div className="md:col-span-3">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            置顶与可见性
          </label>
          <div className="font-zato-mono grid grid-cols-2 border border-[var(--z-border-mid)] text-xs">
            <button
              type="button"
              onClick={() => setFeatured(!featured)}
              className={`cursor-pointer py-2 ${
                featured
                  ? "bg-[var(--z-gold)] font-bold text-[var(--z-gold-ink)]"
                  : "bg-[var(--z-bg)] text-[var(--z-ink-dim)]"
              }`}
            >
              {featured ? "★ 已置顶" : "置顶"}
            </button>
            <button
              type="button"
              onClick={() => setDraft(!draft)}
              className={`cursor-pointer border-l border-[var(--z-border-mid)] py-2 ${
                draft
                  ? "bg-[var(--z-red)] font-bold text-[var(--z-red-ink)]"
                  : "bg-[var(--z-bg)] text-[var(--z-ink-dim)]"
              }`}
            >
              {draft ? "草稿" : "公开"}
            </button>
          </div>
        </div>

        <div className="md:col-span-6">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            GITHUB 仓库链接 / REPOSITORY URL
          </label>
          <input
            type="url"
            value={githubUrl}
            onChange={(e) => setGithubUrl(e.target.value)}
            placeholder="https://github.com/junjunccc/your-project"
            className="zato-input"
          />
        </div>

        <div className="md:col-span-6">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            在线演示链接 / DEMO URL (选填)
          </label>
          <input
            type="url"
            value={demoUrl}
            onChange={(e) => setDemoUrl(e.target.value)}
            placeholder="https://..."
            className="zato-input"
          />
        </div>

        <div className="md:col-span-4">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            技术栈 / TECH STACK (逗号分隔)
          </label>
          <input
            type="text"
            value={techText}
            onChange={(e) => setTechText(e.target.value)}
            placeholder="例如：C++, UE5, HLSL, Rust"
            className="zato-input"
          />
        </div>

        <div className="md:col-span-4">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            封面图 / COVER IMAGE (选填)
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              placeholder="图片路径或上传..."
              className="zato-input"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => coverImgRef.current?.click()}
              className="zato-btn shrink-0 px-2.5 text-xs"
            >
              上传
            </button>
            <input
              ref={coverImgRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                void handleCoverUpload(e.target.files);
                e.target.value = "";
              }}
            />
          </div>
        </div>

        <div className="md:col-span-4">
          <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
            一句话简介 / SUMMARY
          </label>
          <input
            type="text"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
            placeholder="简述作品核心功能与亮点..."
            className="zato-input"
          />
        </div>
      </section>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-3 py-2">
        <div className="font-zato-mono flex flex-wrap items-center gap-1.5 text-[11px]">
          <button
            type="button"
            onClick={() => insertSnippet("\n## ", "\n", "架构设计")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            H2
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
            onClick={() => insertSnippet("$", "$", "O(n \\log n)")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            $行内公式$
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("\n$$\n", "\n$$\n", "\\nabla L(\\theta)")}
            className="zato-btn px-2 py-1 text-[11px]"
          >
            $$块级公式$$
          </button>
          <button
            type="button"
            disabled={uploading}
            onClick={() => bodyImgRef.current?.click()}
            className="zato-btn zato-btn-gold px-2 py-1 text-[11px]"
          >
            {uploading ? "上传中..." : "插入截图"}
          </button>
          <input
            ref={bodyImgRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              if (e.target.files) void handleBodyImages(e.target.files);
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

      {/* Split Editor */}
      <div
        className={`grid min-h-[520px] border border-[var(--z-border-mid)] ${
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
              <span>WORK_MARKDOWN // 支持粘贴或拖拽作品截图</span>
              <span>{content.length} CHARS</span>
            </div>
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              onPaste={(e) => {
                const files = e.clipboardData?.files;
                if (files && Array.from(files).some((f) => f.type.startsWith("image/"))) {
                  e.preventDefault();
                  void handleBodyImages(files);
                }
              }}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                if (e.dataTransfer?.files?.length) {
                  e.preventDefault();
                  void handleBodyImages(e.dataTransfer.files);
                }
              }}
              placeholder="编写作品详细介绍、架构思路、实现亮点、效果截图、公式或代码示例..."
              className="font-zato-mono min-h-[480px] w-full flex-1 resize-y border-0 bg-[var(--z-input-bg)] p-4 text-sm leading-relaxed text-[var(--z-ink)] outline-none"
            />
          </div>
        )}

        {layout !== "edit" && (
          <div className="flex flex-col bg-[var(--z-bg)]">
            <div className="font-zato-mono border-b border-[var(--z-border-dim)] bg-[var(--z-surface)] px-3 py-1.5 text-[10px] text-[var(--z-gold)]">
              LIVE_PREVIEW // 实时渲染
            </div>
            <div className="max-h-[640px] flex-1 overflow-y-auto p-6">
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

      <ConfirmDialog
        open={confirmDeleteOpen}
        title="确认删除该作品？"
        description={
          existingWork && (
            <div className="space-y-1.5">
              <div>
                待删除作品：
                <strong className="text-[var(--z-ink-strong)]">
                  {existingWork.title}
                </strong>
              </div>
              <div className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
                文件：{existingWork.fileName}
              </div>
              <div className="text-xs text-[var(--z-red-text)]">
                警告：删除后作品文件将从仓库/磁盘中移除，请确认后再执行。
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
