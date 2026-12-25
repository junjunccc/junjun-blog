import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const rootDir = process.cwd();
const rpaPath = path.join(
  rootDir,
  "Z.A.T.O.  I Love the World and Everything In It",
  "game",
  "z_SC_Main.rpa"
);
const tmpDir = path.join(rootDir, ".font-tmp");

if (!fs.existsSync(rpaPath)) {
  console.error(`[fonts:split] Missing game archive: ${rpaPath}`);
  process.exit(1);
}

fs.mkdirSync(tmpDir, { recursive: true });

const pyScript = `
import os, pickle, zlib, sys

rpa_path = sys.argv[1]
out_dir = sys.argv[2]

with open(rpa_path, "rb") as f:
    header = f.readline().decode("utf-8", errors="ignore").strip().split()
    offset = int(header[1], 16)
    key = int(header[2], 16)
    f.seek(offset)
    index = pickle.loads(zlib.decompress(f.read()))

    targets = {
        "tl/Chinese/fonts/京華老宋体GB.ttf": "kinghwa.ttf",
        "tl/Chinese/fonts/博雅宋_Cour_Final.ttf": "boya_cour.ttf",
    }
    for src, dst_name in targets.items():
        if src not in index:
            raise RuntimeError(f"Missing {src} in RPA")
        dst = os.path.join(out_dir, dst_name)
        with open(dst, "wb") as out:
            for item in index[src]:
                o = item[0] ^ key
                l = item[1] ^ key
                prefix = item[2] if len(item) > 2 else b""
                if prefix:
                    out.write(prefix)
                f.seek(o)
                out.write(f.read(l - len(prefix)))
        print(f"[extract] {src} -> {dst} ({os.path.getsize(dst)} bytes)")
`;

console.log("[fonts:split] Extracting TTF fonts from z_SC_Main.rpa...");
execFileSync("python", ["-c", pyScript, rpaPath, tmpDir], { stdio: "inherit" });

const jobs = [
  {
    input: path.join(tmpDir, "kinghwa.ttf"),
    outDir: path.join(rootDir, "public", "fonts", "kinghwa"),
    fontFamily: "ZatoKinghwa",
  },
  {
    input: path.join(tmpDir, "boya_cour.ttf"),
    outDir: path.join(rootDir, "public", "fonts", "boya-cour"),
    fontFamily: "ZatoBoyaCour",
  },
];

const cnFontSplitCli = path.join(
  rootDir,
  "node_modules",
  "cn-font-split",
  "dist",
  "cli.js"
);

for (const job of jobs) {
  fs.rmSync(job.outDir, { recursive: true, force: true });
  fs.mkdirSync(job.outDir, { recursive: true });
  console.log(`[fonts:split] Splitting ${job.fontFamily} -> ${job.outDir}`);
  execFileSync(
    process.execPath,
    [
      cnFontSplitCli,
      "run",
      "-i",
      job.input,
      "-o",
      job.outDir,
      "--css.fontFamily",
      job.fontFamily,
      "--css.fontDisplay",
      "swap",
      "--css.compress",
      "true",
      "--testHtml",
      "false",
      "--reporter",
      "false",
      "-c",
      "70000",
    ],
    { stdio: "inherit" }
  );
}

fs.rmSync(tmpDir, { recursive: true, force: true });
console.log("[fonts:split] Done! Temporary raw TTFs removed.");
