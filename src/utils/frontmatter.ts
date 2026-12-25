import type { Post, PostMeta } from "../types/blog";

function escapeYamlString(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, "\\n");
}

function unescapeYamlString(value: string): string {
  let out = "";
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "\\" && i + 1 < value.length) {
      const next = value[i + 1];
      if (next === "n") {
        out += "\n";
        i++;
      } else if (next === '"') {
        out += '"';
        i++;
      } else if (next === "\\") {
        out += "\\";
        i++;
      } else {
        out += value[i];
      }
    } else {
      out += value[i];
    }
  }
  return out;
}

function parseYamlScalar(raw: string): unknown {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null" || trimmed === "") return "";

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    const items: string[] = [];
    let current = "";
    let inQuotes = false;
    let escaped = false;
    for (let i = 0; i < inner.length; i++) {
      const ch = inner[i];
      if (escaped) {
        current += "\\" + ch;
        escaped = false;
        continue;
      }
      if (ch === "\\" && inQuotes) {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inQuotes = !inQuotes;
        current += ch;
        continue;
      }
      if (ch === "," && !inQuotes) {
        const val = parseYamlScalar(current);
        if (typeof val === "string" && val.length > 0) items.push(val);
        current = "";
        continue;
      }
      current += ch;
    }
    if (current.trim().length > 0) {
      const val = parseYamlScalar(current);
      if (typeof val === "string" && val.length > 0) items.push(val);
    }
    return items;
  }

  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    const quote = trimmed[0];
    const body = trimmed.slice(1, -1);
    return quote === '"' ? unescapeYamlString(body) : body.replace(/''/g, "'");
  }

  return trimmed;
}

export function parseMarkdownPost(rawMarkdown: string, fileName: string): Post {
  const normalized = rawMarkdown.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);

  const data: Record<string, unknown> = {};
  let body = normalized;

  if (match) {
    const yamlBlock = match[1];
    body = match[2];
    const lines = yamlBlock.split("\n");
    for (const line of lines) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const sepIdx = line.indexOf(":");
      if (sepIdx === -1) continue;
      const key = line.slice(0, sepIdx).trim();
      const rawVal = line.slice(sepIdx + 1);
      data[key] = parseYamlScalar(rawVal);
    }
  }

  const fallbackId = fileName.replace(/\.md$/i, "");
  const nowIso = new Date().toISOString();

  const tagsRaw = data.tags;
  const tags = Array.isArray(tagsRaw)
    ? tagsRaw.map((t) => String(t).trim()).filter(Boolean)
    : [];

  return {
    id: String(data.id || fallbackId),
    sectionId: String(data.sectionId || "sec_misc"),
    title: String(data.title || fallbackId),
    slug: String(data.slug || fallbackId),
    createdAt: String(data.createdAt || nowIso),
    updatedAt: String(data.updatedAt || data.createdAt || nowIso),
    tags,
    draft: Boolean(data.draft),
    excerpt:
      typeof data.excerpt === "string" && data.excerpt.trim().length > 0
        ? data.excerpt
        : extractPlainExcerpt(body),
    fileName,
    content: body.replace(/^\n+/, ""),
  };
}

export function serializeMarkdownPost(post: Post): string {
  const tagsSerialized = post.tags
    .map((t) => `"${escapeYamlString(t.trim())}"`)
    .join(", ");

  const frontmatter = [
    "---",
    `id: "${escapeYamlString(post.id)}"`,
    `sectionId: "${escapeYamlString(post.sectionId)}"`,
    `title: "${escapeYamlString(post.title)}"`,
    `slug: "${escapeYamlString(post.slug)}"`,
    `createdAt: "${escapeYamlString(post.createdAt)}"`,
    `updatedAt: "${escapeYamlString(post.updatedAt)}"`,
    `tags: [${tagsSerialized}]`,
    `draft: ${post.draft ? "true" : "false"}`,
    `excerpt: "${escapeYamlString(post.excerpt)}"`,
    "---",
  ].join("\n");

  return `${frontmatter}\n\n${post.content.trimEnd()}\n`;
}

export function extractPlainExcerpt(markdown: string, maxLen = 140): string {
  const stripped = markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/\$\$[\s\S]*?\$\$/g, " [FORMULA] ")
    .replace(/\$[^$\n]+\$/g, " [MATH] ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[*_~`>#-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (stripped.length <= maxLen) return stripped;
  return `${stripped.slice(0, maxLen).trimEnd()}...`;
}

export function slugify(input: string): string {
  const cleaned = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\u4e00-\u9fa5\s-_]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned || `entry-${Date.now().toString(36)}`;
}

export function generateId(prefix: string): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}_${y}${m}${d}_${rand}`;
}

export function estimateReadingMinutes(markdown: string): number {
  const chineseChars = (markdown.match(/[\u4e00-\u9fa5]/g) || []).length;
  const englishWords = (
    markdown.replace(/[\u4e00-\u9fa5]/g, " ").match(/[A-Za-z0-9_]+/g) || []
  ).length;
  const totalUnits = chineseChars + englishWords;
  return Math.max(1, Math.ceil(totalUnits / 320));
}

export function stripPostContent(post: Post): PostMeta {
  const { content: _content, ...meta } = post;
  return meta;
}
