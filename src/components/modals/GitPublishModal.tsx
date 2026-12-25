import React, { useEffect, useState } from "react";
import { useBlog } from "../../context/BlogContext";

export const GitPublishModal: React.FC = () => {
  const {
    publishModalOpen,
    setPublishModalOpen,
    gitStatus,
    refreshGitStatus,
    publishToGitHub,
    isDevEnv,
  } = useBlog();

  const [commitMsg, setCommitMsg] = useState("");
  const [pushing, setPushing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!publishModalOpen) return;
    setErrorMsg(null);
    void refreshGitStatus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !pushing) setPublishModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [publishModalOpen, pushing, refreshGitStatus, setPublishModalOpen]);

  if (!isDevEnv || !publishModalOpen) return null;

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setPushing(true);
    try {
      await publishToGitHub(commitMsg);
      setCommitMsg("");
      setPublishModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setPushing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="推送更新至 GitHub Pages"
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--z-scrim)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !pushing) {
          setPublishModalOpen(false);
        }
      }}
    >
      <div className="zato-frame w-full max-w-lg bg-[var(--z-bg)]">
        <div className="font-zato-mono flex items-center justify-between border-b border-[var(--z-border)] bg-[var(--z-surface)] px-4 py-2.5 text-xs text-[var(--z-gold)]">
          <span>TRANSMIT // 推送更新至 GITHUB PAGES</span>
          <button
            type="button"
            disabled={pushing}
            onClick={() => setPublishModalOpen(false)}
            className="cursor-pointer border-0 bg-transparent p-0 text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
          >
            [ ESC ]
          </button>
        </div>

        <form onSubmit={handlePublish} className="space-y-4 p-6">
          <div className="font-zato-mono space-y-1 border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-3 text-xs text-[var(--z-ink-dim)]">
            <div>
              仓库状态：
              <span className="text-[var(--z-ink-strong)]">
                {gitStatus?.isRepo
                  ? `分支 ${gitStatus.branch}`
                  : "未初始化 Git"}
              </span>
            </div>
            <div>
              远程地址：
              <span className="break-all text-[var(--z-ice-bright)]">
                {gitStatus?.remoteUrl || "尚未关联 origin 远程仓库"}
              </span>
            </div>
            <div>
              待推送改动：
              <span className="text-[var(--z-gold)]">
                {gitStatus?.changedFiles.length ?? 0} 项
              </span>
            </div>
          </div>

          {gitStatus && gitStatus.changedFiles.length > 0 && (
            <div className="font-zato-mono max-h-36 overflow-y-auto border border-[var(--z-border-dim)] bg-[var(--z-input-bg)] p-2.5 text-[11px] text-[var(--z-ink-dim)]">
              {gitStatus.changedFiles.map((line, i) => (
                <div key={i} className="truncate">
                  {line}
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
              提交说明 / COMMIT MESSAGE (留空自动生成时间戳)
            </label>
            <input
              type="text"
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="例如：新增 OI 题解文章"
              className="zato-input"
            />
          </div>

          {errorMsg && (
            <div className="font-zato-mono border border-[var(--z-red)] bg-[var(--z-red-dark)] px-3 py-2 text-xs text-[var(--z-red-text)]">
              [ERR] {errorMsg}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              disabled={pushing}
              onClick={() => setPublishModalOpen(false)}
              className="zato-btn"
            >
              取消
            </button>
            <button
              type="submit"
              disabled={pushing || !gitStatus?.isRepo || !gitStatus?.remoteUrl}
              className="zato-btn zato-btn-gold"
            >
              {pushing ? "正在提交并推送..." : "↑ 立即提交并推送上线"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
