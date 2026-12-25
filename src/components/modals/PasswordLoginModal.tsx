import React, { useEffect, useState } from "react";
import { useBlog } from "../../context/BlogContext";
import { encryptAuthVault } from "../../utils/cryptoVault";
import { writeLocalAuthVault } from "../../services/storage/localDevProvider";
import { fetchAuthVault } from "../../services/storage/githubProvider";

export const PasswordLoginModal: React.FC = () => {
  const {
    loginModalOpen,
    setLoginModalOpen,
    onlineSession,
    loginOnlineWithPassword,
    logoutOnline,
    isDevEnv,
    refresh,
    refreshGitStatus,
    pushToast,
  } = useBlog();

  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hasVault, setHasVault] = useState<boolean | null>(null);

  // Local-only vault setup state (for creating public/auth-vault.json without terminal)
  const [showSetup, setShowSetup] = useState(false);
  const [setupOwner, setSetupOwner] = useState("junjunccc");
  const [setupRepo, setSetupRepo] = useState("junjun-blog");
  const [setupBranch, setSetupBranch] = useState("main");
  const [setupPat, setSetupPat] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [setupPassword2, setSetupPassword2] = useState("");
  const [settingUp, setSettingUp] = useState(false);

  useEffect(() => {
    if (!loginModalOpen) return;
    setErrorMsg(null);
    setPassword("");
    void fetchAuthVault().then((v) => setHasVault(Boolean(v)));
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLoginModalOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [loginModalOpen, setLoginModalOpen]);

  if (!loginModalOpen) return null;

  const handlePasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!password) {
      setErrorMsg("请输入站长密码。");
      return;
    }
    setSubmitting(true);
    try {
      await loginOnlineWithPassword(password);
      setPassword("");
      setLoginModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveVaultLocally = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!setupOwner.trim() || !setupRepo.trim() || !setupPat.trim()) {
      setErrorMsg("请完整填写 GitHub 用户名、仓库名和 Fine-grained PAT。");
      return;
    }
    if (setupPassword.length < 6) {
      setErrorMsg("线上登录密码长度至少 6 位（建议 10 位以上混合字符）。");
      return;
    }
    if (setupPassword !== setupPassword2) {
      setErrorMsg("两次输入的密码不一致。");
      return;
    }
    setSettingUp(true);
    try {
      const vault = await encryptAuthVault({
        password: setupPassword,
        token: setupPat,
        owner: setupOwner,
        repo: setupRepo,
        branch: setupBranch,
      });
      await writeLocalAuthVault(vault);
      setHasVault(true);
      setSetupPat("");
      setSetupPassword("");
      setSetupPassword2("");
      setShowSetup(false);
      await refreshGitStatus();
      pushToast(
        "线上登录密码已加密写入 public/auth-vault.json，推送上线后即可凭密码编辑",
        "success"
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setSettingUp(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="站长密码登录"
      className="zato-backdrop-fade fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "var(--z-scrim)" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setLoginModalOpen(false);
      }}
    >
      <div className="zato-frame zato-modal-snap w-full max-w-md bg-[var(--z-bg)]">
        <div className="font-zato-mono flex items-center justify-between border-b border-[var(--z-border)] bg-[var(--z-surface)] px-4 py-2.5 text-xs text-[var(--z-gold)]">
          <span>ACCESS // 站长密码登录</span>
          <button
            type="button"
            onClick={() => setLoginModalOpen(false)}
            className="cursor-pointer border-0 bg-transparent p-0 text-[var(--z-ink-dim)] hover:text-[var(--z-ink-strong)]"
          >
            [ ESC ]
          </button>
        </div>

        <div className="p-6">
          {onlineSession ? (
            <div className="space-y-4">
              <div className="font-zato-mono border border-[var(--z-border-dim)] bg-[var(--z-surface)] p-3 text-xs text-[var(--z-ink-dim)]">
                <div className="text-[var(--z-gold)]">
                  ONLINE_EDITING // @{onlineSession.username}
                </div>
                <div className="mt-1">
                  仓库：{onlineSession.owner}/{onlineSession.repo}@{onlineSession.branch}
                </div>
              </div>
              <p className="font-zato-body m-0 text-sm text-[var(--z-ink-body)]">
                所有线上修改会直接提交到 GitHub 仓库；回到本地电脑后点击「同步 → 拉取线上改动」或运行 <code>git pull</code> 即可全部拉回本地。
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    void refresh();
                    setLoginModalOpen(false);
                  }}
                  className="zato-btn zato-btn-gold"
                >
                  刷新云端内容
                </button>
                <button
                  type="button"
                  onClick={() => {
                    logoutOnline();
                    setLoginModalOpen(false);
                  }}
                  className="zato-btn zato-btn-danger"
                >
                  退出编辑模式
                </button>
              </div>
            </div>
          ) : !showSetup ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <p className="font-zato-body m-0 text-sm leading-relaxed text-[var(--z-ink-body)]">
                输入你设置的站长密码即可在线上编辑文章、栏目与作品集（修改自动提交至 GitHub，本地随时可拉取）。
              </p>

              {hasVault === false && (
                <div className="font-zato-mono border border-[var(--z-gold)] bg-[var(--z-surface)] p-3 text-[11px] text-[var(--z-gold)]">
                  尚未配置线上密码（未检测到 public/auth-vault.json）。
                  {isDevEnv
                    ? "请点击下方按钮在本地一次性设置密码。"
                    : "请先在本地运行博客配置密码并推送到 GitHub。"}
                </div>
              )}

              <div>
                <label className="font-zato-mono mb-1 block text-[11px] text-[var(--z-ink-dim)]">
                  PASSWORD // 站长密码
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="输入密码..."
                  className="zato-input"
                  autoFocus
                />
              </div>

              {errorMsg && (
                <div className="font-zato-mono border border-[var(--z-red)] bg-[var(--z-red-dark)] px-3 py-2 text-xs text-[var(--z-red-text)]">
                  [ERR] {errorMsg}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {isDevEnv ? (
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg(null);
                      setShowSetup(true);
                    }}
                    className="zato-btn text-xs"
                  >
                    {hasVault ? "重置线上密码" : "设置线上密码"}
                  </button>
                ) : (
                  <span />
                )}

                <button
                  type="submit"
                  disabled={submitting || hasVault === false}
                  className="zato-btn zato-btn-gold"
                >
                  {submitting ? "解密验证中..." : "密码登录"}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveVaultLocally} className="space-y-3.5">
              <div className="font-zato-mono text-xs text-[var(--z-gold)]">
                VAULT_SETUP // 一次性配置线上密码（仅本地可用）
              </div>
              <p className="font-zato-body m-0 text-xs leading-relaxed text-[var(--z-ink-dim)]">
                使用 PBKDF2-SHA256 (60万次) + AES-256-GCM 用你的密码加密仓库 PAT 并写入{" "}
                <code>public/auth-vault.json</code>。以后在线上只需输密码，不再需要输 Token。
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                    GITHUB 用户名
                  </label>
                  <input
                    type="text"
                    value={setupOwner}
                    onChange={(e) => setSetupOwner(e.target.value)}
                    className="zato-input"
                  />
                </div>
                <div>
                  <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                    仓库名
                  </label>
                  <input
                    type="text"
                    value={setupRepo}
                    onChange={(e) => setSetupRepo(e.target.value)}
                    className="zato-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div>
                  <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                    分支
                  </label>
                  <input
                    type="text"
                    value={setupBranch}
                    onChange={(e) => setSetupBranch(e.target.value)}
                    className="zato-input"
                  />
                </div>
                <div className="col-span-2">
                  <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                    仓库写入 PAT (仅本仓库 Contents 读写)
                  </label>
                  <input
                    type="password"
                    value={setupPat}
                    onChange={(e) => setSetupPat(e.target.value)}
                    placeholder="github_pat_..."
                    className="zato-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                    设置线上密码
                  </label>
                  <input
                    type="password"
                    value={setupPassword}
                    onChange={(e) => setSetupPassword(e.target.value)}
                    placeholder="建议 >= 10 位"
                    className="zato-input"
                  />
                </div>
                <div>
                  <label className="font-zato-mono mb-1 block text-[10px] text-[var(--z-ink-dim)]">
                    确认密码
                  </label>
                  <input
                    type="password"
                    value={setupPassword2}
                    onChange={(e) => setSetupPassword2(e.target.value)}
                    placeholder="再次输入密码"
                    className="zato-input"
                  />
                </div>
              </div>

              {errorMsg && (
                <div className="font-zato-mono border border-[var(--z-red)] bg-[var(--z-red-dark)] px-3 py-2 text-xs text-[var(--z-red-text)]">
                  [ERR] {errorMsg}
                </div>
              )}

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setShowSetup(false)}
                  className="zato-btn text-xs"
                >
                  返回
                </button>
                <button
                  type="submit"
                  disabled={settingUp}
                  className="zato-btn zato-btn-gold text-xs"
                >
                  {settingUp ? "正在加密生成..." : "生成加密密码金库"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
