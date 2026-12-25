import type { BlogState, Post, PublicManifest, Section, UploadedAsset } from "../../types/blog";
import { parseMarkdownPost } from "../../utils/frontmatter";
import type { BlogStorageProvider } from "./types";

export class StaticReadProvider implements BlogStorageProvider {
  readonly mode = "static" as const;
  readonly canWrite = false;

  async loadState(): Promise<BlogState> {
    const manifestRes = await fetch(`./generated/manifest.json?t=${Date.now()}`);
    if (!manifestRes.ok) {
      throw new Error(`无法加载博客静态索引 (${manifestRes.status})`);
    }
    const manifest = (await manifestRes.json()) as PublicManifest;
    const sections = [...(manifest.sections || [])].sort((a, b) => a.order - b.order);

    const posts = await Promise.all(
      (manifest.posts || [])
        .filter((meta) => !meta.draft)
        .map(async (meta) => {
          const res = await fetch(
            `./generated/posts/${encodeURIComponent(meta.fileName)}`
          );
          if (!res.ok) {
            return { ...meta, content: "" } as Post;
          }
          const raw = await res.text();
          return parseMarkdownPost(raw, meta.fileName);
        })
    );

    posts.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    return { sections, posts };
  }

  async saveSections(_previous: Section[], _next: Section[]): Promise<Section[]> {
    throw new Error("只读模式下无法修改栏目，请先以站长身份登录。");
  }

  async savePost(_post: Post): Promise<Post> {
    throw new Error("只读模式下无法发布或编辑文章，请先以站长身份登录。");
  }

  async deletePost(_post: Post): Promise<void> {
    throw new Error("只读模式下无法删除文章，请先以站长身份登录。");
  }

  async uploadAsset(_filename: string, _base64: string): Promise<UploadedAsset> {
    throw new Error("只读模式下无法上传图片，请先以站长身份登录。");
  }

  resolveAssetUrl(src: string): string {
    if (src.startsWith("content/assets/")) {
      return `./generated/assets/${src.slice("content/assets/".length)}`;
    }
    return src;
  }
}
