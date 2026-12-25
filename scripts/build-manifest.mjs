import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

function unescapeYamlString(value) {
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

function parseYamlScalar(raw) {
  const trimmed = raw.trim();
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (trimmed === "null" || trimmed === "") return "";

  if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    const items = [];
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

export function parseFrontmatterFile(rawMarkdown, fileName) {
  const normalized = rawMarkdown.replace(/\r\n/g, "\n");
  const match = normalized.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  const data = {};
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
  const excerptRaw =
    typeof data.excerpt === "string" && data.excerpt.trim().length > 0
      ? data.excerpt
      : body
          .replace(/```[\s\S]*?```/g, " ")
          .replace(/\$\$[\s\S]*?\$\$/g, " [FORMULA] ")
          .replace(/\$[^$\n]+\$/g, " [MATH] ")
          .replace(/[#*_`>-]/g, " ")
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 140);

  return {
    meta: {
      id: String(data.id || fallbackId),
      sectionId: String(data.sectionId || "sec_misc"),
      title: String(data.title || fallbackId),
      slug: String(data.slug || fallbackId),
      createdAt: String(data.createdAt || nowIso),
      updatedAt: String(data.updatedAt || data.createdAt || nowIso),
      tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
      draft: Boolean(data.draft),
      excerpt: excerptRaw,
      fileName,
    },
    raw: normalized,
  };
}

export function buildPublicManifest(contentDir, outputDir) {
  const sectionsPath = path.join(contentDir, "sections.json");
  const postsDir = path.join(contentDir, "posts");
  const assetsDir = path.join(contentDir, "assets");

  if (!fs.existsSync(sectionsPath)) {
    throw new Error(`Missing sections file: ${sectionsPath}`);
  }

  const sectionsFile = JSON.parse(fs.readFileSync(sectionsPath, "utf8"));
  const sections = [...(sectionsFile.sections || [])].sort(
    (a, b) => (a.order ?? 0) - (b.order ?? 0)
  );

  fs.rmSync(outputDir, { recursive: true, force: true });
  const outPostsDir = path.join(outputDir, "posts");
  const outAssetsDir = path.join(outputDir, "assets");
  fs.mkdirSync(outPostsDir, { recursive: true });
  fs.mkdirSync(outAssetsDir, { recursive: true });

  const publishedPosts = [];
  if (fs.existsSync(postsDir)) {
    const files = fs
      .readdirSync(postsDir)
      .filter((f) => f.toLowerCase().endsWith(".md"))
      .sort();

    for (const fileName of files) {
      const fullPath = path.join(postsDir, fileName);
      const raw = fs.readFileSync(fullPath, "utf8");
      const { meta } = parseFrontmatterFile(raw, fileName);
      // Drafts are strictly excluded from the public static build!
      if (meta.draft) continue;
      publishedPosts.push(meta);
      fs.copyFileSync(fullPath, path.join(outPostsDir, fileName));
    }
  }

  publishedPosts.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  if (fs.existsSync(assetsDir)) {
    for (const assetName of fs.readdirSync(assetsDir)) {
      const src = path.join(assetsDir, assetName);
      if (fs.statSync(src).isFile()) {
        fs.copyFileSync(src, path.join(outAssetsDir, assetName));
      }
    }
  }

  const manifest = {
    generatedAt: new Date().toISOString(),
    sections,
    posts: publishedPosts,
  };

  fs.writeFileSync(
    path.join(outputDir, "manifest.json"),
    JSON.stringify(manifest, null, 2),
    "utf8"
  );

  return manifest;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isMain) {
  const rootDir = process.cwd();
  const contentDir = path.join(rootDir, "content");
  const outputDir = path.join(rootDir, "public", "generated");
  const manifest = buildPublicManifest(contentDir, outputDir);
  console.log(
    `[build-manifest] Generated ${manifest.sections.length} sections, ${manifest.posts.length} public posts -> ${outputDir}`
  );
}
