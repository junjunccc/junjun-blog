import GithubSlugger from "github-slugger";

export interface TocHeading {
  id: string;
  text: string;
  level: 1 | 2 | 3;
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
    const rawText = match[2]
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/[*_~]/g, "")
      .trim();
    if (!rawText) continue;

    headings.push({
      id: slugger.slug(rawText),
      text: rawText,
      level,
    });
  }

  return headings;
}
