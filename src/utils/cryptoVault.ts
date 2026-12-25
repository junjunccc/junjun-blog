import type { AuthVaultFile } from "../types/blog";

const DEFAULT_ITERATIONS = 600_000;

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64.replace(/\s+/g, ""));
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(
  password: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const keyMaterial = await globalThis.crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );

  return globalThis.crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: salt as BufferSource,
      iterations,
      hash: "SHA-256",
    },
    keyMaterial,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptAuthVault(params: {
  password: string;
  token: string;
  owner: string;
  repo: string;
  branch: string;
  iterations?: number;
}): Promise<AuthVaultFile> {
  const iterations = params.iterations ?? DEFAULT_ITERATIONS;
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(params.password, salt, iterations);

  const plaintext = new TextEncoder().encode(
    JSON.stringify({ token: params.token.trim() })
  );

  const encrypted = await globalThis.crypto.subtle.encrypt(
    { name: "AES-GCM", iv: iv as BufferSource },
    key,
    plaintext
  );

  return {
    version: 1,
    algorithm: "AES-256-GCM",
    kdf: "PBKDF2-SHA256",
    iterations,
    salt: bytesToBase64(salt),
    iv: bytesToBase64(iv),
    ciphertext: bytesToBase64(new Uint8Array(encrypted)),
    owner: params.owner.trim(),
    repo: params.repo.trim(),
    branch: params.branch.trim() || "main",
    updatedAt: new Date().toISOString(),
  };
}

export async function decryptAuthVault(
  vault: AuthVaultFile,
  password: string
): Promise<{ token: string; owner: string; repo: string; branch: string }> {
  try {
    const salt = base64ToBytes(vault.salt);
    const iv = base64ToBytes(vault.iv);
    const ciphertext = base64ToBytes(vault.ciphertext);
    const key = await deriveAesKey(password, salt, vault.iterations);

    const decrypted = await globalThis.crypto.subtle.decrypt(
      { name: "AES-GCM", iv: iv as BufferSource },
      key,
      ciphertext as BufferSource
    );

    const parsed = JSON.parse(new TextDecoder().decode(decrypted)) as {
      token?: string;
    };
    if (!parsed.token) {
      throw new Error("金库数据损坏");
    }
    return {
      token: parsed.token,
      owner: vault.owner,
      repo: vault.repo,
      branch: vault.branch || "main",
    };
  } catch {
    throw new Error("密码错误，请重试。");
  }
}
