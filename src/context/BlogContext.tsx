import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { SITE_CONFIG } from "../config/site.config";
import type {
  FontMode,
  LocalDraft,
  LocalGitStatus,
  Post,
  Section,
  StorageMode,
  ThemeMode,
  UploadedAsset,
} from "../types/blog";
import { StaticReadProvider } from "../services/storage/staticProvider";
import {
  fetchLocalGitStatus,
  LocalDevProvider,
  pushLocalGitChanges,
} from "../services/storage/localDevProvider";
import type { BlogStorageProvider } from "../services/storage/types";
import {
  deleteLocalDraft,
  loadLocalDrafts,
  saveLocalDraft,
} from "../services/storage/localDrafts";
import { assertSectionUpdateSafe } from "../utils/sectionGuard";

const FONT_STORAGE_KEY = "zato_blog_font_v1";
const THEME_STORAGE_KEY = "zato_blog_theme_v1";
const FX_STORAGE_KEY = "zato_blog_fx_v1";

export interface ToastMessage {
  id: string;
  tone: "info" | "success" | "error";
  text: string;
}

interface BlogContextValue {
  sections: Section[];
  posts: Post[];
  visiblePosts: Post[];
  loading: boolean;
  error: string | null;
  storageMode: StorageMode;
  canWrite: boolean;
  isDevEnv: boolean;
  visitorPreview: boolean;
  setVisitorPreview: (val: boolean) => void;
  gitStatus: LocalGitStatus | null;
  refreshGitStatus: () => Promise<void>;
  publishToGitHub: (commitMessage?: string) => Promise<void>;
  fontMode: FontMode;
  setFontMode: (mode: FontMode) => void;
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  fxEnabled: boolean;
  setFxEnabled: (val: boolean) => void;
  introReplayNonce: number;
  replayPvIntro: () => void;
  localDrafts: LocalDraft[];
  upsertLocalDraft: (draft: LocalDraft) => void;
  removeLocalDraft: (key: string) => void;
  refresh: () => Promise<void>;
  saveSections: (nextSections: Section[]) => Promise<void>;
  savePost: (post: Post) => Promise<Post>;
  deletePost: (post: Post) => Promise<void>;
  uploadAsset: (filename: string, base64: string) => Promise<UploadedAsset>;
  resolveAssetUrl: (src: string) => string;
  toasts: ToastMessage[];
  pushToast: (text: string, tone?: ToastMessage["tone"]) => void;
  dismissToast: (id: string) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  publishModalOpen: boolean;
  setPublishModalOpen: (open: boolean) => void;
}

const BlogContext = createContext<BlogContextValue | null>(null);

function loadStoredFont(): FontMode {
  try {
    const raw = localStorage.getItem(FONT_STORAGE_KEY);
    if (raw === "kinghwa" || raw === "boya" || raw === "sans") return raw;
  } catch {
    // ignore
  }
  return SITE_CONFIG.defaultFont;
}

function loadStoredTheme(): ThemeMode {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw === "dark" || raw === "light") return raw;
  } catch {
    // ignore
  }
  return SITE_CONFIG.defaultTheme;
}

function loadStoredFx(): boolean {
  try {
    const raw = localStorage.getItem(FX_STORAGE_KEY);
    if (raw === "on") return true;
    if (raw === "off") return false;
  } catch {
    // ignore
  }
  return SITE_CONFIG.defaultFx;
}

