import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import type { Plugin } from "vite";
import { parseMarkdownPost, serializeMarkdownPost } from "./src/utils/frontmatter";
import { parseMarkdownWork, serializeMarkdownWork } from "./src/utils/workFrontmatter";
import { assertSectionUpdateSafe } from "./src/utils/sectionGuard";
import type {
  AuthVaultFile,
  FriendLink,
  LinksFile,
  Post,
  Section,
  SectionsFile,
  Work,
} from "./src/types/blog";

const MIME_MAP: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".avif": "image/avif",
};

function readJsonBody<T>(req: IncomingMessage): Promise<T> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve((text ? JSON.parse(text) : {}) as T);
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(payload));
}

function sanitizeFileSegment(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
}

function runGit(cwd: string, args: string[]): string {
  return execFileSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

/** Paths managed by the local CMS; keeps auto-sync from accidentally committing unrelated files */
const CMS_SYNC_PATHS = ["content", "public/auth-vault.json"];

function isPathTrackedInGit(rootDir: string, relPath: string): boolean {
  try {
    const out = runGit(rootDir, ["ls-files", "--", relPath]);
    return out.length > 0;
  } catch {
    return false;
  }
}

/** Paths eligible for `git add -A -- ...` (must exist in worktree or index) */
function getAddableSyncPaths(rootDir: string): string[] {
  return CMS_SYNC_PATHS.filter(
    (rel) =>
      fs.existsSync(path.join(rootDir, rel)) || isPathTrackedInGit(rootDir, rel)
  );
}

export function commitScopedCmsChanges(
  rootDir: string,
  customMessage?: string
): boolean {
  const addPaths = getAddableSyncPaths(rootDir);
  if (addPaths.length > 0) {
    runGit(rootDir, ["add", "-A", "--", ...addPaths]);
  }

  // Inspect staged CMS paths directly against CMS_SYNC_PATHS so already-staged deletions
  // (which `git ls-files` no longer lists) are still detected and committed.
  const stagedRaw = runGit(rootDir, [
    "diff",
    "--cached",
    "--name-only",
    "--",
    ...CMS_SYNC_PATHS,
  ]);
  const stagedFiles = stagedRaw
    ? stagedRaw
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean)
    : [];
  if (stagedFiles.length === 0) return false;

  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  const defaultMsg = `blog: update content (${now.getFullYear()}-${pad(
    now.getMonth() + 1
  )}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())})`;
  const commitMsg = customMessage?.trim() || defaultMsg;

  // --only commits strictly the staged CMS files while leaving any unrelated pre-staged files intact
  runGit(rootDir, ["commit", "--only", "-m", commitMsg, "--", ...stagedFiles]);
  return true;
}

function inspectGitStatus(rootDir: string) {
  try {
    const branch = runGit(rootDir, ["rev-parse", "--abbrev-ref", "HEAD"]);
    let remoteUrl = "";
    try {
      remoteUrl = runGit(rootDir, ["remote", "get-url", "origin"]);
    } catch {
      remoteUrl = "";
    }
    const porcelain = runGit(rootDir, [
      "status",
      "--porcelain",
      "--",
      ...CMS_SYNC_PATHS,
    ]);
    const changedFiles = porcelain
      ? porcelain
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean)
      : [];
    return {
      isRepo: true,
      branch,
      remoteUrl,
      changedFiles,
    };
  } catch {
    return {
      isRepo: false,
      branch: "",
      remoteUrl: "",
      changedFiles: [] as string[],
    };
  }
}

