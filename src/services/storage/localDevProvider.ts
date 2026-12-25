import type {
  AuthVaultFile,
  BlogState,
  FriendLink,
  LocalGitStatus,
  Post,
  Section,
  UploadedAsset,
  Work,
} from "../../types/blog";
import type { BlogStorageProvider } from "./types";

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `请求失败 (${res.status})`);
  }
  return data as T;
}

export class LocalDevProvider implements BlogStorageProvider {
  readonly mode = "local" as const;
  readonly canWrite = true;

  async loadState(): Promise<BlogState> {
    return requestJson<BlogState>("/__local_cms/state");
  }

  async saveSections(_previous: Section[], next: Section[]): Promise<Section[]> {
    const res = await requestJson<{ sections: Section[] }>("/__local_cms/sections", {
      method: "PUT",
      body: JSON.stringify({ sections: next }),
    });
    return res.sections;
  }

  async savePost(post: Post): Promise<Post> {
    const res = await requestJson<{ post: Post }>("/__local_cms/posts", {
      method: "PUT",
      body: JSON.stringify(post),
    });
    return res.post;
  }

  async deletePost(post: Post): Promise<void> {
    await requestJson<{ deleted: string }>(
      `/__local_cms/posts/${encodeURIComponent(post.fileName)}`,
      { method: "DELETE" }
    );
  }

  async saveWork(work: Work): Promise<Work> {
    const res = await requestJson<{ work: Work }>("/__local_cms/works", {
      method: "PUT",
      body: JSON.stringify(work),
    });
    return res.work;
  }

  async deleteWork(work: Work): Promise<void> {
    await requestJson<{ deleted: string }>(
      `/__local_cms/works/${encodeURIComponent(work.fileName)}`,
      { method: "DELETE" }
    );
  }

  async saveLinks(next: FriendLink[]): Promise<FriendLink[]> {
    const res = await requestJson<{ links: FriendLink[] }>("/__local_cms/links", {
      method: "PUT",
      body: JSON.stringify({ links: next }),
    });
    return res.links;
  }

  async uploadAsset(filename: string, base64: string): Promise<UploadedAsset> {
    return requestJson<UploadedAsset>("/__local_cms/assets", {
      method: "POST",
      body: JSON.stringify({ filename, base64 }),
    });
  }

  resolveAssetUrl(src: string): string {
    if (src.startsWith("content/assets/")) {
      return `/__local_cms/assets/${encodeURIComponent(
        src.slice("content/assets/".length)
      )}`;
    }
    return src;
  }
}

export async function fetchLocalGitStatus(): Promise<LocalGitStatus> {
  return requestJson<LocalGitStatus>("/__local_cms/git-status");
}

export async function pushLocalGitChanges(
  message?: string
): Promise<{ ok: boolean; committed: boolean; branch: string; status: LocalGitStatus }> {
  return requestJson("/__local_cms/git-push", {
    method: "POST",
    body: JSON.stringify({ message }),
  });
}

export async function pullLocalGitChanges(): Promise<{
  ok: boolean;
  output: string;
  branch: string;
  status: LocalGitStatus;
}> {
  return requestJson("/__local_cms/git-pull", {
    method: "POST",
    body: JSON.stringify({}),
  });
}

export async function writeLocalAuthVault(
  vault: AuthVaultFile
): Promise<{ ok: boolean; path: string }> {
  return requestJson("/__local_cms/auth-vault", {
    method: "POST",
    body: JSON.stringify(vault),
  });
}
