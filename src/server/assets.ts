import { resolveAssetPath, getContentType } from "../utils/paths.ts";

const ASSETS_PREFIX = "/__assets__/";

export function isAssetRequest(pathname: string): boolean {
  return pathname.startsWith(ASSETS_PREFIX);
}

export function extractAssetPath(pathname: string): string | null {
  try {
    return decodeURIComponent(pathname.slice(ASSETS_PREFIX.length));
  } catch {
    return null;
  }
}

export async function serveAsset(
  assetPath: string,
  markdownDir: string,
): Promise<Response | null> {
  const resolvedPath = resolveAssetPath(assetPath, markdownDir);

  if (!resolvedPath) {
    return new Response("Asset not found", { status: 404 });
  }

  try {
    const file = Bun.file(resolvedPath);
    const exists = await file.exists();

    if (!exists) {
      return new Response("Asset not found", { status: 404 });
    }

    const contentType = getContentType(resolvedPath);

    return new Response(file, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return new Response("Error serving asset", { status: 500 });
  }
}

export function rewriteAssetUrls(html: string, _markdownDir?: string): string {
  // Rewrite relative image src attributes to use the asset proxy.
  // Preserves query strings and fragments (e.g. #gh-dark-mode-only).
  return html.replace(
    /(<img\b[^>]*\ssrc=)(?:"(?!https?:\/\/|data:|blob:|\/\/)([^"]+)"|'(?!https?:\/\/|data:|blob:|\/\/)([^']+)')/gi,
    (match, prefix: string, doubleSrc?: string, singleSrc?: string) => {
      const quote = doubleSrc !== undefined ? '"' : "'";
      const src = doubleSrc ?? singleSrc ?? "";
      if (!src || src.startsWith(ASSETS_PREFIX)) {
        return match;
      }

      const suffixIdx = src.search(/[?#]/);
      const pathPart = suffixIdx === -1 ? src : src.slice(0, suffixIdx);
      const tailPart = suffixIdx === -1 ? "" : src.slice(suffixIdx);
      if (!pathPart) {
        return match;
      }

      return `${prefix}${quote}${ASSETS_PREFIX}${encodeURIComponent(pathPart)}${tailPart}${quote}`;
    },
  );
}