export function localCmsPlugin(): Plugin {
  return {
    name: "zato-local-cms",
    apply: "serve",
    configureServer(server) {
      const rootDir = server.config.root;
      const contentDir = path.join(rootDir, "content");
      const sectionsPath = path.join(contentDir, "sections.json");
      const linksPath = path.join(contentDir, "links.json");
      const postsDir = path.join(contentDir, "posts");
      const worksDir = path.join(contentDir, "works");
      const assetsDir = path.join(contentDir, "assets");

      const ensureDirs = () => {
        fs.mkdirSync(postsDir, { recursive: true });
        fs.mkdirSync(worksDir, { recursive: true });
        fs.mkdirSync(assetsDir, { recursive: true });
      };

      const readSections = (): Section[] => {
        ensureDirs();
        if (!fs.existsSync(sectionsPath)) return [];
        const parsed = JSON.parse(fs.readFileSync(sectionsPath, "utf8")) as SectionsFile;
        return [...(parsed.sections || [])].sort((a, b) => a.order - b.order);
      };

      const readLinks = (): FriendLink[] => {
        ensureDirs();
        if (!fs.existsSync(linksPath)) return [];
        const parsed = JSON.parse(fs.readFileSync(linksPath, "utf8")) as LinksFile;
        return [...(parsed.links || [])].sort((a, b) => a.order - b.order);
      };

      const readAllPosts = (): Post[] => {
        ensureDirs();
        const files = fs
          .readdirSync(postsDir)
          .filter((f) => f.toLowerCase().endsWith(".md"));
        const posts = files.map((fileName) => {
          const raw = fs.readFileSync(path.join(postsDir, fileName), "utf8");
          return parseMarkdownPost(raw, fileName);
        });
        posts.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
        return posts;
      };

      const readAllWorks = (): Work[] => {
        ensureDirs();
        const files = fs
          .readdirSync(worksDir)
          .filter((f) => f.toLowerCase().endsWith(".md"));
        const works = files.map((fileName) => {
          const raw = fs.readFileSync(path.join(worksDir, fileName), "utf8");
          return parseMarkdownWork(raw, fileName);
        });
        works.sort((a, b) => {
          if (a.featured !== b.featured) return a.featured ? -1 : 1;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        });
        return works;
      };

      server.middlewares.use(async (req, res, next) => {
        const url = req.url || "";
        if (!url.startsWith("/__local_cms")) {
          next();
          return;
        }

        const parsedUrl = new URL(url, "http://localhost");
        const pathname = parsedUrl.pathname;
        const method = (req.method || "GET").toUpperCase();

        try {
          if (method === "GET" && pathname === "/__local_cms/state") {
            sendJson(res, 200, {
              sections: readSections(),
              posts: readAllPosts(),
              works: readAllWorks(),
              links: readLinks(),
            });
            return;
          }

          if (method === "PUT" && pathname === "/__local_cms/links") {
            const body = await readJsonBody<{ links: FriendLink[] }>(req);
            const normalized = (body.links || []).map((item, idx) => ({
              ...item,
              order: idx + 1,
            }));
            const payload: LinksFile = { version: 1, links: normalized };
            fs.writeFileSync(linksPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
            sendJson(res, 200, { links: normalized });
            return;
          }

          if (method === "GET" && pathname === "/__local_cms/git-status") {
            sendJson(res, 200, inspectGitStatus(rootDir));
            return;
          }

          if (method === "POST" && pathname === "/__local_cms/git-pull") {
            const status = inspectGitStatus(rootDir);
            if (!status.isRepo) {
              sendJson(res, 400, { error: "当前目录尚未初始化 Git 仓库。" });
              return;
            }
            if (!status.remoteUrl) {
              sendJson(res, 400, {
                error: "尚未关联 GitHub 远程仓库 (origin)，无法拉取。",
              });
              return;
            }
            const branch = status.branch || "main";
            const output = runGit(rootDir, ["pull", "--rebase", "origin", branch]);
            sendJson(res, 200, {
              ok: true,
              branch,
              output: output || "Already up to date.",
              status: inspectGitStatus(rootDir),
            });
            return;
          }

          if (method === "POST" && pathname === "/__local_cms/git-push") {
            const body = await readJsonBody<{ message?: string }>(req);
            const status = inspectGitStatus(rootDir);
            if (!status.isRepo) {
              sendJson(res, 400, {
                error: "当前目录尚未初始化 Git 仓库，请先完成仓库初始化。",
              });
              return;
            }
            if (!status.remoteUrl) {
              sendJson(res, 400, {
                error: "尚未绑定 GitHub 远程仓库 (origin)，请先关联你的 GitHub 仓库。",
              });
              return;
            }

            const committed = commitScopedCmsChanges(rootDir, body.message);

            runGit(rootDir, ["push", "-u", "origin", status.branch || "main"]);
            sendJson(res, 200, {
              ok: true,
              committed,
              branch: status.branch || "main",
              status: inspectGitStatus(rootDir),
            });
            return;
          }

          if (method === "POST" && pathname === "/__local_cms/auth-vault") {
            const vault = await readJsonBody<AuthVaultFile>(req);
            if (!vault || vault.version !== 1 || !vault.ciphertext) {
              sendJson(res, 400, { error: "加密金库格式无效" });
              return;
            }
            const dest = path.join(rootDir, "public", "auth-vault.json");
            fs.mkdirSync(path.dirname(dest), { recursive: true });
            fs.writeFileSync(dest, JSON.stringify(vault, null, 2) + "\n", "utf8");
            sendJson(res, 200, { ok: true, path: "public/auth-vault.json" });
            return;
          }

          if (method === "PUT" && pathname === "/__local_cms/sections") {
            const body = await readJsonBody<{ sections: Section[] }>(req);
            const prevSections = readSections();
            const allPosts = readAllPosts();
            assertSectionUpdateSafe(prevSections, body.sections, allPosts);

            const normalized = body.sections.map((s, idx) => ({
              ...s,
              order: idx + 1,
              code: String(idx + 1).padStart(2, "0"),
            }));
            const payload: SectionsFile = { version: 1, sections: normalized };
            fs.writeFileSync(sectionsPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
            sendJson(res, 200, { sections: normalized });
            return;
          }

          if (method === "PUT" && pathname === "/__local_cms/posts") {
            ensureDirs();
            const post = await readJsonBody<Post>(req);
            const safeFile = sanitizeFileSegment(post.fileName || `${post.id}.md`);
            const fileName = safeFile.endsWith(".md") ? safeFile : `${safeFile}.md`;
            const target: Post = { ...post, fileName };
            const markdown = serializeMarkdownPost(target);
            fs.writeFileSync(path.join(postsDir, fileName), markdown, "utf8");
            sendJson(res, 200, { post: target });
            return;
          }

          if (method === "DELETE" && pathname.startsWith("/__local_cms/posts/")) {
            const fileName = sanitizeFileSegment(
              decodeURIComponent(pathname.slice("/__local_cms/posts/".length))
            );
            const fullPath = path.join(postsDir, fileName);
            if (fs.existsSync(fullPath)) {
              fs.unlinkSync(fullPath);
            }
            sendJson(res, 200, { deleted: fileName });
            return;
          }

          if (method === "PUT" && pathname === "/__local_cms/works") {
            ensureDirs();
            const work = await readJsonBody<Work>(req);
            const safeFile = sanitizeFileSegment(work.fileName || `${work.id}.md`);
            const fileName = safeFile.endsWith(".md") ? safeFile : `${safeFile}.md`;
            const target: Work = { ...work, fileName };
            const markdown = serializeMarkdownWork(target);
            fs.writeFileSync(path.join(worksDir, fileName), markdown, "utf8");
            sendJson(res, 200, { work: target });
            return;
          }

          if (method === "DELETE" && pathname.startsWith("/__local_cms/works/")) {
            const fileName = sanitizeFileSegment(
              decodeURIComponent(pathname.slice("/__local_cms/works/".length))
            );
            const fullPath = path.join(worksDir, fileName);
            if (fs.existsSync(fullPath)) {
              fs.unlinkSync(fullPath);
            }
            sendJson(res, 200, { deleted: fileName });
            return;
          }

          if (method === "POST" && pathname === "/__local_cms/assets") {
            ensureDirs();
            const body = await readJsonBody<{ filename: string; base64: string }>(req);
            const ext = path.extname(body.filename || ".png").toLowerCase() || ".png";
            const base = sanitizeFileSegment(
              path.basename(body.filename || "image", ext)
            );
            const finalName = `${Date.now()}-${base}${ext}`;
            const buf = Buffer.from(body.base64, "base64");
            fs.writeFileSync(path.join(assetsDir, finalName), buf);
            sendJson(res, 200, {
              markdownPath: `content/assets/${finalName}`,
              previewUrl: `/__local_cms/assets/${encodeURIComponent(finalName)}`,
            });
            return;
          }

          if (method === "GET" && pathname.startsWith("/__local_cms/assets/")) {
            const fileName = sanitizeFileSegment(
              decodeURIComponent(pathname.slice("/__local_cms/assets/".length))
            );
            const fullPath = path.join(assetsDir, fileName);
            if (!fs.existsSync(fullPath)) {
              res.statusCode = 404;
              res.end("Not Found");
              return;
            }
            const ext = path.extname(fileName).toLowerCase();
            res.statusCode = 200;
            res.setHeader("Content-Type", MIME_MAP[ext] || "application/octet-stream");
            fs.createReadStream(fullPath).pipe(res);
            return;
          }

          sendJson(res, 404, { error: "Unknown local CMS endpoint" });
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          sendJson(res, 400, { error: message });
        }
      });
    },
  };
}
