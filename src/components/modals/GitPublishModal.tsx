import React, { useEffect, useState } from "react";
import { useBlog } from "../../context/BlogContext";

export const GitPublishModal: React.FC = () => {
  const {
    publishModalOpen,
    setPublishModalOpen,
    gitStatus,
    refreshGitStatus,
    publishToGitHub,
    pullFromGitHub,
    isDevEnv,
  } = useBlog();

  const [commitMsg, setCommitMsg] = useState("");
  const [busyAction, setBusyAction] = useState<"pull" | "push" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!publishModalOpen) return;
    setErrorMsg(null);
    void refreshGitStatus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busyAction) setPublishModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [publishModalOpen, busyAction, refreshGitStatus, setPublishModalOpen]);

  if (!isDevEnv || !publishModalOpen) return null;

  const handlePull = async () => {
    setErrorMsg(null);
    setBusyAction("pull");
    try {
      await pullFromGitHub();
      setPublishModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handlePush = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusyAction("push");
    try {
      await publishToGitHub(commitMsg);
      setCommitMsg("");
      setPublishModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setBusyAction(null);
    }
  };

  const canSync = Boolean(gitStatus?.isRepo && gitStatus?.remoteUrl);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="GitHub 双向同步"
      className="zato-backdrop-fade fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--z-scrim)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busyAction) {
          setPublishModalOpen(false);
        }
      }}
    >
      <div className="zato-frame zato-modal-snap w-full max-w-lg bg-[var(--z-bg)]">
        <div className="font-zato-mono flex items-center justify-between border-b border-[var(--z-border)] bg-[var(--z-surface)] px-4 py-2.5 text-xs text-[var(--z-gold)]">
          <span>SYNC // 本地与 GITHUB 双向同步</span>
          <button
            type="button"
            disabled={Boolean(busyAction)}
            onClick={() => setPublishModalOpen(false)}
            className="cursor-pointer border-0 bg-transparent p-0 text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
          >
            [ ESC ]
          </button>
        </div>

        <form onSubmit={handlePush} className="space-y-4 p-6">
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
              待同步内容改动（仅限 content/ 与密码金库）：
              <span className="text-[var(--z-gold)]">
                {gitStatus?.changedFiles.length ?? 0} 项
              </span>
            </div>
          </div>

          {gitStatus && gitStatus.changedFiles.length > 0 && (
            <div className="font-zato-mono max-h-32 overflow-y-auto border border-[var(--z-border-dim)] bg-[var(--z-input-bg)] p-2.5 text-[11px] text-[var(--z-ink-dim)]">
              {gitStatus.changedFiles.map((line, i) => (
                <div key={i} className="truncate">
                  {line}
                </div>
              ))}
            </div>
          )}

          <div>
            <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
              推送说明 / COMMIT MESSAGE (留空自动生成时间戳)
            </label>
            <input
              type="text"
              value={commitMsg}
              onChange={(e) => setCommitMsg(e.target.value)}
              placeholder="例如：更新文章与作品集"
              className="zato-input"
            />
          </div>

          {errorMsg && (
            <div className="font-zato-mono border border-[var(--z-red)] bg-[var(--z-red-dark)] px-3 py-2 text-xs text-[var(--z-red-text)]">
              [ERR] {errorMsg}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={Boolean(busyAction) || !canSync}
              onClick={() => void handlePull()}
              className="zato-btn text-xs"
              title="将线上密码登录后所做的修改拉取到本地目录"
            >
              {busyAction === "pull" ? "正在拉取..." : "↓ 拉取线上改动 (PULL)"}
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={Boolean(busyAction)}
                onClick={() => setPublishModalOpen(false)}
                className="zato-btn text-xs"
              >
                取消
              </button>
              <button
                type="submit"
                disabled={Boolean(busyAction) || !canSync}
                className="zato-btn zato-btn-gold text-xs"
              >
                {busyAction === "push" ? "正在推送..." : "↑ 推送上线 (PUSH)"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
