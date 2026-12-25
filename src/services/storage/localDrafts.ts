import type { LocalDraft } from "../../types/blog";

const STORAGE_KEY = "zato_blog_local_drafts_v1";

export function loadLocalDrafts(): LocalDraft[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalDraft[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalDraft(draft: LocalDraft): LocalDraft[] {
  const existing = loadLocalDrafts().filter((d) => d.key !== draft.key);
  const next = [draft, ...existing].sort(
    (a, b) => new Date(b.savedAt).getTime() - new Date(a.savedAt).getTime()
  );
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}

export function deleteLocalDraft(key: string): LocalDraft[] {
  const next = loadLocalDrafts().filter((d) => d.key !== key);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  return next;
}
