import {
  type MarkdownIt,
  type RendererRule,
  type Token,
  type Env,
} from "markdown-it";
import { escapeHtml } from "../../utils/html.ts";

const MERMAID_INFO = "mermaid";

export function createMermaidPlugin(md: MarkdownIt): void {
  const defaultFence: RendererRule =
    md.renderer.rules.fence ??
    ((tokens, idx, options, _env, self) =>
      self.renderToken(tokens, idx, options));

  md.renderer.rules.fence = (
    tokens: Token[],
    idx: number,
    options,
    env: Env | undefined,
    self,
  ) => {
    const token = tokens[idx];
    if (!token) return "";

    const info = token.info.trim().split(/\s+/)[0]?.toLowerCase();

    if (info === MERMAID_INFO) {
      const code = escapeHtml(token.content.trim());
      return `<pre class="mermaid">${code}</pre>\n`;
    }

    return defaultFence(tokens, idx, options, env, self);
  };
}
