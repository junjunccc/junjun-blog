import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  assertSectionDeletable,
  assertSectionUpdateSafe,
  SectionNotEmptyError,
} from "../utils/sectionGuard";
import { parseMarkdownPost, serializeMarkdownPost } from "../utils/frontmatter";
import { parseMarkdownWork, serializeMarkdownWork } from "../utils/workFrontmatter";
import { decryptAuthVault, encryptAuthVault } from "../utils/cryptoVault";
import { extractTocHeadings } from "../utils/toc";
import { StaticReadProvider } from "../services/storage/staticProvider";
import { GitHubApiProvider } from "../services/storage/githubProvider";
import { commitScopedCmsChanges } from "../../vite-plugin-local-cms";
import type { Post, Section, Work } from "../types/blog";
// @ts-expect-error ESM script module tested directly
import { buildPublicManifest } from "../../scripts/build-manifest.mjs";

const SAMPLE_SECTIONS: Section[] = [
  { id: "sec_oi", slug: "oi", name: "OI", code: "01", description: "", order: 1 },
  { id: "sec_os", slug: "os", name: "OS", code: "02", description: "", order: 2 },
  { id: "sec_ml", slug: "ml", name: "ML", code: "03", description: "", order: 3 },
];

describe("sectionGuard (non-empty section deletion invariant)", () => {
  it("blocks deletion when a section has a published post", () => {
    const posts = [{ sectionId: "sec_oi" }];
    expect(() => assertSectionDeletable("sec_oi", posts, "OI")).toThrow(
      SectionNotEmptyError
    );
  });

  it("blocks deletion even when the only remaining post is a draft", () => {
    const posts: Pick<Post, "sectionId" | "draft">[] = [
      { sectionId: "sec_os", draft: true },
    ];
    expect(() =>
      assertSectionUpdateSafe(
        SAMPLE_SECTIONS,
        SAMPLE_SECTIONS.filter((s) => s.id !== "sec_os"),
        posts
      )
    ).toThrow(SectionNotEmptyError);
  });

  it("allows deleting an empty section (0 posts)", () => {
    const posts = [{ sectionId: "sec_oi" }];
    expect(() =>
      assertSectionUpdateSafe(
        SAMPLE_SECTIONS,
        SAMPLE_SECTIONS.filter((s) => s.id !== "sec_ml"),
        posts
      )
    ).not.toThrow();
  });

  it("allows renaming a non-empty section", () => {
    const posts = [{ sectionId: "sec_oi" }];
    const renamed = SAMPLE_SECTIONS.map((s) =>
      s.id === "sec_oi" ? { ...s, name: "算法竞赛", slug: "algo" } : s
    );
    expect(() =>
      assertSectionUpdateSafe(SAMPLE_SECTIONS, renamed, posts)
    ).not.toThrow();
  });
});

describe("frontmatter serialization & parsing", () => {
  it("round-trips Chinese text, quotes, and LaTeX backslashes losslessly", () => {
    const post: Post = {
      id: "post_test_1",
      sectionId: "sec_oi",
      title: '测试 "公式" 与 \\frac{1}{2}',
      slug: "latex-roundtrip",
      createdAt: "2026-12-25T10:00:00+08:00",
      updatedAt: "2026-12-25T10:30:00+08:00",
      tags: ["OI", "数学推导", "C++"],
      draft: true,
      excerpt: "包含 $O(N \\log N)$ 的摘要",
      fileName: "post_test_1.md",
      content: "## 标题\n\n$$\\sum_{i=1}^n i = \\frac{n(n+1)}{2}$$\n",
    };

    const raw = serializeMarkdownPost(post);
    const parsed = parseMarkdownPost(raw, post.fileName);

    expect(parsed.id).toBe(post.id);
    expect(parsed.sectionId).toBe(post.sectionId);
    expect(parsed.title).toBe(post.title);
    expect(parsed.tags).toEqual(post.tags);
    expect(parsed.draft).toBe(true);
    expect(parsed.excerpt).toBe(post.excerpt);
    expect(parsed.content.trim()).toBe(post.content.trim());
  });
});

