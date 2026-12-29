import MarkdownIt from "markdown-it";
import { type MarkdownIt as MarkdownItType } from "markdown-it";
import footnotePlugin from "markdown-it-footnote";
import { createHighlightPlugin } from "./plugins/highlight.ts";
import { createAnchorsPlugin } from "./plugins/anchors.ts";
import { createMermaidPlugin } from "./plugins/mermaid.ts";
import { createTaskListPlugin } from "./plugins/tasks.ts";
import { processAlerts } from "./plugins/alerts.ts";

export interface ParserOptions {
  html?: boolean;
  linkify?: boolean;
  typographer?: boolean;
}

let defaultParser: MarkdownItType | null = null;

export function createParser(options: ParserOptions = {}): MarkdownItType {
  const md = new MarkdownIt({
    html: options.html ?? true,
    linkify: options.linkify ?? true,
    typographer: options.typographer ?? false,
    breaks: false,
  });

  md.use(createHighlightPlugin);
  md.use(createMermaidPlugin);
  md.use(createTaskListPlugin);
  md.use(footnotePlugin);
  md.use(createAnchorsPlugin);

  return md;
}

export function renderMarkdown(
  content: string,
  options?: ParserOptions,
): string {
  const parser = options
    ? createParser(options)
    : (defaultParser ??= createParser());
  const html = parser.render(content);
  return processAlerts(html);
}

function cleanDescriptionLine(trimmed: string): string {
  return trimmed
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, "") // Remove images
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // Convert links to text
    .replace(/\*\*([^*]+)\*\*/g, "$1") // Remove **bold**
    .replace(/__([^_]+)__/g, "$1") // Remove __bold__
    .replace(/\*([^*]+)\*/g, "$1") // Remove *italic*
    .replace(/(^|[^\w])_([^_]+)_(?=[^\w]|$)/g, "$1$2") // Remove _italic_
    .replace(/~~([^~]+)~~/g, "$1") // Remove ~~strikethrough~~
    .replace(/`([^`]+)`/g, "$1") // Remove inline code
    .replace(/\s+/g, " ") // Normalize whitespace
    .trim();
}

function isSkippableLine(trimmed: string): boolean {
  return (
    !trimmed ||
    /^[-*+]\s/.test(trimmed) || // Unordered lists
    /^(?:[-*_]\s*){3,}$/.test(trimmed) || // Horizontal rules
    trimmed.startsWith("!") || // Images
    trimmed.startsWith("|") || // Tables
    trimmed.startsWith(">") || // Blockquotes
    trimmed.startsWith("[!") || // Badge links / alerts
    /^\d+\.\s/.test(trimmed) || // Ordered lists
    /^</.test(trimmed) || // HTML tags
    /^\[.*\]:/.test(trimmed) // Reference links
  );
}

export function extractDescription(content: string): string {
  const lines = content.split(/\r?\n/);
  let foundHeading = false;
  let fallbackParagraph: string | null = null;
  let fenceChar = "";
  let fenceLen = 0;
  let i = 0;

  // Skip YAML frontmatter at top of document
  if (lines[0]?.trim() === "---") {
    for (let j = 1; j < lines.length; j++) {
      const t = lines[j]?.trim();
      if (t === "---" || t === "...") {
        i = j + 1;
        break;
      }
    }
  }

  for (; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();

    // Track fenced code blocks (``` or ~~~)
    const fenceMatch = trimmed.match(/^(`{3,}|~{3,})/);
    if (fenceMatch?.[1]) {
      const char = fenceMatch[1][0]!;
      const len = fenceMatch[1].length;
      if (!fenceChar) {
        fenceChar = char;
        fenceLen = len;
        continue;
      }
      if (char === fenceChar && len >= fenceLen && trimmed === fenceMatch[1]) {
        fenceChar = "";
        fenceLen = 0;
        continue;
      }
    }
    if (fenceChar) continue;

    if (trimmed.startsWith("#")) {
      foundHeading = true;
      continue;
    }

    if (isSkippableLine(trimmed)) {
      continue;
    }

    const description = cleanDescriptionLine(trimmed);
    if (!description) continue;

    if (foundHeading) {
      return description;
    }
    if (fallbackParagraph === null) {
      fallbackParagraph = description;
    }
  }

  return fallbackParagraph ?? "No description provided.";
}

/**
 * Derive topic tags from the repo name (dash/underscore separated words),
 * falling back to generic markdown-related tags when nothing usable is found.
 */
export function extractTopics(repoName: string): string[] {
  const words = repoName
    .toLowerCase()
    .split(/[-_/\s.]+/)
    .filter((w) => w.length >= 3);

  const tags = new Set(["markdown", ...words]);
  return [...tags].slice(0, 5);
}
