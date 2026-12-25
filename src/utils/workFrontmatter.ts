import type { Work, WorkStatus } from "../types/blog";
import { extractPlainExcerpt } from "./frontmatter";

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

function normalizeStatus(val: unknown): WorkStatus {
  if (val === "active" || val === "shipped" || val === "archived") return val;
  return "shipped";
}

export function parseMarkdownWork(rawMarkdown: string, fileName: string): Work {
  const normalized = rawMarkdown.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);

  const data: Record<string, unknown> = {};
  let body = normalized;

  if (match) {
    body = match[2];
    for (const line of match[1].split("\n")) {
      if (!line.trim() || line.trim().startsWith("#")) continue;
      const idx = line.indexOf(":");
      if (idx === -1) continue;
      data[line.slice(0, idx).trim()] = parseYamlScalar(line.slice(idx + 1));
    }
  }

  const fallbackId = fileName.replace(/\.md$/i, "");
  const nowIso = new Date().toISOString();
  const stackRaw = data.techStack;
  const techStack = Array.isArray(stackRaw)
    ? stackRaw.map((t) => String(t).trim()).filter(Boolean)
    : [];

  return {
    id: String(data.id || fallbackId),
    title: String(data.title || fallbackId),
    slug: String(data.slug || fallbackId),
    summary:
      typeof data.summary === "string" && data.summary.trim().length > 0
        ? data.summary
        : extractPlainExcerpt(body, 140),
    githubUrl: String(data.githubUrl || ""),
    demoUrl: String(data.demoUrl || ""),
    coverImage: String(data.coverImage || ""),
    techStack,
    status: normalizeStatus(data.status),
    featured: Boolean(data.featured),
    draft: Boolean(data.draft),
    createdAt: String(data.createdAt || nowIso),
    updatedAt: String(data.updatedAt || data.createdAt || nowIso),
    fileName,
    content: body.replace(/^\n+/, ""),
  };
}

export function serializeMarkdownWork(work: Work): string {
  const stackSerialized = work.techStack
    .map((t) => `"${escapeYamlString(t.trim())}"`)
    .join(", ");

  const frontmatter = [
    "---",
    `id: "${escapeYamlString(work.id)}"`,
    `title: "${escapeYamlString(work.title)}"`,
    `slug: "${escapeYamlString(work.slug)}"`,
    `summary: "${escapeYamlString(work.summary)}"`,
    `githubUrl: "${escapeYamlString(work.githubUrl)}"`,
    `demoUrl: "${escapeYamlString(work.demoUrl)}"`,
    `coverImage: "${escapeYamlString(work.coverImage)}"`,
    `techStack: [${stackSerialized}]`,
    `status: "${work.status}"`,
    `featured: ${work.featured ? "true" : "false"}`,
    `draft: ${work.draft ? "true" : "false"}`,
    `createdAt: "${escapeYamlString(work.createdAt)}"`,
    `updatedAt: "${escapeYamlString(work.updatedAt)}"`,
    "---",
  ].join("\n");

  return `${frontmatter}\n\n${work.content.trimEnd()}\n`;
}
