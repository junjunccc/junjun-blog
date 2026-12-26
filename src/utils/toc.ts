import GithubSlugger from "github-slugger";

export interface TocHeading {
  id: string;
  text: string;
  level: 1 | 2 | 3;
}

/**
 * Strips Markdown inline syntax from a heading line to match the plain text
 * that rehype-slug hashes via hast-util-to-string, while preserving literal
 * underscores inside identifiers (e.g. `min_25`, `foo_bar`).
 */
function headingMarkdownToPlainText(raw: string): string {
  // Temporarily protect inline math ($...$) and inline code spans (`...`)
  // so characters like *, _, ~ inside them stay intact for rendering & slugging.
  const protectedSpans: string[] = [];
  let text = raw.replace(/`([^`]+)`/g, (_m, code: string) => {
    const idx = protectedSpans.push(code) - 1;
    return `\u0000SPAN${idx}\u0000`;
  });
  text = text.replace(/(?<!\\)\$(?!\$)([^$\n]+?)(?<!\\)\$(?!\$)/g, (full) => {
    const idx = protectedSpans.push(full) - 1;
    return `\u0000SPAN${idx}\u0000`;
  });

  // Images & links: ![alt](url) -> alt, [label](url) -> label
  text = text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");

  // Paired emphasis / strikethrough (never strip intra-word underscores like min_25)
  text = text
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/~~(.+?)~~/g, "$1")
    .replace(/(^|[^\w])__(.+?)__(?=[^\w]|$)/g, "$1$2")
    .replace(/\*(.+?)\*/g, "$1")
    .replace(/(^|[^\w])_([^_]+)_(?=[^\w]|$)/g, "$1$2");

  // Markdown backslash escapes
  text = text.replace(/\\([\\`*_{}[\]()#+\-.!~])/g, "$1");

  // Restore protected spans
  text = text.replace(
    /\u0000SPAN(\d+)\u0000/g,
    (_m, idx) => protectedSpans[Number(idx)] ?? ""
  );

  return text.trim();
}

export function extractTocHeadings(markdown: string): TocHeading[] {
  const slugger = new GithubSlugger();
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const headings: TocHeading[] = [];
  let inFence = false;
  let fenceChar = "";

  for (const line of lines) {
    const fenceMatch = line.match(/^\s*(```+|~~~+)/);
    if (fenceMatch) {
      const marker = fenceMatch[1][0];
      if (!inFence) {
        inFence = true;
        fenceChar = marker;
      } else if (marker === fenceChar) {
        inFence = false;
        fenceChar = "";
      }
      continue;
    }
    if (inFence) continue;

    const match = line.match(/^(#{1,3})\s+(.+?)\s*#*\s*$/);
    if (!match) continue;
    const level = match[1].length as 1 | 2 | 3;
    const rawText = headingMarkdownToPlainText(match[2]);
    if (!rawText) continue;

    headings.push({
      id: slugger.slug(rawText),
      text: rawText,
      level,
    });
  }

  return headings;
}
