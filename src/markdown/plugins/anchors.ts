import { type MarkdownIt, type StateCore, type Token } from "markdown-it";

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/<[^>]*>/g, "")
    .replace(/[^\w\s-]/g, "")
    .replace(/\s+/g, "-");
}

const ANCHOR_ICON = `<svg class="octicon" aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><path d="m7.775 3.275 1.25-1.25a3.5 3.5 0 1 1 4.95 4.95l-2.5 2.5a3.5 3.5 0 0 1-4.95 0 .751.751 0 0 1 .018-1.042.751.751 0 0 1 1.042-.018 1.998 1.998 0 0 0 2.83 0l2.5-2.5a2.002 2.002 0 0 0-2.83-2.83l-1.25 1.25a.751.751 0 0 1-1.042-.018.751.751 0 0 1-.018-1.042Zm-4.69 9.64a1.998 1.998 0 0 0 2.83 0l1.25-1.25a.751.751 0 0 1 1.042.018.751.751 0 0 1 .018 1.042l-1.25 1.25a3.5 3.5 0 1 1-4.95-4.95l2.5-2.5a3.5 3.5 0 0 1 4.95 0 .751.751 0 0 1-.018 1.042.751.751 0 0 1-1.042.018 1.998 1.998 0 0 0-2.83 0l-2.5 2.5a1.998 1.998 0 0 0 0 2.83Z"></path></svg>`;

function addAnchor(
  state: StateCore,
  token: Token,
  inlineToken: Token,
  seenSlugs: Map<string, number>,
): void {
  const text = getHeadingText(inlineToken.children ?? []);
  const baseSlug = slugify(text);
  if (!baseSlug) return;

  let slug = baseSlug;
  let count = seenSlugs.get(baseSlug) ?? 0;
  if (count > 0) {
    while (seenSlugs.has(`${baseSlug}-${count}`)) {
      count++;
    }
    slug = `${baseSlug}-${count}`;
  }
  seenSlugs.set(baseSlug, count + 1);
  seenSlugs.set(slug, Math.max(seenSlugs.get(slug) ?? 0, 1));

  token.attrSet("id", slug);

  if (inlineToken.children && inlineToken.children.length > 0) {
    const anchorToken = new state.Token("html_inline", "", 0);
    anchorToken.content = `<a class="anchor" aria-hidden="true" tabindex="-1" href="#${slug}">${ANCHOR_ICON}</a>`;
    inlineToken.children.unshift(anchorToken);
  }
}

export function createAnchorsPlugin(md: MarkdownIt): void {
  md.core.ruler.push("github_anchors", (state: StateCore) => {
    const seenSlugs = new Map<string, number>();

    for (let i = 0; i < state.tokens.length; i++) {
      const token = state.tokens[i];
      if (token?.type !== "heading_open") continue;

      const inlineToken = state.tokens[i + 1];
      if (inlineToken?.type === "inline") {
        addAnchor(state, token, inlineToken, seenSlugs);
      }
    }
  });
}

function getHeadingText(tokens: Token[]): string {
  return tokens
    .map((t) => {
      if (t.type === "text" || t.type === "code_inline") return t.content;
      if (t.type === "softbreak") return " ";
      return "";
    })
    .join("");
}
