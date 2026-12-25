export type FontMode = "kinghwa" | "boya" | "sans";

export type ThemeMode = "dark" | "light";

export type StorageMode = "static" | "local";

export interface Section {
  id: string;
  slug: string;
  name: string;
  code: string;
  description: string;
  order: number;
}

export interface SectionsFile {
  version: number;
  sections: Section[];
}

export interface PostMeta {
  id: string;
  sectionId: string;
  title: string;
  slug: string;
  createdAt: string;
  updatedAt: string;
  tags: string[];
  draft: boolean;
  excerpt: string;
  fileName: string;
}

export interface Post extends PostMeta {
  content: string;
}

export interface BlogState {
  sections: Section[];
  posts: Post[];
}

export interface PublicManifest {
  generatedAt: string;
  sections: Section[];
  posts: PostMeta[];
}

export interface LocalDraft {
  key: string;
  postId?: string;
  sectionId: string;
  title: string;
  slug: string;
  tags: string[];
  draft: boolean;
  excerpt: string;
  content: string;
  savedAt: string;
}

export interface LocalGitStatus {
  isRepo: boolean;
  branch: string;
  remoteUrl: string;
  changedFiles: string[];
}

export interface UploadedAsset {
  markdownPath: string;
  previewUrl: string;
}
