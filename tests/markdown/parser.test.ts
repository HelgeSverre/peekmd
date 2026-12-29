import { test, expect, describe } from "bun:test";
import {
  renderMarkdown,
  extractDescription,
  extractTopics,
} from "../../src/markdown/parser.ts";

describe("renderMarkdown", () => {
  test("renders basic markdown", () => {
    const input = "# Hello World\n\nThis is a paragraph.";
    const output = renderMarkdown(input);

    expect(output).toContain("<h1");
    expect(output).toContain("Hello World");
    expect(output).toContain("<p>This is a paragraph.</p>");
  });

  test("renders code blocks with syntax highlighting", () => {
    const input = "```javascript\nconst x = 1;\n```";
    const output = renderMarkdown(input);

    expect(output).toContain("<pre>");
    expect(output).toContain("<code");
    expect(output).toContain("hljs");
  });

  test("renders lists", () => {
    const input = "- Item 1\n- Item 2\n- Item 3";
    const output = renderMarkdown(input);

    expect(output).toContain("<ul>");
    expect(output).toContain("<li>");
    expect(output).toContain("Item 1");
  });

  test("renders tables", () => {
    const input = "| A | B |\n|---|---|\n| 1 | 2 |";
    const output = renderMarkdown(input);

    expect(output).toContain("<table>");
    expect(output).toContain("<th>");
    expect(output).toContain("<td>");
  });

  test("renders links", () => {
    const input = "[Example](https://example.com)";
    const output = renderMarkdown(input);

    expect(output).toContain('<a href="https://example.com"');
    expect(output).toContain("Example");
  });

  test("renders inline code", () => {
    const input = "Use `const` for constants.";
    const output = renderMarkdown(input);

    expect(output).toContain("<code>");
    expect(output).toContain("const");
  });

  test("renders strikethrough", () => {
    const input = "This is ~~deleted~~ text.";
    const output = renderMarkdown(input);

    expect(output).toContain("<s>");
    expect(output).toContain("deleted");
    expect(output).toContain("</s>");
  });

  test("renders footnotes", () => {
    const input = "Here is a footnote[^1].\n\n[^1]: This is the footnote.";
    const output = renderMarkdown(input);

    expect(output).toContain("footnote");
    expect(output).toContain("sup");
  });

  test("renders autolinks", () => {
    const input = "Visit https://example.com for more.";
    const output = renderMarkdown(input);

    expect(output).toContain('href="https://example.com"');
  });

  test("respects custom parser options", () => {
    const rawHtml = "<div>Raw</div>";
    expect(renderMarkdown(rawHtml, { html: false })).toContain(
      "&lt;div&gt;Raw&lt;/div&gt;",
    );
    expect(renderMarkdown(rawHtml)).toContain("<div>Raw</div>");
  });
});

describe("extractDescription", () => {
  test("extracts first paragraph after heading", () => {
    const input = "# Title\n\nThis is the description.\n\nMore content.";
    const description = extractDescription(input);

    expect(description).toBe("This is the description.");
  });

  test("returns default when no description found", () => {
    const input = "# Title\n\n- List item\n- Another item";
    const description = extractDescription(input);

    expect(description).toBe("No description provided.");
  });

  test("strips markdown links", () => {
    const input =
      "# Title\n\nCheck out [this link](https://example.com) for more.";
    const description = extractDescription(input);

    expect(description).toContain("this link");
    expect(description).not.toContain("https://example.com");
  });

  test("skips images and finds text paragraph", () => {
    const input =
      "# Title\n\n![Badge](https://img.shields.io/badge.svg)\n\nActual description here.";
    const description = extractDescription(input);

    expect(description).toBe("Actual description here.");
  });

  test("removes inline images from description", () => {
    const input =
      "# Title\n\nA systems language with ![Rust](https://rust-lang.org) inside.";
    const description = extractDescription(input);

    expect(description).toBe("A systems language with inside.");
    expect(description).not.toContain("https://rust-lang.org");
  });

  test("skips lines starting with images", () => {
    const input =
      "# Title\n\n![Badge](https://example.com)\n\nReal description.";
    const description = extractDescription(input);

    expect(description).toBe("Real description.");
  });

  test("skips blockquotes", () => {
    const input = "# Title\n\n> This is a quote\n\nActual description.";
    const description = extractDescription(input);

    expect(description).toBe("Actual description.");
  });

  test("skips tables", () => {
    const input =
      "# Title\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\nDescription text.";
    const description = extractDescription(input);

    expect(description).toBe("Description text.");
  });

  test("strips formatting from description", () => {
    const input =
      "# Title\n\nThis is **bold**, __also bold__, *italic*, _also italic_, ~~old~~, and `code`.";
    const description = extractDescription(input);

    expect(description).toBe(
      "This is bold, also bold, italic, also italic, old, and code.",
    );
  });

  test("skips fenced code blocks after heading", () => {
    const input =
      "# Title\n\n```bash\necho not-a-description\n```\n\nReal description.";
    expect(extractDescription(input)).toBe("Real description.");
  });

  test("skips YAML frontmatter", () => {
    const input =
      "---\ntitle: My Doc\nauthor: Alice\n---\n\n# Heading\n\nActual body description.";
    expect(extractDescription(input)).toBe("Actual body description.");
  });

  test("supports paragraphs starting with bold text", () => {
    const input = "# Title\n\n**peekmd** previews markdown files locally.";
    expect(extractDescription(input)).toBe(
      "peekmd previews markdown files locally.",
    );
  });

  test("falls back to first paragraph when document has no heading", () => {
    const input = "A quick note without a heading.";
    expect(extractDescription(input)).toBe("A quick note without a heading.");
  });
});

describe("extractTopics", () => {
  test("includes markdown tag and derives tags from repo name", () => {
    const topics = extractTopics("my-awesome-repo");

    expect(topics).toContain("markdown");
    expect(topics).toContain("awesome");
    expect(topics).toContain("repo");
  });

  test("normalizes repo names with separators", () => {
    const topics = extractTopics("Foo_Bar.dev");

    expect(topics).toContain("foo");
    expect(topics).toContain("bar");
  });

  test("caps topics at 5 unique tags", () => {
    const topics = extractTopics("alpha-beta-gamma-delta-epsilon-zeta");
    expect(topics.length).toBe(5);
    expect(topics[0]).toBe("markdown");
  });
});
