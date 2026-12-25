import type {
  BlogState,
  FriendLink,
  Post,
  PublicManifest,
  Section,
  UploadedAsset,
  Work,
} from "../../types/blog";
import { parseMarkdownPost } from "../../utils/frontmatter";
import { parseMarkdownWork } from "../../utils/workFrontmatter";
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
        .map(async (meta): Promise<Post> => {
          try {
            const res = await fetch(
              `./generated/posts/${encodeURIComponent(meta.fileName)}`
            );
            if (!res.ok) {
              return {
                ...meta,
                content: "",
                contentLoadError: `正文文件加载失败 (HTTP ${res.status})`,
              };
            }
            const raw = await res.text();
            return parseMarkdownPost(raw, meta.fileName);
          } catch (err) {
            return {
              ...meta,
              content: "",
              contentLoadError: `正文网络请求中断：${
                err instanceof Error ? err.message : String(err)
              }`,
            };
          }
        })
    );

    posts.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const works = await Promise.all(
      (manifest.works || [])
        .filter((meta) => !meta.draft)
        .map(async (meta): Promise<Work> => {
          try {
            const res = await fetch(
              `./generated/works/${encodeURIComponent(meta.fileName)}`
            );
            if (!res.ok) {
              return {
                ...meta,
                content: "",
                contentLoadError: `作品正文加载失败 (HTTP ${res.status})`,
              };
            }
            const raw = await res.text();
            return parseMarkdownWork(raw, meta.fileName);
          } catch (err) {
            return {
              ...meta,
              content: "",
              contentLoadError: `作品正文网络请求中断：${
                err instanceof Error ? err.message : String(err)
              }`,
            };
          }
        })
    );

    works.sort((a, b) => {
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

    const links = [...(manifest.links || [])].sort((a, b) => a.order - b.order);

    return { sections, posts, works, links };
  }

  async saveSections(_previous: Section[], _next: Section[]): Promise<Section[]> {
    throw new Error("只读模式下无法修改栏目，请先登录。");
  }

  async savePost(_post: Post): Promise<Post> {
    throw new Error("只读模式下无法发布或编辑文章，请先登录。");
  }

  async deletePost(_post: Post): Promise<void> {
    throw new Error("只读模式下无法删除文章，请先登录。");
  }

  async saveWork(_work: Work): Promise<Work> {
    throw new Error("只读模式下无法发布或编辑作品，请先登录。");
  }

  async deleteWork(_work: Work): Promise<void> {
    throw new Error("只读模式下无法删除作品，请先登录。");
  }

  async saveLinks(_next: FriendLink[]): Promise<FriendLink[]> {
    throw new Error("只读模式下无法修改友链，请先登录。");
  }

  async uploadAsset(_filename: string, _base64: string): Promise<UploadedAsset> {
    throw new Error("只读模式下无法上传图片，请先登录。");
  }

  resolveAssetUrl(src: string): string {
    if (src.startsWith("content/assets/")) {
      return `./generated/assets/${src.slice("content/assets/".length)}`;
    }
    return src;
  }
}