describe("extractTocHeadings", () => {
  it("extracts H1-H3 and ignores # comments inside fenced code blocks", () => {
    const md = [
      "# 主标题",
      "## 算法原理",
      "```python",
      "# 这不是标题，是 Python 注释",
      "## 也不是标题",
      "```",
      "### 复杂度分析",
    ].join("\n");

    const headings = extractTocHeadings(md);
    expect(headings.map((h) => [h.level, h.text])).toEqual([
      [1, "主标题"],
      [2, "算法原理"],
      [3, "复杂度分析"],
    ]);
  });

  it("preserves literal underscores in identifiers while stripping paired emphasis (matches rehype-slug)", () => {
    const md = [
      "# min_25 筛学习",
      "## `foo_bar` 函数实现",
      "### _斜体_ 与 **粗体**",
    ].join("\n");

    const headings = extractTocHeadings(md);
    expect(headings.map((h) => [h.text, h.id])).toEqual([
      ["min_25 筛学习", "min_25-筛学习"],
      ["foo_bar 函数实现", "foo_bar-函数实现"],
      ["斜体 与 粗体", "斜体-与-粗体"],
    ]);
  });
});

describe("buildPublicManifest", () => {
  it("excludes draft posts from generated public manifest and output directory", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zato-blog-test-"));
    try {
      const contentDir = path.join(tmp, "content");
      const outDir = path.join(tmp, "out");
      fs.mkdirSync(path.join(contentDir, "posts"), { recursive: true });
      fs.writeFileSync(
        path.join(contentDir, "sections.json"),
        JSON.stringify({ version: 1, sections: SAMPLE_SECTIONS }),
        "utf8"
      );
      fs.writeFileSync(
        path.join(contentDir, "posts", "pub.md"),
        '---\nid: "pub"\nsectionId: "sec_oi"\ntitle: "公开文章"\nslug: "pub"\ncreatedAt: "2026-12-25T10:00:00Z"\nupdatedAt: "2026-12-25T10:00:00Z"\ntags: []\ndraft: false\nexcerpt: "ok"\n---\n\nhello\n',
        "utf8"
      );
      fs.writeFileSync(
        path.join(contentDir, "posts", "secret.md"),
        '---\nid: "secret"\nsectionId: "sec_oi"\ntitle: "私密草稿"\nslug: "secret"\ncreatedAt: "2026-12-25T11:00:00Z"\nupdatedAt: "2026-12-25T11:00:00Z"\ntags: []\ndraft: true\nexcerpt: "hidden"\n---\n\nsecret body\n',
        "utf8"
      );

      const manifest = buildPublicManifest(contentDir, outDir);
      expect(manifest.posts).toHaveLength(1);
      expect(manifest.posts[0].id).toBe("pub");
      expect(fs.existsSync(path.join(outDir, "posts", "pub.md"))).toBe(true);
      expect(fs.existsSync(path.join(outDir, "posts", "secret.md"))).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("includes public works and excludes draft works in generated manifest", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "zato-works-test-"));
    try {
      const contentDir = path.join(tmp, "content");
      const outDir = path.join(tmp, "out");
      fs.mkdirSync(path.join(contentDir, "works"), { recursive: true });
      fs.writeFileSync(
        path.join(contentDir, "sections.json"),
        JSON.stringify({ version: 1, sections: SAMPLE_SECTIONS }),
        "utf8"
      );
      const pubWork: Work = {
        id: "work_pub",
        title: "渲染引擎",
        slug: "render-engine",
        summary: "C++20 与 Vulkan 渲染器",
        githubUrl: "https://github.com/junjunccc/render-engine",
        demoUrl: "",
        coverImage: "",
        techStack: ["C++", "Vulkan"],
        status: "active",
        featured: true,
        draft: false,
        createdAt: "2026-12-25T10:00:00Z",
        updatedAt: "2026-12-25T10:00:00Z",
        fileName: "work_pub.md",
        content: "## 架构\n\n$$L_o = L_e + \\int f_r L_i$$\n",
      };
      const draftWork: Work = {
        ...pubWork,
        id: "work_draft",
        title: "隐藏作品",
        draft: true,
        fileName: "work_draft.md",
      };
      fs.writeFileSync(
        path.join(contentDir, "works", pubWork.fileName),
        serializeMarkdownWork(pubWork),
        "utf8"
      );
      fs.writeFileSync(
        path.join(contentDir, "works", draftWork.fileName),
        serializeMarkdownWork(draftWork),
        "utf8"
      );

      const parsed = parseMarkdownWork(
        serializeMarkdownWork(pubWork),
        pubWork.fileName
      );
      expect(parsed.githubUrl).toBe(pubWork.githubUrl);
      expect(parsed.techStack).toEqual(["C++", "Vulkan"]);
      expect(parsed.featured).toBe(true);

      const manifest = buildPublicManifest(contentDir, outDir);
      expect(manifest.works).toHaveLength(1);
      expect(manifest.works[0].id).toBe("work_pub");
      expect(fs.existsSync(path.join(outDir, "works", "work_pub.md"))).toBe(true);
      expect(fs.existsSync(path.join(outDir, "works", "work_draft.md"))).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("includes sorted friend links from content/links.json in generated manifest", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blog-links-test-"));
    try {
      const contentDir = path.join(tmp, "content");
      const outDir = path.join(tmp, "out");
      fs.mkdirSync(contentDir, { recursive: true });
      fs.writeFileSync(
        path.join(contentDir, "sections.json"),
        JSON.stringify({ version: 1, sections: SAMPLE_SECTIONS }),
        "utf8"
      );
      fs.writeFileSync(
        path.join(contentDir, "links.json"),
        JSON.stringify({
          version: 1,
          links: [
            {
              id: "link_b",
              name: "Beta",
              url: "https://beta.example.com",
              avatar: "",
              description: "Second",
              tag: "OS",
              order: 2,
              createdAt: "2026-12-25T10:00:00Z",
            },
            {
              id: "link_a",
              name: "Alpha",
              url: "https://alpha.example.com",
              avatar: "",
              description: "First",
              tag: "OI",
              order: 1,
              createdAt: "2026-12-25T09:00:00Z",
            },
          ],
        }),
        "utf8"
      );

      const manifest = buildPublicManifest(contentDir, outDir);
      expect(manifest.links).toHaveLength(2);
      expect(manifest.links.map((l: { id: string }) => l.id)).toEqual([
        "link_a",
        "link_b",
      ]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("isolates draft-only assets and only copies assets referenced by public content", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blog-assets-test-"));
    try {
      const contentDir = path.join(tmp, "content");
      const outDir = path.join(tmp, "out");
      fs.mkdirSync(path.join(contentDir, "posts"), { recursive: true });
      fs.mkdirSync(path.join(contentDir, "assets"), { recursive: true });
      fs.writeFileSync(
        path.join(contentDir, "sections.json"),
        JSON.stringify({ version: 1, sections: SAMPLE_SECTIONS }),
        "utf8"
      );
      fs.writeFileSync(path.join(contentDir, "assets", "public-img.png"), "PUB");
      fs.writeFileSync(path.join(contentDir, "assets", "draft-secret.png"), "SEC");
      fs.writeFileSync(
        path.join(contentDir, "posts", "pub.md"),
        '---\nid: "pub"\nsectionId: "sec_oi"\ntitle: "公开"\nslug: "pub"\ncreatedAt: "2026-12-25T10:00:00Z"\nupdatedAt: "2026-12-25T10:00:00Z"\ntags: []\ndraft: false\nexcerpt: "ok"\n---\n\n![img](content/assets/public-img.png)\n',
        "utf8"
      );
      fs.writeFileSync(
        path.join(contentDir, "posts", "draft.md"),
        '---\nid: "draft"\nsectionId: "sec_oi"\ntitle: "草稿"\nslug: "draft"\ncreatedAt: "2026-12-25T11:00:00Z"\nupdatedAt: "2026-12-25T11:00:00Z"\ntags: []\ndraft: true\nexcerpt: "hidden"\n---\n\n![secret](content/assets/draft-secret.png)\n',
        "utf8"
      );

      buildPublicManifest(contentDir, outDir);
      expect(fs.existsSync(path.join(outDir, "assets", "public-img.png"))).toBe(true);
      expect(fs.existsSync(path.join(outDir, "assets", "draft-secret.png"))).toBe(false);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe("StaticReadProvider resilience (Bugs 04 & 05)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("survives single-post network failure and flags 404 posts with contentLoadError", async () => {
    const manifest = {
      generatedAt: "2026-12-25T10:00:00Z",
      sections: SAMPLE_SECTIONS,
      posts: [
        {
          id: "ok_post",
          sectionId: "sec_oi",
          title: "正常文章",
          slug: "ok",
          createdAt: "2026-12-25T12:00:00Z",
          updatedAt: "2026-12-25T12:00:00Z",
          tags: [],
          draft: false,
          excerpt: "ok",
          fileName: "ok.md",
        },
        {
          id: "missing_post",
          sectionId: "sec_oi",
          title: "404文章",
          slug: "missing",
          createdAt: "2026-12-25T11:00:00Z",
          updatedAt: "2026-12-25T11:00:00Z",
          tags: [],
          draft: false,
          excerpt: "404",
          fileName: "missing.md",
        },
        {
          id: "net_err_post",
          sectionId: "sec_oi",
          title: "断网文章",
          slug: "neterr",
          createdAt: "2026-12-25T10:00:00Z",
          updatedAt: "2026-12-25T10:00:00Z",
          tags: [],
          draft: false,
          excerpt: "err",
          fileName: "neterr.md",
        },
      ],
      works: [],
      links: [],
    };

    const mockFetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("manifest.json")) {
        return new Response(JSON.stringify(manifest), { status: 200 });
      }
      if (url.includes("ok.md")) {
        return new Response(
          '---\nid: "ok_post"\nsectionId: "sec_oi"\ntitle: "正常文章"\nslug: "ok"\ncreatedAt: "2026-12-25T12:00:00Z"\nupdatedAt: "2026-12-25T12:00:00Z"\ntags: []\ndraft: false\nexcerpt: "ok"\n---\n\n正文内容',
          { status: 200 }
        );
      }
      if (url.includes("missing.md")) {
        return new Response("Not Found", { status: 404 });
      }
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", mockFetch);

    const provider = new StaticReadProvider();
    const state = await provider.loadState();

    expect(state.posts).toHaveLength(3);
    const ok = state.posts.find((p) => p.id === "ok_post");
    const missing = state.posts.find((p) => p.id === "missing_post");
    const netErr = state.posts.find((p) => p.id === "net_err_post");

    expect(ok?.content.trim()).toBe("正文内容");
    expect(ok?.contentLoadError).toBeUndefined();
    expect(missing?.contentLoadError).toContain("404");
    expect(netErr?.contentLoadError).toContain("网络请求中断");
  });
});

describe("GitHubApiProvider optimistic conflict protection (Bug 10)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("sends cached loaded SHA on save and reports version conflict on HTTP 409", async () => {
    const postRaw =
      '---\nid: "p1"\nsectionId: "sec_oi"\ntitle: "文章1"\nslug: "p1"\ncreatedAt: "2026-12-25T10:00:00Z"\nupdatedAt: "2026-12-25T10:00:00Z"\ntags: []\ndraft: false\nexcerpt: "hi"\n---\n\nhello\n';
    const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
    let capturedPutBody: Record<string, unknown> | null = null;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || "GET").toUpperCase();
      if (method === "GET" && url.includes("sections.json")) {
        return new Response(
          JSON.stringify({
            sha: "sha_sec_1",
            content: b64(JSON.stringify({ version: 1, sections: SAMPLE_SECTIONS })),
          }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("links.json")) {
        return new Response(
          JSON.stringify({
            sha: "sha_links_1",
            content: b64(JSON.stringify({ version: 1, links: [] })),
          }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("/contents/content/posts?")) {
        return new Response(
          JSON.stringify([
            { name: "p1.md", path: "content/posts/p1.md", sha: "sha_post_v1", type: "file" },
          ]),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("content/posts/p1.md")) {
        return new Response(
          JSON.stringify({ sha: "sha_post_v1", content: b64(postRaw) }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("/contents/content/works?")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (method === "PUT" && url.includes("content/posts/p1.md")) {
        capturedPutBody = JSON.parse(String(init?.body || "{}"));
        return new Response(JSON.stringify({ message: "Conflict" }), { status: 409 });
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", mockFetch);

    const provider = new GitHubApiProvider({
      owner: "junjunccc",
      repo: "junjun-blog",
      branch: "main",
      token: "test_token",
      username: "junjunccc",
    });

    const loaded = await provider.loadState();
    expect(loaded.posts).toHaveLength(1);

    await expect(
      provider.savePost({ ...loaded.posts[0], content: "updated locally" })
    ).rejects.toThrow("版本冲突");

    expect(capturedPutBody).not.toBeNull();
    expect((capturedPutBody as Record<string, unknown> | null)?.sha).toBe("sha_post_v1");
  });

  it("does not overwrite cached post SHAs when saving sections (preserves post conflict detection)", async () => {
    const postV1 =
      '---\nid: "p1"\nsectionId: "sec_oi"\ntitle: "V1"\nslug: "p1"\ncreatedAt: "2026-12-25T10:00:00Z"\nupdatedAt: "2026-12-25T10:00:00Z"\ntags: []\ndraft: false\nexcerpt: "v1"\n---\n\nv1\n';
    const postV2 =
      '---\nid: "p1"\nsectionId: "sec_oi"\ntitle: "V2"\nslug: "p1"\ncreatedAt: "2026-12-25T10:00:00Z"\nupdatedAt: "2026-12-25T11:00:00Z"\ntags: []\ndraft: false\nexcerpt: "v2"\n---\n\nv2\n';
    const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");

    let remotePostSha = "sha_post_v1";
    let remotePostRaw = postV1;
    let capturedPostPutSha: unknown = null;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || "GET").toUpperCase();
      if (method === "GET" && url.includes("sections.json")) {
        return new Response(
          JSON.stringify({
            sha: "sha_sec_1",
            content: b64(JSON.stringify({ version: 1, sections: SAMPLE_SECTIONS })),
          }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("links.json")) {
        return new Response(
          JSON.stringify({
            sha: "sha_links_1",
            content: b64(JSON.stringify({ version: 1, links: [] })),
          }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("/contents/content/posts?")) {
        return new Response(
          JSON.stringify([
            { name: "p1.md", path: "content/posts/p1.md", sha: remotePostSha, type: "file" },
          ]),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("content/posts/p1.md")) {
        return new Response(
          JSON.stringify({ sha: remotePostSha, content: b64(remotePostRaw) }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("/contents/content/works?")) {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      if (method === "PUT" && url.includes("sections.json")) {
        return new Response(
          JSON.stringify({ content: { sha: "sha_sec_2" } }),
          { status: 200 }
        );
      }
      if (method === "PUT" && url.includes("content/posts/p1.md")) {
        const body = JSON.parse(String(init?.body || "{}")) as { sha?: string };
        capturedPostPutSha = body.sha;
        if (body.sha !== remotePostSha) {
          return new Response(JSON.stringify({ message: "Conflict" }), { status: 409 });
        }
        return new Response(JSON.stringify({ content: { sha: "sha_post_v3" } }), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", mockFetch);

    const provider = new GitHubApiProvider({
      owner: "junjunccc",
      repo: "junjun-blog",
      branch: "main",
      token: "test_token",
      username: "junjunccc",
    });

    // 1. Device A loads V1
    const loaded = await provider.loadState();

    // 2. Device B updates remote post to V2
    remotePostSha = "sha_post_v2";
    remotePostRaw = postV2;

    // 3. Device A modifies and saves sections
    const nextSections = [
      ...SAMPLE_SECTIONS,
      { id: "sec_new", slug: "new", name: "NEW", code: "04", description: "", order: 4 },
    ];
    await provider.saveSections(SAMPLE_SECTIONS, nextSections);

    // 4. Device A attempts to save stale V1 -> MUST still conflict against V2
    await expect(
      provider.savePost({ ...loaded.posts[0], content: "stale overwrite" })
    ).rejects.toThrow("版本冲突");
    expect(capturedPostPutSha).toBe("sha_post_v1");
  });

  it("aborts section deletion when remote posts directory fails (503), post file fails (503), or directory returns non-array data", async () => {
    const b64 = (s: string) => Buffer.from(s, "utf8").toString("base64");
    let failMode: "dir503" | "file503" | "nonArray" = "dir503";
    let sectionsPutCalled = false;

    const mockFetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = (init?.method || "GET").toUpperCase();
      if (method === "GET" && url.includes("sections.json")) {
        return new Response(
          JSON.stringify({
            sha: "sha_sec_1",
            content: b64(JSON.stringify({ version: 1, sections: SAMPLE_SECTIONS })),
          }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("links.json")) {
        return new Response(
          JSON.stringify({
            sha: "sha_links_1",
            content: b64(JSON.stringify({ version: 1, links: [] })),
          }),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("/contents/content/posts?")) {
        if (failMode === "dir503") {
          return new Response("Service Unavailable", { status: 503 });
        }
        if (failMode === "nonArray") {
          return new Response(JSON.stringify({ type: "file", name: "unexpected" }), {
            status: 200,
          });
        }
        return new Response(
          JSON.stringify([
            { name: "p1.md", path: "content/posts/p1.md", sha: "sha_1", type: "file" },
          ]),
          { status: 200 }
        );
      }
      if (method === "GET" && url.includes("content/posts/p1.md")) {
        return new Response("Service Unavailable", { status: 503 });
      }
      if (method === "PUT" && url.includes("sections.json")) {
        sectionsPutCalled = true;
        return new Response(JSON.stringify({ content: { sha: "sha_sec_2" } }), { status: 200 });
      }
      return new Response("Not Found", { status: 404 });
    });
    vi.stubGlobal("fetch", mockFetch);

    const provider = new GitHubApiProvider({
      owner: "junjunccc",
      repo: "junjun-blog",
      branch: "main",
      token: "test_token",
      username: "junjunccc",
    });

    const withoutMl = SAMPLE_SECTIONS.filter((s) => s.id !== "sec_ml");

    // Case 1: Posts directory returns 503
    failMode = "dir503";
    await expect(provider.saveSections(SAMPLE_SECTIONS, withoutMl)).rejects.toThrow("503");
    expect(sectionsPutCalled).toBe(false);

    // Case 2: Individual post file returns 503
    failMode = "file503";
    await expect(provider.saveSections(SAMPLE_SECTIONS, withoutMl)).rejects.toThrow("503");
    expect(sectionsPutCalled).toBe(false);

    // Case 3: Posts directory returns HTTP 200 with malformed non-array JSON
    failMode = "nonArray";
    await expect(provider.saveSections(SAMPLE_SECTIONS, withoutMl)).rejects.toThrow("非数组");
    expect(sectionsPutCalled).toBe(false);
  });
});

describe("commitScopedCmsChanges (pre-staged unrelated files & tracked vault deletion)", () => {
  it("commits only content/ changes and never commits pre-staged source files", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blog-git-scope-"));
    const git = (args: string[]) =>
      execFileSync("git", args, { cwd: tmp, encoding: "utf8" }).trim();
    try {
      git(["init"]);
      git(["config", "user.email", "test@example.com"]);
      git(["config", "user.name", "Tester"]);

      fs.mkdirSync(path.join(tmp, "content", "posts"), { recursive: true });
      fs.mkdirSync(path.join(tmp, "src"), { recursive: true });
      fs.writeFileSync(path.join(tmp, "content", "posts", "a.md"), "v1\n", "utf8");
      fs.writeFileSync(path.join(tmp, "src", "app.ts"), "export const v = 1;\n", "utf8");
      git(["add", "-A"]);
      git(["commit", "-m", "initial"]);

      // Pre-stage an unrelated source file AND modify a blog content file
      fs.writeFileSync(path.join(tmp, "src", "app.ts"), "export const v = 2;\n", "utf8");
      git(["add", "src/app.ts"]);
      fs.writeFileSync(path.join(tmp, "content", "posts", "a.md"), "v2\n", "utf8");

      const committed = commitScopedCmsChanges(tmp, "cms: update a.md");
      expect(committed).toBe(true);

      const committedFiles = git(["show", "--name-only", "--pretty=format:", "HEAD"])
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      expect(committedFiles).toEqual(["content/posts/a.md"]);

      // Pre-staged src/app.ts MUST remain staged and uncommitted
      const stillStaged = git(["diff", "--cached", "--name-only"]);
      expect(stillStaged).toBe("src/app.ts");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("detects and commits deletion of tracked public/auth-vault.json", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blog-git-vault-del-"));
    const git = (args: string[]) =>
      execFileSync("git", args, { cwd: tmp, encoding: "utf8" }).trim();
    try {
      git(["init"]);
      git(["config", "user.email", "test@example.com"]);
      git(["config", "user.name", "Tester"]);

      fs.mkdirSync(path.join(tmp, "content"), { recursive: true });
      fs.mkdirSync(path.join(tmp, "public"), { recursive: true });
      fs.writeFileSync(path.join(tmp, "content", "sections.json"), "{}\n", "utf8");
      fs.writeFileSync(path.join(tmp, "public", "auth-vault.json"), '{"version":1}\n', "utf8");
      git(["add", "-A"]);
      git(["commit", "-m", "initial"]);

      // Delete the tracked password vault file
      fs.unlinkSync(path.join(tmp, "public", "auth-vault.json"));

      const committed = commitScopedCmsChanges(tmp, "cms: remove auth-vault");
      expect(committed).toBe(true);

      const committedFiles = git(["show", "--name-only", "--pretty=format:", "HEAD"])
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      expect(committedFiles).toEqual(["public/auth-vault.json"]);
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });

  it("commits an ALREADY-STAGED deletion of public/auth-vault.json without committing pre-staged source files", () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "blog-git-staged-del-"));
    const git = (args: string[]) =>
      execFileSync("git", args, { cwd: tmp, encoding: "utf8" }).trim();
    try {
      git(["init"]);
      git(["config", "user.email", "test@example.com"]);
      git(["config", "user.name", "Tester"]);

      fs.mkdirSync(path.join(tmp, "content"), { recursive: true });
      fs.mkdirSync(path.join(tmp, "public"), { recursive: true });
      fs.mkdirSync(path.join(tmp, "src"), { recursive: true });
      fs.writeFileSync(path.join(tmp, "content", "sections.json"), "{}\n", "utf8");
      fs.writeFileSync(path.join(tmp, "public", "auth-vault.json"), '{"version":1}\n', "utf8");
      fs.writeFileSync(path.join(tmp, "src", "other.ts"), "export const x = 1;\n", "utf8");
      git(["add", "-A"]);
      git(["commit", "-m", "initial"]);

      // Delete AND pre-stage deletion of auth-vault.json (simulating retry after failed commit)
      // plus pre-stage an unrelated source file edit
      fs.unlinkSync(path.join(tmp, "public", "auth-vault.json"));
      git(["add", "-A", "--", "public/auth-vault.json"]);
      fs.writeFileSync(path.join(tmp, "src", "other.ts"), "export const x = 2;\n", "utf8");
      git(["add", "src/other.ts"]);

      const committed = commitScopedCmsChanges(tmp, "cms: retry remove vault");
      expect(committed).toBe(true);

      const committedFiles = git(["show", "--name-only", "--pretty=format:", "HEAD"])
        .split(/\r?\n/)
        .map((s) => s.trim())
        .filter(Boolean);
      expect(committedFiles).toEqual(["public/auth-vault.json"]);

      // Pre-staged unrelated src/other.ts MUST remain staged and uncommitted
      expect(git(["diff", "--cached", "--name-only"])).toBe("src/other.ts");
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe("cryptoVault (PBKDF2 + AES-256-GCM password login)", () => {
  it("encrypts and decrypts with correct password and rejects wrong password", async () => {
    const vault = await encryptAuthVault({
      password: "MyStrongPassword!2026",
      token: "github_pat_test_secret_value",
      owner: "junjunccc",
      repo: "junjunccc.github.io",
      branch: "main",
      iterations: 10_000,
    });

    expect(JSON.stringify(vault)).not.toContain("github_pat_test_secret_value");
    expect(JSON.stringify(vault)).not.toContain("MyStrongPassword!2026");

    const unlocked = await decryptAuthVault(vault, "MyStrongPassword!2026");
    expect(unlocked.token).toBe("github_pat_test_secret_value");
    expect(unlocked.owner).toBe("junjunccc");
    expect(unlocked.repo).toBe("junjunccc.github.io");

    await expect(decryptAuthVault(vault, "WrongPassword")).rejects.toThrow(
      "密码错误"
    );
  });
});
