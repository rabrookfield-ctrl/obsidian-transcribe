export function joinPath(...parts: string[]): string {
  const cleaned = parts
    .filter(Boolean)
    .map((p) => p.replace(/\\/g, "/"))
    .map((p, i) => (i === 0 ? p.replace(/\/+$/g, "") : p.replace(/^\/+|\/+$/g, "")))
    .filter((p) => p.length > 0);
  return cleaned.join("/");
}

export function safeIsoTimestampForFilename(d = new Date()): string {
  // Example: 2026-03-04T19-23-00Z
  const iso = d.toISOString(); // 2026-03-04T19:23:00.000Z
  return iso
    .replace(/\.\d{3}Z$/, "Z")
    .replace(/:/g, "-");
}

export function ensureTrailingSlash(path: string): string {
  if (!path) return "";
  return path.endsWith("/") ? path : path + "/";
}

export function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  if (idx <= 0) return fileName;
  return fileName.slice(0, idx);
}

export function formatTimer(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export async function ensureFolderExists(app: any, folderPath: string): Promise<void> {
  const normalized = folderPath.replace(/\\/g, "/").replace(/^\/+/g, "").replace(/\/+$/g, "");
  if (!normalized) return;

  const parts = normalized.split("/");
  let current = "";
  for (const p of parts) {
    current = current ? `${current}/${p}` : p;
    const existing = app.vault.getAbstractFileByPath(current);
    if (!existing) {
      try {
        await app.vault.createFolder(current);
      } catch {
        // If created concurrently or already exists, ignore.
      }
    }
  }
}

export function copyToClipboard(text: string): Promise<void> {
  return navigator.clipboard.writeText(text);
}