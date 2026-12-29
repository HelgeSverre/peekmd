import type { Server } from "bun";
import { getHtml, type TemplateData } from "../template/html.ts";
import {
  isAssetRequest,
  extractAssetPath,
  serveAsset,
  rewriteAssetUrls,
} from "./assets.ts";
import {
  renderMarkdown,
  extractDescription,
  extractTopics,
} from "../markdown/parser.ts";
import { getFileTree, renderFileTree } from "../utils/file-tree.ts";
import { escapeHtml } from "../utils/html.ts";

export interface RouteContext {
  filename: string;
  getContent: () => string;
  repoName: string;
  dirPath: string;
  markdownDir: string;
  server?: Server<unknown> | null;
  onClose: () => void;
  onPing: () => void;
}

interface CachedRender {
  content: string;
  renderedContent: string;
  description: string;
}

const renderCache = new WeakMap<RouteContext, CachedRender>();

export async function handleRequest(
  request: Request,
  context: RouteContext,
): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;

  // Asset proxy route
  if (isAssetRequest(pathname)) {
    const assetPath = extractAssetPath(pathname);
    if (assetPath === null) {
      return new Response("Invalid asset path", { status: 400 });
    }
    const response = await serveAsset(assetPath, context.markdownDir);
    return response || new Response("Not found", { status: 404 });
  }

  // Close endpoint
  if (pathname === "/close") {
    context.onClose();
    return new Response("ok");
  }

  // Ping endpoint (keep alive on refresh)
  if (pathname === "/ping") {
    context.onPing();
    return new Response("ok");
  }

  // Main page
  if (pathname === "/") {
    return new Response(renderPage(context), {
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  return new Response("Not found", { status: 404 });
}

function getRenderedMarkdown(context: RouteContext, content: string): CachedRender {
  const cached = renderCache.get(context);
  if (cached && cached.content === content) {
    return cached;
  }

  const rendered = renderMarkdown(content);
  const renderedContent = rewriteAssetUrls(rendered, context.markdownDir);
  const description = extractDescription(content);
  const entry: CachedRender = { content, renderedContent, description };
  renderCache.set(context, entry);
  return entry;
}

function renderPage(context: RouteContext): string {
  const content = context.getContent();
  const { renderedContent, description } = getRenderedMarkdown(context, content);
  const fileTree = renderFileTree(getFileTree(context.markdownDir, 1));
  const topics = extractTopics(context.repoName)
    .map((t) => `<a href="#" class="topic-tag">${escapeHtml(t)}</a>`)
    .join("");

  const templateData: TemplateData = {
    filename: context.filename,
    content: renderedContent,
    rawContent: content,
    fileTree,
    repoName: context.repoName,
    dirPath: context.dirPath,
    description,
    topics,
  };

  return getHtml(templateData);
}
