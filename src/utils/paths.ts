import {
  basename,
  dirname,
  extname,
  isAbsolute,
  relative,
  resolve,
  sep,
} from "path";
import { existsSync, realpathSync, statSync } from "fs";

export function getDirName(filePath: string): string {
  return basename(dirname(filePath)) || "peekmd";
}

/**
 * Path of the markdown file's directory, relative to the current working
 * directory (GitHub-style repo-relative path). Empty string when the file
 * lives at the cwd root.
 */
export function getRelativePath(filePath: string): string {
  const dir = relative(process.cwd(), dirname(filePath));
  return dir === "." || dir === ".." || dir.startsWith(`..${sep}`) ? "" : dir;
}

export function getFilename(filePath: string): string {
  return basename(filePath) || filePath;
}

export function isMarkdownFile(filePath: string): boolean {
  const ext = extname(filePath).toLowerCase();
  return ext === ".md" || ext === ".markdown" || ext === ".mdown";
}

const CONTENT_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".txt": "text/plain",
  ".md": "text/markdown",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".avif": "image/avif",
  ".bmp": "image/bmp",
  ".ico": "image/x-icon",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".pdf": "application/pdf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ttf": "font/ttf",
  ".eot": "application/vnd.ms-fontobject",
};

export function getContentType(filePath: string): string {
  const ext = extname(filePath).toLowerCase();
  return CONTENT_TYPES[ext] || "application/octet-stream";
}

function safeRealpath(p: string): string {
  try {
    return realpathSync(p);
  } catch {
    return resolve(p);
  }
}

function isWithinDir(targetPath: string, baseDir: string): boolean {
  const rel = relative(baseDir, targetPath);
  return (
    rel !== "" &&
    rel !== ".." &&
    !rel.startsWith(`..${sep}`) &&
    !isAbsolute(rel)
  );
}

function isValidAssetPath(
  candidatePath: string,
  allowedBaseDirs: string[],
): boolean {
  if (!existsSync(candidatePath)) {
    return false;
  }

  let realCandidate: string;
  try {
    if (!statSync(candidatePath).isFile()) {
      return false;
    }
    realCandidate = realpathSync(candidatePath);
  } catch {
    return false;
  }

  return allowedBaseDirs.some((baseDir) => isWithinDir(realCandidate, baseDir));
}

export function resolveAssetPath(
  assetPath: string,
  markdownDir: string,
  cwd: string = process.cwd(),
): string | null {
  if (!assetPath || assetPath.includes("\0")) {
    return null;
  }

  const allowedBaseDirs = [safeRealpath(markdownDir), safeRealpath(cwd)];

  // Handle absolute paths (direct path within allowed dirs, or repo-root-relative)
  if (isAbsolute(assetPath)) {
    const resolvedAbsolute = resolve(assetPath);
    if (isValidAssetPath(resolvedAbsolute, allowedBaseDirs)) {
      return resolvedAbsolute;
    }

    const stripped = assetPath.replace(/^[/\\]+/, "");
    if (stripped) {
      const relativeToCwd = resolve(cwd, stripped);
      if (isValidAssetPath(relativeToCwd, allowedBaseDirs)) {
        return relativeToCwd;
      }
    }
    return null;
  }

  // Resolution order:
  // 1. Relative to markdown file directory
  const relativeToMd = resolve(markdownDir, assetPath);
  if (isValidAssetPath(relativeToMd, allowedBaseDirs)) {
    return relativeToMd;
  }

  // 2. Relative to CWD
  const relativeToCwd = resolve(cwd, assetPath);
  if (isValidAssetPath(relativeToCwd, allowedBaseDirs)) {
    return relativeToCwd;
  }

  return null;
}
