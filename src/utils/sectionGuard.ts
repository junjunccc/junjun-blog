import type { PostMeta, Section } from "../types/blog";

export class SectionNotEmptyError extends Error {
  readonly sectionId: string;
  readonly postCount: number;

  constructor(sectionId: string, postCount: number, sectionName?: string) {
    const label = sectionName ? `「${sectionName}」` : sectionId;
    super(
      `无法删除栏目 ${label}：该栏目下仍有 ${postCount} 篇文章（含草稿）。必须先清空该栏目的全部文章后才能删除。`
    );
    this.name = "SectionNotEmptyError";
    this.sectionId = sectionId;
    this.postCount = postCount;
  }
}

export function countPostsInSection(
  sectionId: string,
  posts: Pick<PostMeta, "sectionId">[]
): number {
  return posts.filter((p) => p.sectionId === sectionId).length;
}

export function assertSectionDeletable(
  sectionId: string,
  posts: Pick<PostMeta, "sectionId">[],
  sectionName?: string
): void {
  const count = countPostsInSection(sectionId, posts);
  if (count > 0) {
    throw new SectionNotEmptyError(sectionId, count, sectionName);
  }
}

export function assertSectionUpdateSafe(
  previousSections: Section[],
  nextSections: Section[],
  posts: Pick<PostMeta, "sectionId">[]
): void {
  const nextIds = new Set(nextSections.map((s) => s.id));
  for (const prev of previousSections) {
    if (!nextIds.has(prev.id)) {
      assertSectionDeletable(prev.id, posts, prev.name);
    }
  }
}
