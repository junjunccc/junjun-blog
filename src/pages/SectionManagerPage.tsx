import React, { useState } from "react";
import { useBlog } from "../context/BlogContext";
import type { Section } from "../types/blog";
import { generateId, slugify } from "../utils/frontmatter";
import { countPostsInSection } from "../utils/sectionGuard";
import { ConfirmDialog } from "../components/common/ConfirmDialog";

export const SectionManagerPage: React.FC = () => {
  const {
    sections,
    posts,
    canWrite,
    saveSections,
    pushToast,
    setLoginModalOpen,
  } = useBlog();

  const [newName, setNewName] = useState("");
  const [newSlug, setNewSlug] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSlug, setEditSlug] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Section | null>(null);
  const [busy, setBusy] = useState(false);

  if (!canWrite) {
    return (
      <div className="zato-frame p-8">
        <div className="font-zato-mono text-xs text-[var(--z-red)]">
          [ACCESS DENIED // 仅限站长操作]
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    if (!trimmedName) {
      pushToast("栏目名称不能为空", "error");
      return;
    }
    const finalSlug = slugify(newSlug.trim() || trimmedName);
    if (sections.some((s) => s.slug === finalSlug)) {
      pushToast(`栏目路径 Slug "${finalSlug}" 已存在，请更换。`, "error");
      return;
    }

    const nextSec: Section = {
      id: generateId("sec"),
      slug: finalSlug,
      name: trimmedName,
      code: String(sections.length + 1).padStart(2, "0"),
      description: newDesc.trim(),
      order: sections.length + 1,
    };

    setBusy(true);
    try {
      await saveSections([...sections, nextSec]);
      setNewName("");
      setNewSlug("");
      setNewDesc("");
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (sec: Section) => {
    setEditingId(sec.id);
    setEditName(sec.name);
    setEditSlug(sec.slug);
    setEditDesc(sec.description);
  };

  const handleSaveEdit = async (id: string) => {
    const trimmedName = editName.trim();
    if (!trimmedName) {
      pushToast("栏目名称不能为空", "error");
      return;
    }
    const finalSlug = slugify(editSlug.trim() || trimmedName);
    if (sections.some((s) => s.id !== id && s.slug === finalSlug)) {
      pushToast(`栏目路径 Slug "${finalSlug}" 与其他栏目冲突。`, "error");
      return;
    }

    const next = sections.map((s) =>
      s.id === id
        ? { ...s, name: trimmedName, slug: finalSlug, description: editDesc.trim() }
        : s
    );

    setBusy(true);
    try {
      await saveSections(next);
      setEditingId(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    const reordered = copy.map((s, idx) => ({
      ...s,
      order: idx + 1,
      code: String(idx + 1).padStart(2, "0"),
    }));
    setBusy(true);
    try {
      await saveSections(reordered);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const count = countPostsInSection(pendingDelete.id, posts);
    if (count > 0) {
      pushToast(
        `无法删除「${pendingDelete.name}」：该栏目下仍有 ${count} 篇文章（含草稿）。`,
        "error"
      );
      setPendingDelete(null);
      return;
    }

    const next = sections
      .filter((s) => s.id !== pendingDelete.id)
      .map((s, idx) => ({
        ...s,
        order: idx + 1,
        code: String(idx + 1).padStart(2, "0"),
      }));

    setBusy(true);
    try {
      await saveSections(next);
      setPendingDelete(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      <header className="border-y border-[var(--z-border)] py-6">
        <div className="font-zato-mono text-xs text-[var(--z-gold)]">
          OPERATOR // SECTORS CONFIGURATION
        </div>
        <h1 className="font-zato-body mt-2 mb-0 text-3xl font-bold text-[var(--z-ink-strong)]">
          栏目管理
        </h1>
        <p className="font-zato-body mt-2 mb-0 text-sm text-[var(--z-ink-dim)]">
          新建、修改、排序或删除左侧导航栏目。安全约束：
          <span className="text-[var(--z-red-text)]">
            只要某栏目下还剩任意一篇文章（含草稿），系统将禁止删除该栏目。
          </span>
        </p>
      </header>

      {/* Create New Section Form */}
      <section className="zato-panel p-6">
        <div className="font-zato-mono mb-4 text-xs tracking-[0.12em] text-[var(--z-gold)]">
          + NEW_SECTOR // 新建栏目
        </div>
        <form
          onSubmit={handleCreate}
          className="grid grid-cols-1 gap-4 md:grid-cols-12"
        >
          <div className="md:col-span-3">
            <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
              栏目名称 *
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="例如：编译原理"
              className="zato-input"
              required
            />
          </div>
          <div className="md:col-span-3">
            <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
              路径 SLUG (选填)
            </label>
            <input
              type="text"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
              placeholder={newName ? slugify(newName) : "compiler"}
              className="zato-input"
            />
          </div>
          <div className="md:col-span-4">
            <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
              简介说明
            </label>
            <input
              type="text"
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="该栏目的简短说明..."
              className="zato-input"
            />
          </div>
          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={busy}
              className="zato-btn zato-btn-gold w-full"
            >
              添加栏目
            </button>
          </div>
        </form>
      </section>

      {/* Existing Sections List */}
      <section className="space-y-3">
        <div className="font-zato-mono text-xs tracking-[0.12em] text-[var(--z-ink-dim)]">
          EXISTING_SECTORS // 当前栏目 ({sections.length})
        </div>

        {sections.map((sec, idx) => {
          const totalPosts = countPostsInSection(sec.id, posts);
          const pubPosts = posts.filter(
            (p) => p.sectionId === sec.id && !p.draft
          ).length;
          const draftPosts = totalPosts - pubPosts;
          const isEditing = editingId === sec.id;
          const canDelete = totalPosts === 0;

          return (
            <div
              key={sec.id}
              className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-4"
            >
              {isEditing ? (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                      栏目名称
                    </label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="zato-input"
                    />
                  </div>
                  <div className="md:col-span-3">
                    <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                      路径 SLUG
                    </label>
                    <input
                      type="text"
                      value={editSlug}
                      onChange={(e) => setEditSlug(e.target.value)}
                      className="zato-input"
                    />
                  </div>
                  <div className="md:col-span-4">
                    <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                      简介说明
                    </label>
                    <input
                      type="text"
                      value={editDesc}
                      onChange={(e) => setEditDesc(e.target.value)}
                      className="zato-input"
                    />
                  </div>
                  <div className="flex items-end gap-2 md:col-span-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveEdit(sec.id)}
                      className="zato-btn zato-btn-gold flex-1"
                    >
                      保存
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="zato-btn"
                    >
                      取消
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-zato-mono text-xs text-[var(--z-gold)]">
                        [{sec.code}]
                      </span>
                      <span className="font-zato-body text-lg font-bold text-[var(--z-ink-strong)]">
                        {sec.name}
                      </span>
                      <span className="font-zato-mono text-xs text-[var(--z-ink-muted)]">
                        /s/{sec.slug}
                      </span>
                      <span
                        className={`font-zato-mono border px-1.5 py-0.5 text-[11px] ${
                          totalPosts > 0
                            ? "border-[var(--z-ice)] text-[var(--z-ice-bright)]"
                            : "border-[var(--z-border-dim)] text-[var(--z-ink-muted)]"
                        }`}
                      >
                        文章: {pubPosts} 公开
                        {draftPosts > 0 ? ` + ${draftPosts} 草稿` : ""}
                      </span>
                    </div>
                    {sec.description && (
                      <div className="font-zato-body mt-1 text-xs text-[var(--z-ink-dim)]">
                        {sec.description}
                      </div>
                    )}
                    {!canDelete && (
                      <div className="font-zato-mono mt-1.5 text-[11px] text-[var(--z-red-text)]">
                        LOCKED // 该栏目下仍有 {totalPosts} 篇文章（含草稿），清空后方可删除
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      className="zato-btn px-2 py-1 text-xs"
                      title="上移"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === sections.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      className="zato-btn px-2 py-1 text-xs"
                      title="下移"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEdit(sec)}
                      className="zato-btn py-1 text-xs"
                    >
                      修改
                    </button>
                    <button
                      type="button"
                      disabled={busy || !canDelete}
                      onClick={() => setPendingDelete(sec)}
                      title={
                        canDelete
                          ? "删除空栏目"
                          : `该栏目下仍有 ${totalPosts} 篇文章，无法删除`
                      }
                      className="zato-btn zato-btn-danger py-1 text-xs"
                    >
                      {canDelete ? "删除栏目" : `不可删除 (${totalPosts})`}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="确认删除空栏目？"
        warningTag="CONFIRM // 删除栏目"
        description={
          pendingDelete && (
            <div className="space-y-1">
              <div>
                待删除栏目：
                <strong className="text-[var(--z-ink-strong)]">
                  {pendingDelete.name}
                </strong>{" "}
                <span className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
                  (/s/{pendingDelete.slug})
                </span>
              </div>
              <div className="text-xs text-[var(--z-ink)]">
                已校验该栏目当前文章数为 0，可以安全删除。
              </div>
            </div>
          )
        }
        busy={busy}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
