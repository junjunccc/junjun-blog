import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  assertSectionDeletable,
  assertSectionUpdateSafe,
  SectionNotEmptyError,
} from "../utils/sectionGuard";
import { parseMarkdownPost, serializeMarkdownPost } from "../utils/frontmatter";
import { parseMarkdownWork, serializeMarkdownWork } from "../utils/workFrontmatter";
import { decryptAuthVault, encryptAuthVault } from "../utils/cryptoVault";
import { extractTocHeadings } from "../utils/toc";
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