export const BlogProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const isDevEnv = import.meta.env.DEV;
  const [visitorPreview, setVisitorPreview] = useState(false);
  const [sections, setSections] = useState<Section[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [gitStatus, setGitStatus] = useState<LocalGitStatus | null>(null);

  const [fontMode, setFontModeState] = useState<FontMode>(loadStoredFont);
  const [themeMode, setThemeModeState] = useState<ThemeMode>(loadStoredTheme);
  const [fxEnabled, setFxEnabledState] = useState<boolean>(loadStoredFx);
  const [introReplayNonce, setIntroReplayNonce] = useState(0);
  const [localDrafts, setLocalDrafts] = useState<LocalDraft[]>(loadLocalDrafts);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [publishModalOpen, setPublishModalOpen] = useState(false);

  const pushToast = useCallback(
    (text: string, tone: ToastMessage["tone"] = "info") => {
      const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, tone, text }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const setFontMode = useCallback((mode: FontMode) => {
    setFontModeState(mode);
    try {
      localStorage.setItem(FONT_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const setThemeMode = useCallback((mode: ThemeMode) => {
    setThemeModeState(mode);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const setFxEnabled = useCallback((val: boolean) => {
    setFxEnabledState(val);
    try {
      localStorage.setItem(FX_STORAGE_KEY, val ? "on" : "off");
    } catch {
      // ignore
    }
  }, []);

  const replayPvIntro = useCallback(() => {
    setIntroReplayNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.font = fontMode;
  }, [fontMode]);

  useEffect(() => {
    document.documentElement.dataset.theme = themeMode;
  }, [themeMode]);

  useEffect(() => {
    document.documentElement.dataset.fx = fxEnabled ? "on" : "off";
  }, [fxEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const provider: BlogStorageProvider = useMemo(() => {
    if (isDevEnv) {
      return new LocalDevProvider();
    }
    return new StaticReadProvider();
  }, [isDevEnv]);

  const effectiveCanWrite = provider.canWrite && !visitorPreview;

  const refreshGitStatus = useCallback(async () => {
    if (!isDevEnv) return;
    try {
      const st = await fetchLocalGitStatus();
      setGitStatus(st);
    } catch {
      setGitStatus(null);
    }
  }, [isDevEnv]);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const state = await provider.loadState();
      setSections(state.sections);
      setPosts(state.posts);
      if (isDevEnv) {
        void refreshGitStatus();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    } finally {
      setLoading(false);
    }
  }, [provider, isDevEnv, refreshGitStatus]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const publishToGitHub = useCallback(
    async (commitMessage?: string) => {
      const res = await pushLocalGitChanges(commitMessage);
      setGitStatus(res.status);
      pushToast(
        res.committed
          ? `已提交并推送到 ${res.branch}，GitHub Pages 将在 1 分钟内自动更新`
          : `已推送最新分支 ${res.branch} 到 GitHub`,
        "success"
      );
    },
    [pushToast]
  );

  const saveSections = useCallback(
    async (nextSections: Section[]) => {
      if (!effectiveCanWrite) {
        throw new Error("当前为只读模式，无法修改栏目。");
      }
      assertSectionUpdateSafe(sections, nextSections, posts);
      const saved = await provider.saveSections(sections, nextSections);
      setSections(saved);
      void refreshGitStatus();
      pushToast("栏目配置已保存到本地", "success");
    },
    [effectiveCanWrite, provider, sections, posts, pushToast, refreshGitStatus]
  );

  const savePost = useCallback(
    async (post: Post): Promise<Post> => {
      if (!effectiveCanWrite) {
        throw new Error("当前为只读模式，无法发布或编辑文章。");
      }
      const saved = await provider.savePost(post);
      setPosts((prev) => {
        const filtered = prev.filter((p) => p.id !== saved.id);
        return [saved, ...filtered].sort(
          (a, b) =>
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      });
      void refreshGitStatus();
      pushToast(
        saved.draft
          ? `草稿「${saved.title}」已保存到本地`
          : `文章「${saved.title}」已保存，推送后即上线`,
        "success"
      );
      return saved;
    },
    [effectiveCanWrite, provider, pushToast, refreshGitStatus]
  );

  const deletePost = useCallback(
    async (post: Post) => {
      if (!effectiveCanWrite) {
        throw new Error("当前为只读模式，无法删除文章。");
      }
      await provider.deletePost(post);
      setPosts((prev) => prev.filter((p) => p.id !== post.id));
      void refreshGitStatus();
      pushToast(`已从本地删除文章「${post.title}」`, "info");
    },
    [effectiveCanWrite, provider, pushToast, refreshGitStatus]
  );

  const uploadAsset = useCallback(
    async (filename: string, base64: string) => {
      if (!effectiveCanWrite) {
        throw new Error("当前为只读模式，无法上传图片。");
      }
      const res = await provider.uploadAsset(filename, base64);
      void refreshGitStatus();
      pushToast(`图片已保存到本地：${filename}`, "success");
      return res;
    },
    [effectiveCanWrite, provider, pushToast, refreshGitStatus]
  );

  const resolveAssetUrl = useCallback(
    (src: string) => provider.resolveAssetUrl(src),
    [provider]
  );

  const upsertLocalDraft = useCallback(
    (draft: LocalDraft) => {
      const next = saveLocalDraft(draft);
      setLocalDrafts(next);
      pushToast("已暂存至本地浏览器", "info");
    },
    [pushToast]
  );

  const removeLocalDraft = useCallback((key: string) => {
    const next = deleteLocalDraft(key);
    setLocalDrafts(next);
  }, []);

  const visiblePosts = useMemo(() => {
    if (effectiveCanWrite) return posts;
    return posts.filter((p) => !p.draft);
  }, [posts, effectiveCanWrite]);

  const value: BlogContextValue = {
    sections,
    posts,
    visiblePosts,
    loading,
    error,
    storageMode: provider.mode,
    canWrite: effectiveCanWrite,
    isDevEnv,
    visitorPreview,
    setVisitorPreview,
    gitStatus,
    refreshGitStatus,
    publishToGitHub,
    fontMode,
    setFontMode,
    themeMode,
    setThemeMode,
    fxEnabled,
    setFxEnabled,
    introReplayNonce,
    replayPvIntro,
    localDrafts,
    upsertLocalDraft,
    removeLocalDraft,
    refresh,
    saveSections,
    savePost,
    deletePost,
    uploadAsset,
    resolveAssetUrl,
    toasts,
    pushToast,
    dismissToast,
    searchOpen,
    setSearchOpen,
    publishModalOpen,
    setPublishModalOpen,
  };

  return <BlogContext.Provider value={value}>{children}</BlogContext.Provider>;
};

export function useBlog(): BlogContextValue {
  const ctx = useContext(BlogContext);
  if (!ctx) {
    throw new Error("useBlog must be used within BlogProvider");
  }
  return ctx;
}
