import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const ITERATIONS = 600_000;

async function main() {
  const rl = readline.createInterface({ input, output });
  try {
    console.log("\n=== JUNJUN // ARCHIVE 线上密码登录配置向导 ===");
    console.log(
      "说明：输入你自定义的线上管理密码与仓库写入 PAT 后，将使用 PBKDF2-SHA256 (60万次) + AES-256-GCM 加密写入 public/auth-vault.json。\n"
    );

    const owner = (await rl.question("GitHub 用户名 (默认 junjunccc): ")).trim() || "junjunccc";
    const repo = (await rl.question("GitHub 仓库名 (默认 junjun-blog): ")).trim() || "junjun-blog";
    if (!repo) {
      console.error("错误：仓库名不能为空。");
      process.exit(1);
    }
    const branch = (await rl.question("分支名 (默认 main): ")).trim() || "main";
    const token = (await rl.question("GitHub Fine-grained PAT (仅勾选该仓库 Contents Read&Write): ")).trim();
    if (!token) {
      console.error("错误：PAT 不能为空。");
      process.exit(1);
    }
    const password = (await rl.question("设置你的线上登录密码 (建议 >= 10 位字母+数字/符号): ")).trim();
    if (password.length < 6) {
      console.error("错误：密码长度至少 6 位。");
      process.exit(1);
    }
    const confirm = (await rl.question("再次确认密码: ")).trim();
    if (confirm !== password) {
      console.error("错误：两次输入的密码不一致。");
      process.exit(1);
    }

    const salt = crypto.randomBytes(16);
    const iv = crypto.randomBytes(12);
    const key = crypto.pbkdf2Sync(password, salt, ITERATIONS, 32, "sha256");

    const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
    const plaintext = Buffer.from(JSON.stringify({ token }), "utf8");
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const authTag = cipher.getAuthTag();
    const combined = Buffer.concat([encrypted, authTag]);

    const vault = {
      version: 1,
      algorithm: "AES-256-GCM",
      kdf: "PBKDF2-SHA256",
      iterations: ITERATIONS,
      salt: salt.toString("base64"),
      iv: iv.toString("base64"),
      ciphertext: combined.toString("base64"),
      owner,
      repo,
      branch,
      updatedAt: new Date().toISOString(),
    };

    const dest = path.join(process.cwd(), "public", "auth-vault.json");
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, JSON.stringify(vault, null, 2) + "\n", "utf8");

    console.log(`\n[OK] 加密登录金库已生成：${dest}`);
    console.log("现在执行 git push 推送到 GitHub 后，在线上点 // LOGIN 只需输入你刚才设置的密码即可编辑博客！");
  } finally {
    rl.close();
  }
}

void main();
