import hljs from "highlight.js";
import { type MarkdownIt } from "markdown-it";

export function highlightCode(code: string, language: string): string {
  if (language && hljs.getLanguage(language)) {
    try {
      return hljs.highlight(code, { language, ignoreIllegals: true }).value;
    } catch {
      return "";
    }
  }
  return "";
}

export function createHighlightPlugin(md: MarkdownIt): void {
  md.options.highlight = highlightCode;
}
