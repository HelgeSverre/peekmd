import { watch, type FSWatcher } from "fs";
import { basename, dirname } from "path";

/**
 * Watches a file for changes and calls `onChange` (debounced).
 *
 * Watches the parent directory rather than the file itself, so it keeps
 * working across atomic saves (editors write a temp file + rename, which
 * replaces the inode and breaks `fs.watch` on the file).
 */
export function watchFile(
  filePath: string,
  onChange: () => void,
  debounceMs = 150,
): () => void {
  const targetName = basename(filePath);
  let watcher: FSWatcher;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let closed = false;

  const schedule = () => {
    if (closed) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (!closed) onChange();
    }, debounceMs);
  };

  try {
    watcher = watch(dirname(filePath), (_event, filename) => {
      if (!filename || filename === targetName) {
        schedule();
      }
    });
  } catch {
    // Directory unwatchable (e.g. deleted) - fall back to watching the file
    try {
      watcher = watch(filePath, () => schedule());
    } catch {
      return () => {};
    }
  }

  watcher.on("error", () => {
    // Ignore transient OS watcher errors (e.g. unmounted/removed directory)
  });

  return () => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    watcher.close();
  };
}
