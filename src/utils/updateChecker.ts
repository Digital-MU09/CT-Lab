export const APP_VERSION = '1.0.1';
export const GITHUB_REPO_URL = 'https://github.com/Digital-MU09/CT-Lab';
const GITHUB_RELEASES_API =
  'https://api.github.com/repos/Digital-MU09/CT-Lab/releases/latest';
const IGNORED_VERSION_KEY = 'ctlab_ignored_update_version';

export interface UpdateInfo {
  version: string;
  url: string;
  notes: string;
}

function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map(Number);
  const pb = b.replace(/^v/i, '').split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return 1;
    if (na < nb) return -1;
  }
  return 0;
}

export function getIgnoredUpdateVersion(): string | null {
  try {
    return localStorage.getItem(IGNORED_VERSION_KEY);
  } catch {
    return null;
  }
}

export function setIgnoredUpdateVersion(version: string): void {
  try {
    localStorage.setItem(IGNORED_VERSION_KEY, version);
  } catch {
    // Ignore storage errors
  }
}

export async function checkForUpdates(): Promise<UpdateInfo | null> {
  try {
    const res = await fetch(GITHUB_RELEASES_API, {
      headers: { Accept: 'application/vnd.github+json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      tag_name?: string;
      html_url?: string;
      body?: string;
      assets?: { name?: string; browser_download_url?: string }[];
    };
    const tag = (data.tag_name ?? '').trim();
    if (!tag || compareSemver(tag, APP_VERSION) <= 0) {
      return null;
    }

    const exeAsset = data.assets?.find((a) =>
      a.name?.toLowerCase().endsWith('.exe')
    );

    return {
      version: tag.replace(/^v/i, ''),
      url: exeAsset?.browser_download_url ?? data.html_url ?? GITHUB_REPO_URL,
      notes: (data.body ?? '').trim(),
    };
  } catch {
    return null;
  }
}

export async function openExternalUrl(url: string): Promise<void> {
  const win = window as Window & {
    __TAURI_INTERNALS__?: {
      invoke?: (cmd: string, args?: Record<string, unknown>) => Promise<unknown>;
    };
  };
  if (win.__TAURI_INTERNALS__?.invoke) {
    await win.__TAURI_INTERNALS__.invoke('open_external_url', { url });
  } else {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
