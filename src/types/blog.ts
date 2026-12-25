export type FontMode = "kinghwa" | "boya" | "sans";

export type ThemeMode = "dark" | "light";

export type StorageMode = "static" | "local" | "github";

export type WorkStatus = "active" | "shipped" | "archived";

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
  contentLoadError?: string;
}

export interface WorkMeta {
  id: string;
  title: string;
  slug: string;
  summary: string;
  githubUrl: string;
  demoUrl: string;
  coverImage: string;
  techStack: string[];
  status: WorkStatus;
  featured: boolean;
  draft: boolean;
  createdAt: string;
  updatedAt: string;
  fileName: string;
}

export interface Work extends WorkMeta {
  content: string;
  contentLoadError?: string;
}

export interface FriendLink {
  id: string;
  name: string;
  url: string;
  avatar: string;
  description: string;
  tag: string;
  order: number;
}

export interface LinksFile {
  version: number;
  links: FriendLink[];
}

export interface BlogState {
  sections: Section[];
  posts: Post[];
  works: Work[];
  links: FriendLink[];
}

export interface PublicManifest {
  generatedAt: string;
  sections: Section[];
  posts: PostMeta[];
  works: WorkMeta[];
  links: FriendLink[];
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

export interface GitHubSession {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  username: string;
}

export interface AuthVaultFile {
  version: 1;
  algorithm: "AES-256-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
  owner: string;
  repo: string;
  branch: string;
  updatedAt: string;
}

export interface UploadedAsset {
  markdownPath: string;
  previewUrl: string;
}
