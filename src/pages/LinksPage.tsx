import React, { useRef, useState } from "react";
import { SITE_CONFIG } from "../config/site.config";
import { useBlog } from "../context/BlogContext";
import type { FriendLink } from "../types/blog";
import { generateId } from "../utils/frontmatter";
import { ConfirmDialog } from "../components/common/ConfirmDialog";

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

function formatHostname(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export const LinksPage: React.FC = () => {
  const {
    links,
    loading,
    canWrite,
    saveLinks,
    uploadAsset,
    resolveAssetUrl,
    pushToast,
  } = useBlog();

  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [avatar, setAvatar] = useState("");
  const [tag, setTag] = useState("");
  const [description, setDescription] = useState("");

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editUrl, setEditUrl] = useState("");
  const [editAvatar, setEditAvatar] = useState("");
  const [editTag, setEditTag] = useState("");
  const [editDesc, setEditDesc] = useState("");

  const [pendingDelete, setPendingDelete] = useState<FriendLink | null>(null);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [copiedSelf, setCopiedSelf] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  const handleUploadAvatar = async (
    files: FileList | null,
    target: "new" | "edit"
  ) => {
    if (!files || files.length === 0) return;
    setUploading(true);
    try {
      const f = files[0];
      const b64 = await fileToBase64(f);
      const uploaded = await uploadAsset(`friend-${f.name}`, b64);
      if (target === "new") setAvatar(uploaded.markdownPath);
      else setEditAvatar(uploaded.markdownPath);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setUploading(false);
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedUrl = url.trim();
    if (!trimmedName || !trimmedUrl) {
      pushToast("请填写友链名称和网址", "error");
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;

    const item: FriendLink = {
      id: generateId("link"),
      name: trimmedName,
      url: normalizedUrl,
      avatar: avatar.trim(),
      description: description.trim(),
      tag: tag.trim(),
      order: links.length + 1,
    };

    setBusy(true);
    try {
      await saveLinks([...links, item]);
      setName("");
      setUrl("");
      setAvatar("");
      setTag("");
      setDescription("");
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const startEdit = (item: FriendLink) => {
    setEditingId(item.id);
    setEditName(item.name);
    setEditUrl(item.url);
    setEditAvatar(item.avatar);
    setEditTag(item.tag);
    setEditDesc(item.description);
  };

  const handleSaveEdit = async (id: string) => {
    if (!editName.trim() || !editUrl.trim()) {
      pushToast("友链名称和网址不能为空", "error");
      return;
    }
    const normalizedUrl = /^https?:\/\//i.test(editUrl.trim())
      ? editUrl.trim()
      : `https://${editUrl.trim()}`;

    const next = links.map((l) =>
      l.id === id
        ? {
            ...l,
            name: editName.trim(),
            url: normalizedUrl,
            avatar: editAvatar.trim(),
            tag: editTag.trim(),
            description: editDesc.trim(),
          }
        : l
    );

    setBusy(true);
    try {
      await saveLinks(next);
      setEditingId(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= links.length) return;
    const copy = [...links];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    setBusy(true);
    try {
      await saveLinks(copy);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setBusy(true);
    try {
      await saveLinks(links.filter((l) => l.id !== pendingDelete.id));
      setPendingDelete(null);
    } catch (err) {
      pushToast(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setBusy(false);
    }
  };

  const copyMyInfo = async () => {
    const text = [
      `名称：${SITE_CONFIG.homeTitle}`,
      `网址：${SITE_CONFIG.siteUrl}`,
      `头像：${SITE_CONFIG.siteUrl}favicon.jpg`,
      `简介：${SITE_CONFIG.homeDescription}`,
    ].join("\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSelf(true);
      window.setTimeout(() => setCopiedSelf(false), 1800);
    } catch {
      pushToast("复制失败，请手动复制", "error");
    }
  };

  if (loading) {
    return (
      <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-8 text-xs text-[var(--z-ink-dim)]">
        LOADING DIRECTORY...
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="border-y border-[var(--z-border)] bg-[var(--z-bg)] py-6">
        <div className="font-zato-mono mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--z-ink-dim)]">
          <span className="text-[var(--z-gold)]">
            DIRECTORY // 邻站与友情链接
          </span>
          <span>NODES: {String(links.length).padStart(2, "0")}</span>
        </div>
        <h1 className="zato-wordmark zato-chroma m-0 text-3xl text-[var(--z-ink-strong)]">
          LINKS // 友链
        </h1>
        <p className="font-zato-body mt-2 mb-0 text-sm text-[var(--z-ink-dim)]">
          茫茫互联网里的同路人、同学与常逛的站点。
        </p>
      </header>

      {/* Owner Add Friend Link Form */}
      {canWrite && (
        <section className="zato-panel p-5">
          <div className="font-zato-mono mb-4 text-xs tracking-[0.12em] text-[var(--z-gold)]">
            + ADD_LINK // 添加友链
          </div>
          <form
            onSubmit={handleAdd}
            className="grid grid-cols-1 gap-3.5 md:grid-cols-12"
          >
            <div className="md:col-span-3">
              <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
                站点名称 / 昵称 *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="例如：Alice's Blog"
                className="zato-input"
                required
              />
            </div>

            <div className="md:col-span-4">
              <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
                网站链接 URL *
              </label>
              <input
                type="text"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="zato-input"
                required
              />
            </div>

            <div className="md:col-span-3">
              <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
                头像链接 (选填 / 可上传)
              </label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={avatar}
                  onChange={(e) => setAvatar(e.target.value)}
                  placeholder="https://... 或上传"
                  className="zato-input"
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => avatarInputRef.current?.click()}
                  className="zato-btn shrink-0 px-2.5 text-xs"
                >
                  上传
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    void handleUploadAvatar(e.target.files, "new");
                    e.target.value = "";
                  }}
                />
              </div>
            </div>

            <div className="md:col-span-2">
              <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
                分类标签
              </label>
              <input
                type="text"
                value={tag}
                onChange={(e) => setTag(e.target.value)}
                placeholder="OI / 同学"
                className="zato-input"
              />
            </div>

            <div className="md:col-span-10">
              <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
                站点简介
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="一句话介绍这位朋友的博客..."
                className="zato-input"
              />
            </div>

            <div className="flex items-end md:col-span-2">
              <button
                type="submit"
                disabled={busy}
                className="zato-btn zato-btn-gold w-full"
              >
                添加友链
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Friend Links Grid */}
      {links.length === 0 ? (
        <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-6 py-14 text-center text-xs text-[var(--z-ink-muted)]">
          // NO NEIGHBOR NODES LISTED YET
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {links.map((item, idx) => {
            const isEditing = editingId === item.id;
            const resolvedAvatar = item.avatar
              ? resolveAssetUrl(item.avatar)
              : "";

            if (isEditing) {
              return (
                <div
                  key={item.id}
                  className="space-y-3 border border-[var(--z-gold)] bg-[var(--z-surface)] p-4"
                >
                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="名称"
                      className="zato-input"
                    />
                    <input
                      type="text"
                      value={editTag}
                      onChange={(e) => setEditTag(e.target.value)}
                      placeholder="标签"
                      className="zato-input"
                    />
                  </div>
                  <input
                    type="text"
                    value={editUrl}
                    onChange={(e) => setEditUrl(e.target.value)}
                    placeholder="网址"
                    className="zato-input"
                  />
                  <input
                    type="text"
                    value={editAvatar}
                    onChange={(e) => setEditAvatar(e.target.value)}
                    placeholder="头像 URL"
                    className="zato-input"
                  />
                  <input
                    type="text"
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    placeholder="简介"
                    className="zato-input"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="zato-btn py-1 text-xs"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleSaveEdit(item.id)}
                      className="zato-btn zato-btn-gold py-1 text-xs"
                    >
                      保存
                    </button>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={item.id}
                className="doomer-corner-box zato-card-snap group flex flex-col justify-between border border-[var(--z-border-dim)] bg-[var(--z-bg)] p-4 hover:border-[var(--z-border)] hover:bg-[var(--z-surface)]"
              >
                <a
                  href={item.url}
                  target="_blank"
                  rel="noreferrer noopener"
                  className="flex items-start gap-4 no-underline"
                >
                  {resolvedAvatar ? (
                    <img
                      src={resolvedAvatar}
                      alt={item.name}
                      className="h-12 w-12 shrink-0 border border-[var(--z-border-mid)] bg-[var(--z-surface)] object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <div className="font-zato-mono flex h-12 w-12 shrink-0 items-center justify-center border border-[var(--z-border-mid)] bg-[var(--z-surface)] text-lg font-bold text-[var(--z-gold)]">
                      {item.name.slice(0, 1).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-zato-body truncate text-base font-bold text-[var(--z-ink-strong)] group-hover:text-[var(--z-gold)]">
                        {item.name}
                      </span>
                      {item.tag && (
                        <span className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] px-1.5 py-0.5 text-[10px] text-[var(--z-ice-bright)]">
                          {item.tag}
                        </span>
                      )}
                    </div>
                    <p className="font-zato-body mt-1 mb-0 line-clamp-2 text-xs leading-relaxed text-[var(--z-ink-dim)]">
                      {item.description || "暂无简介"}
                    </p>
                    <div className="font-zato-mono mt-2 text-[10px] text-[var(--z-ink-muted)] group-hover:text-[var(--z-gold)]">
                      {formatHostname(item.url)} ↗
                    </div>
                  </div>
                </a>

                {canWrite && (
                  <div className="font-zato-mono mt-3 flex items-center justify-end gap-1.5 border-t border-[var(--z-border-dim)] pt-2.5 text-[10px]">
                    <button
                      type="button"
                      disabled={busy || idx === 0}
                      onClick={() => void handleMove(idx, -1)}
                      className="zato-btn px-1.5 py-0.5 text-[10px]"
                      title="前移"
                    >
                      ↑
                    </button>
                    <button
                      type="button"
                      disabled={busy || idx === links.length - 1}
                      onClick={() => void handleMove(idx, 1)}
                      className="zato-btn px-1.5 py-0.5 text-[10px]"
                      title="后移"
                    >
                      ↓
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => startEdit(item)}
                      className="zato-btn px-2 py-0.5 text-[10px]"
                    >
                      修改
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setPendingDelete(item)}
                      className="zato-btn zato-btn-danger px-2 py-0.5 text-[10px]"
                    >
                      删除
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Self Site Exchange Slip */}
      <section className="border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--z-border-dim)] pb-2">
          <span className="font-zato-mono text-xs tracking-[0.14em] text-[var(--z-gold)]">
            STATION_CARD // 本站友链信息
          </span>
          <button
            type="button"
            onClick={() => void copyMyInfo()}
            className="zato-btn py-0.5 text-[11px]"
          >
            {copiedSelf ? "已复制 / COPIED" : "复制本站信息 / COPY"}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <img
            src="./favicon.jpg"
            alt={SITE_CONFIG.author}
            className="h-14 w-14 border border-[var(--z-border-mid)] object-cover"
          />
          <div className="font-zato-mono space-y-1 text-xs text-[var(--z-ink-dim)]">
            <div>
              名称：<span className="text-[var(--z-ink-strong)]">{SITE_CONFIG.homeTitle}</span>
            </div>
            <div>
              网址：<span className="text-[var(--z-ice-bright)]">{SITE_CONFIG.siteUrl}</span>
            </div>
            <div className="font-zato-body">
              简介：<span className="text-[var(--z-ink)]">{SITE_CONFIG.homeDescription}</span>
            </div>
          </div>
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title="确认删除该友链？"
        warningTag="CONFIRM // 删除友链"
        description={
          pendingDelete && (
            <div className="space-y-1">
              <div>
                待删除站点：
                <strong className="text-[var(--z-ink-strong)]">
                  {pendingDelete.name}
                </strong>
              </div>
              <div className="font-zato-mono text-xs text-[var(--z-ink-dim)]">
                {pendingDelete.url}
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
