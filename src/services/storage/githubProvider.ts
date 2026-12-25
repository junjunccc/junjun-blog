import type {
  AuthVaultFile,
  BlogState,
  FriendLink,
  GitHubSession,
  LinksFile,
  Post,
  Section,
  SectionsFile,
  UploadedAsset,
  Work,
} from "../../types/blog";
import { parseMarkdownPost, serializeMarkdownPost } from "../../utils/frontmatter";
import { parseMarkdownWork, serializeMarkdownWork } from "../../utils/workFrontmatter";
import { assertSectionUpdateSafe } from "../../utils/sectionGuard";
import { decryptAuthVault } from "../../utils/cryptoVault";
import type { BlogStorageProvider } from "./types";

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToUtf8(b64: string): string {
  const clean = b64.replace(/\s+/g, "");
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function sanitizeFileSegment(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
}

interface GitHubContentItem {
  name: string;
  path: string;
  sha: string;
  type: string;
  content?: string;
}

export async function fetchAuthVault(): Promise<AuthVaultFile | null> {
  try {
    const res = await fetch(`./auth-vault.json?t=${Date.now()}`, {
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as AuthVaultFile;
    if (data && data.version === 1 && data.ciphertext && data.salt && data.iv) {
      return data;
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyGitHubSession(
  owner: string,
  repo: string,
  branch: string,
  token: string
): Promise<GitHubSession> {
  const headers = {
    Authorization: `Bearer ${token.trim()}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  const repoRes = await fetch(
    `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
    { headers, cache: "no-store" }
  );

  if (!repoRes.ok) {
    if (repoRes.status === 401) {
      throw new Error("仓库写入凭证已失效，请在本地重新配置密码。");
    }
    if (repoRes.status === 404) {
      throw new Error(`未找到仓库 ${owner}/${repo}，或凭证缺少访问权限。`);
    }
    throw new Error(`GitHub 仓库校验失败 (${repoRes.status})`);
  }

  const repoData = (await repoRes.json()) as {
    permissions?: { push?: boolean; admin?: boolean };
  };
  if (
    repoData.permissions &&
    repoData.permissions.push === false &&
    repoData.permissions.admin === false
  ) {
    throw new Error("凭证缺少 Contents Write 写入权限，请检查 Fine-grained PAT 权限。");
  }

  let username = owner;
  const userRes = await fetch("https://api.github.com/user", {
    headers,
    cache: "no-store",
  });
  if (userRes.ok) {
    const user = (await userRes.json()) as { login?: string };
    if (user.login) username = user.login;
  }

  return {
    owner: owner.trim(),
    repo: repo.trim(),
    branch: branch.trim() || "main",
    token: token.trim(),
    username,
  };
}

export async function loginWithVaultPassword(
  password: string
): Promise<GitHubSession> {
  const vault = await fetchAuthVault();
  if (!vault) {
    throw new Error(
      "尚未配置线上密码金库（public/auth-vault.json）。请先在本地运行设置密码并推送到 GitHub。"
    );
  }
  const unlocked = await decryptAuthVault(vault, password);
  return verifyGitHubSession(
    unlocked.owner,
    unlocked.repo,
    unlocked.branch,
    unlocked.token
  );
}

export class GitHubApiProvider implements BlogStorageProvider {
  readonly mode = "github" as const;
  readonly canWrite = true;
  private readonly session: GitHubSession;
  private readonly contentDir: string;
  /** Optimistic concurrency map: tracks the last loaded/written blob SHA per repo file path */
  private readonly loadedShas = new Map<string, string>();

  constructor(session: GitHubSession, contentDir = "content") {
    this.session = session;
    this.contentDir = contentDir;
  }

  private async handleWriteResponse(
    res: Response,
    filePath: string,
    actionLabel: string
  ): Promise<void> {
    if (res.status === 409 || res.status === 422) {
      throw new Error(
        `版本冲突：${actionLabel}已在其他设备被修改或创建，请先刷新页面获取最新版本后再保存，避免覆盖他人改动。`
      );
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`${actionLabel}失败 (${res.status}): ${errText}`);
    }
    try {
      const data = (await res.json()) as { content?: { sha?: string } };
      if (data?.content?.sha) {
        this.loadedShas.set(filePath, data.content.sha);
      }
    } catch {
      // ignore non-JSON body
    }
  }

  private get headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.session.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "Content-Type": "application/json",
    };
  }

  private contentUrl(filePath: string, withRef = true): string {
    const encodedPath = filePath
      .split("/")
      .map((seg) => encodeURIComponent(seg))
      .join("/");
    const base = `https://api.github.com/repos/${encodeURIComponent(
      this.session.owner
    )}/${encodeURIComponent(this.session.repo)}/contents/${encodedPath}`;
    return withRef
      ? `${base}?ref=${encodeURIComponent(this.session.branch)}&t=${Date.now()}`
      : base;
  }

  private async getFileSha(filePath: string): Promise<string | undefined> {
    const res = await fetch(this.contentUrl(filePath, true), {
      headers: this.headers,
      cache: "no-store",
    });
    if (res.status === 404) return undefined;
    if (!res.ok) {
      throw new Error(`读取文件元数据失败: ${filePath} (${res.status})`);
    }
    const data = (await res.json()) as GitHubContentItem;
    return data.sha;
  }

  private async loadMarkdownDirectory<T>(
    dirRelPath: string,
    parser: (raw: string, fileName: string) => T,
    options?: { recordShas?: boolean; strict?: boolean }
  ): Promise<T[]> {
    const recordShas = options?.recordShas ?? true;
    const strict = options?.strict ?? false;

    const listRes = await fetch(this.contentUrl(dirRelPath, true), {
      headers: this.headers,
      cache: "no-store",
    });
    if (listRes.status === 404) return [];
    if (!listRes.ok) {
      if (strict) {
        throw new Error(
          `无法完整读取远端目录 ${dirRelPath} (${listRes.status})，已中止操作以防止误删非空栏目，请稍后重试。`
        );
      }
      return [];
    }
    let items: unknown;
    try {
      items = await listRes.json();
    } catch {
      if (strict) {
        throw new Error(
          `远端目录 ${dirRelPath} 返回了无效的 JSON 响应，已中止操作以防止误删非空栏目，请稍后重试。`
        );
      }
      return [];
    }

    if (!Array.isArray(items)) {
      if (strict) {
        throw new Error(
          `远端目录 ${dirRelPath} 返回异常的非数组数据，已中止操作以防止误删非空栏目，请稍后重试。`
        );
      }
      return [];
    }

    const mdFiles = (items as GitHubContentItem[]).filter(
      (item) => item && item.type === "file" && typeof item.name === "string" && item.name.endsWith(".md")
    );

    const loaded = await Promise.all(
      mdFiles.map(async (item): Promise<T | null> => {
        const fileRes = await fetch(this.contentUrl(item.path, true), {
          headers: this.headers,
          cache: "no-store",
        });
        if (!fileRes.ok) {
          if (strict) {
            throw new Error(
              `无法完整读取远端文章 ${item.name} (${fileRes.status})，已中止操作以防止误删非空栏目，请稍后重试。`
            );
          }
          return null;
        }
        const fileData = (await fileRes.json()) as GitHubContentItem;
        if (recordShas && fileData.sha) {
          this.loadedShas.set(item.path, fileData.sha);
        }
        const raw = base64ToUtf8(fileData.content || "");
        return parser(raw, item.name);
      })
    );
    const results: T[] = [];
    for (const item of loaded) {
      if (item !== null) results.push(item);
    }
    return results;
  }

  async loadState(): Promise<BlogState> {
    const sectionsPath = `${this.contentDir}/sections.json`;
    const sectionsRes = await fetch(this.contentUrl(sectionsPath, true), {
      headers: this.headers,
      cache: "no-store",
    });
    if (!sectionsRes.ok) {
      throw new Error(`从 GitHub 读取栏目配置失败 (${sectionsRes.status})`);
    }
    const sectionsData = (await sectionsRes.json()) as GitHubContentItem;
    if (sectionsData.sha) {
      this.loadedShas.set(sectionsPath, sectionsData.sha);
    }
    const sectionsJson = JSON.parse(
      base64ToUtf8(sectionsData.content || "")
    ) as SectionsFile;
    const sections = [...(sectionsJson.sections || [])].sort(
      (a, b) => a.order - b.order
    );

    const linksPath = `${this.contentDir}/links.json`;
    const [posts, works, linksRes] = await Promise.all([
      this.loadMarkdownDirectory(`${this.contentDir}/posts`, parseMarkdownPost),
      this.loadMarkdownDirectory(`${this.contentDir}/works`, parseMarkdownWork),
      fetch(this.contentUrl(linksPath, true), {
        headers: this.headers,
        cache: "no-store",
      }),
    ]);

    let links: FriendLink[] = [];
    if (linksRes.ok) {
      const linksData = (await linksRes.json()) as GitHubContentItem;
      if (linksData.sha) {
        this.loadedShas.set(linksPath, linksData.sha);
      }
      const linksJson = JSON.parse(
        base64ToUtf8(linksData.content || "")
      ) as LinksFile;
      links = [...(linksJson.links || [])].sort((a, b) => a.order - b.order);
    } else if (linksRes.status === 404) {
      this.loadedShas.delete(linksPath);
    }

    posts.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    works.sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    return { sections, posts, works, links };
  }

  async saveSections(previous: Section[], next: Section[]): Promise<Section[]> {
    const sectionsPath = `${this.contentDir}/sections.json`;
    // Preserve the SHA loaded before user started editing to detect concurrent edits on other devices
    const expectedSha = this.loadedShas.get(sectionsPath);
    // Check live posts strictly (fail-closed on any remote error) WITHOUT mutating cached post SHAs
    const livePosts = await this.loadMarkdownDirectory(
      `${this.contentDir}/posts`,
      parseMarkdownPost,
      { recordShas: false, strict: true }
    );
    assertSectionUpdateSafe(previous, next, livePosts);

    const normalized = next.map((s, idx) => ({
      ...s,
      order: idx + 1,
      code: String(idx + 1).padStart(2, "0"),
    }));
    const payload: SectionsFile = { version: 1, sections: normalized };

    const res = await fetch(this.contentUrl(sectionsPath, false), {
      method: "PUT",
      headers: this.headers,
      body: JSON.stringify({
        message: `cms: update sections (${normalized.map((s) => s.name).join(", ")})`,
        content: utf8ToBase64(JSON.stringify(payload, null, 2) + "\n"),
        branch: this.session.branch,
        ...(expectedSha ? { sha: expectedSha } : {}),
      }),
    });

    await this.handleWriteResponse(res, sectionsPath, "栏目配置");
    return normalized;
  }

  async savePost(post: Post): Promise<Post> {
    const safeFile = sanitizeFileSegment(post.fileName || `${post.id}.md`);
    const fileName = safeFile.endsWith(".md") ? safeFile : `${safeFile}.md`;
    const target: Post = { ...post, fileName };
    const filePath = `${this.contentDir}/posts/${fileName}`;
    // Use cached SHA from load/previous save for optimistic concurrency protection
    const expectedSha = this.loadedShas.get(filePath);
    const markdown = serializeMarkdownPost(target);

    const res = await fetch(this.contentUrl(filePath, false), {
      method: "PUT",
      headers: this.headers,
      body: JSON.stringify({
        message: `${expectedSha ? "cms: update" : "cms: publish"} post "${target.title}"`,
        content: utf8ToBase64(markdown),
        branch: this.session.branch,
        ...(expectedSha ? { sha: expectedSha } : {}),
      }),
    });

    await this.handleWriteResponse(res, filePath, `文章「${target.title}」`);
    return target;
  }

  async deletePost(post: Post): Promise<void> {
    const filePath = `${this.contentDir}/posts/${post.fileName}`;
    const sha = this.loadedShas.get(filePath) ?? (await this.getFileSha(filePath));
    if (!sha) return;

    const res = await fetch(this.contentUrl(filePath, false), {
      method: "DELETE",
      headers: this.headers,
      body: JSON.stringify({
        message: `cms: delete post "${post.title}"`,
        sha,
        branch: this.session.branch,
      }),
    });

    if (res.status === 409) {
      throw new Error(
        `版本冲突：文章「${post.title}」已在其他设备被修改，请先刷新页面确认最新内容后再删除。`
      );
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`删除文章失败 (${res.status}): ${errText}`);
    }
    this.loadedShas.delete(filePath);
  }

  async saveWork(work: Work): Promise<Work> {
    const safeFile = sanitizeFileSegment(work.fileName || `${work.id}.md`);
    const fileName = safeFile.endsWith(".md") ? safeFile : `${safeFile}.md`;
    const target: Work = { ...work, fileName };
    const filePath = `${this.contentDir}/works/${fileName}`;
    const expectedSha = this.loadedShas.get(filePath);
    const markdown = serializeMarkdownWork(target);

    const res = await fetch(this.contentUrl(filePath, false), {
      method: "PUT",
      headers: this.headers,
      body: JSON.stringify({
        message: `${expectedSha ? "cms: update" : "cms: publish"} work "${target.title}"`,
        content: utf8ToBase64(markdown),
        branch: this.session.branch,
        ...(expectedSha ? { sha: expectedSha } : {}),
      }),
    });

    await this.handleWriteResponse(res, filePath, `作品「${target.title}」`);
    return target;
  }

  async deleteWork(work: Work): Promise<void> {
    const filePath = `${this.contentDir}/works/${work.fileName}`;
    const sha = this.loadedShas.get(filePath) ?? (await this.getFileSha(filePath));
    if (!sha) return;

    const res = await fetch(this.contentUrl(filePath, false), {
      method: "DELETE",
      headers: this.headers,
      body: JSON.stringify({
        message: `cms: delete work "${work.title}"`,
        sha,
        branch: this.session.branch,
      }),
    });

    if (res.status === 409) {
      throw new Error(
        `版本冲突：作品「${work.title}」已在其他设备被修改，请先刷新页面确认最新内容后再删除。`
      );
    }
    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`删除作品失败 (${res.status}): ${errText}`);
    }
    this.loadedShas.delete(filePath);
  }

  async saveLinks(next: FriendLink[]): Promise<FriendLink[]> {
    const normalized = next.map((item, idx) => ({ ...item, order: idx + 1 }));
    const linksPath = `${this.contentDir}/links.json`;
    const expectedSha = this.loadedShas.get(linksPath);
    const payload: LinksFile = { version: 1, links: normalized };

    const res = await fetch(this.contentUrl(linksPath, false), {
      method: "PUT",
      headers: this.headers,
      body: JSON.stringify({
        message: `cms: update friend links (${normalized.length})`,
        content: utf8ToBase64(JSON.stringify(payload, null, 2) + "\n"),
        branch: this.session.branch,
        ...(expectedSha ? { sha: expectedSha } : {}),
      }),
    });

    await this.handleWriteResponse(res, linksPath, "友链目录");
    return normalized;
  }

  async uploadAsset(filename: string, base64: string): Promise<UploadedAsset> {
    const dotIdx = filename.lastIndexOf(".");
    const ext = dotIdx >= 0 ? filename.slice(dotIdx).toLowerCase() : ".png";
    const base = sanitizeFileSegment(dotIdx >= 0 ? filename.slice(0, dotIdx) : filename);
    const finalName = `${Date.now()}-${base || "image"}${ext}`;
    const filePath = `${this.contentDir}/assets/${finalName}`;

    const res = await fetch(this.contentUrl(filePath, false), {
      method: "PUT",
      headers: this.headers,
      body: JSON.stringify({
        message: `cms: upload asset ${finalName}`,
        content: base64,
        branch: this.session.branch,
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`上传图片失败 (${res.status}): ${errText}`);
    }

    return {
      markdownPath: `content/assets/${finalName}`,
      previewUrl: this.resolveAssetUrl(`content/assets/${finalName}`),
    };
  }

  resolveAssetUrl(src: string): string {
    if (src.startsWith("content/assets/")) {
      const fileName = src.slice("content/assets/".length);
      return `https://raw.githubusercontent.com/${encodeURIComponent(
        this.session.owner
      )}/${encodeURIComponent(this.session.repo)}/${encodeURIComponent(
        this.session.branch
      )}/${this.contentDir}/assets/${encodeURIComponent(fileName)}`;
    }
    return src;
  }
}
