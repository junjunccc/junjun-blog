import type {
  BlogState,
  Post,
  Section,
  StorageMode,
  UploadedAsset,
  Work,
} from "../../types/blog";

export interface BlogStorageProvider {
  readonly mode: StorageMode;
  readonly canWrite: boolean;
  loadState(): Promise<BlogState>;
  saveSections(previous: Section[], next: Section[]): Promise<Section[]>;
  savePost(post: Post): Promise<Post>;
  deletePost(post: Post): Promise<void>;
  saveWork(work: Work): Promise<Work>;
  deleteWork(work: Work): Promise<void>;
  uploadAsset(filename: string, base64: string): Promise<UploadedAsset>;
  resolveAssetUrl(src: string): string;
}
