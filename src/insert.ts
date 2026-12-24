import { App, MarkdownView, Notice, TFile } from "obsidian";
import { ObsidianTranscribeSettings } from "./settings";
import { ensureFolderExists, ensureTrailingSlash, joinPath, safeIsoTimestampForFilename } from "./utils";

export interface InsertTarget {
  file: TFile;
  mode: "cursor" | "append";
}

function getActiveMarkdownView(app: App): MarkdownView | null {
  return app.workspace.getActiveViewOfType(MarkdownView) ?? null;
}

function buildTranscriptNoteName(app: App): string {
  const m = (window as any).moment ? (window as any).moment() : null;
  if (m) {
    const ts = m.format("YYYY-MM-DD HH-mm");
    return `Transcription - ${ts}`;
  }
  return `Transcription - ${safeIsoTimestampForFilename(new Date())}`;
}

export async function resolveInsertTarget(app: App, settings: ObsidianTranscribeSettings): Promise<InsertTarget> {
  const view = getActiveMarkdownView(app);
  if (view?.file) {
    return { file: view.file, mode: settings.outputMode };
  }

  // No active note, create one in transcripts folder.
  const folder = ensureTrailingSlash(settings.transcriptsFolder || "Transcripts/");
  await ensureFolderExists(app, folder);

  const base = buildTranscriptNoteName(app).replace(/[\\/:*?"<>|]/g, "-");
  let path = joinPath(folder, `${base}.md`);
  let attempt = 0;
  while (app.vault.getAbstractFileByPath(path)) {
    attempt++;
    path = joinPath(folder, `${base} (${attempt}).md`);
  }

  const file = await app.vault.create(path, "");
  // Open it
  await app.workspace.getLeaf(true).openFile(file);

  return { file, mode: "append" };
}

export function buildInsertBlock(params: {
  settings: ObsidianTranscribeSettings;
  audioPath: string;
  refinedText: string;
}): string {
  const { settings, audioPath, refinedText } = params;
  const m = (window as any).moment ? (window as any).moment() : null;
  const tsLine = m ? m.format(settings.timestampFormat) : new Date().toISOString();

  return `${tsLine}\n\n![[${audioPath}]]\n\n${refinedText}\n\n`;
}

export async function insertIntoNote(params: {
  app: App;
  target: InsertTarget;
  block: string;
}): Promise<void> {
  const { app, target, block } = params;

  // Prefer using editor if the file is active, else append to file.
  const view = app.workspace.getActiveViewOfType(MarkdownView);
  if (view?.file?.path === target.file.path && view.editor) {
    if (target.mode === "cursor") {
      view.editor.replaceSelection(block);
    } else {
      const lastLine = view.editor.lastLine();
      const lastCh = view.editor.getLine(lastLine).length;
      const prefix = view.editor.getValue().endsWith("\n") ? "" : "\n";
      view.editor.replaceRange(prefix + block, { line: lastLine, ch: lastCh });
    }
    return;
  }

  // Not active, append via vault
  const existing = await app.vault.read(target.file);
  const next = existing + (existing.endsWith("\n") ? "" : "\n") + block;
  await app.vault.modify(target.file, next);
  new Notice("Inserted transcript.");
}