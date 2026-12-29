import { test, expect, describe } from "bun:test";
import { escapeHtml, serializeJsonForScript } from "../../src/utils/html.ts";
import { getHtml, type TemplateData } from "../../src/template/html.ts";

function makeTemplateData(overrides: Partial<TemplateData> = {}): TemplateData {
  return {
    filename: "README.md",
    content: "<p>Hello</p>",
    rawContent: "# Hello",
    fileTree: "<table></table>",
    repoName: "peekmd",
    dirPath: "",
    description: "A test description.",
    topics: '<a href="#" class="topic-tag">markdown</a>',
    ...overrides,
  };
}

describe("escapeHtml", () => {
  test("escapes all HTML special characters", () => {
    expect(escapeHtml(`<a href="x" title='y'>a & b</a>`)).toBe(
      "&lt;a href=&quot;x&quot; title=&#39;y&#39;&gt;a &amp; b&lt;/a&gt;",
    );
  });

  test("returns safe text unchanged", () => {
    expect(escapeHtml("README.md - peekmd")).toBe("README.md - peekmd");
  });
});

describe("serializeJsonForScript", () => {
  test("escapes </script> tags while remaining valid JSON", () => {
    const payload = "```html\n<script>alert('xss')</script>\n```";
    const serialized = serializeJsonForScript(payload);

    expect(serialized).not.toContain("</script>");
    expect(serialized).not.toContain("<script>");
    expect(JSON.parse(serialized)).toBe(payload);
  });

  test("escapes JS line separators U+2028 and U+2029", () => {
    const payload = "line1\u2028line2\u2029line3";
    const serialized = serializeJsonForScript(payload);

    expect(serialized).not.toContain("\u2028");
    expect(serialized).not.toContain("\u2029");
    expect(JSON.parse(serialized)).toBe(payload);
  });
});

describe("getHtml", () => {
  test("escapes dynamic metadata fields", () => {
    const html = getHtml(
      makeTemplateData({
        filename: '<script>bad</script>.md',
        repoName: 'my&"repo"',
        dirPath: "docs/<unsafe>",
        description: "Use <T> & 'quotes'",
      }),
    );

    expect(html).toContain(
      "<title>&lt;script&gt;bad&lt;/script&gt;.md - my&amp;&quot;repo&quot;</title>",
    );
    expect(html).toContain("docs/&lt;unsafe&gt;");
    expect(html).toContain("<p>Use &lt;T&gt; &amp; &#39;quotes&#39;</p>");
    expect(html).not.toContain("<script>bad</script>");
  });

  test("safely embeds rawContent containing </script>", () => {
    const raw = "# Example\n\n```html\n<script>alert(1)</script>\n```";
    const html = getHtml(makeTemplateData({ rawContent: raw }));

    const match = html.match(
      /<script id="raw-content" type="application\/json">([\s\S]*?)<\/script>/,
    );
    expect(match?.[1]).toBeDefined();
    expect(match![1]).not.toContain("</script>");
    expect(JSON.parse(match![1]!)).toBe(raw);
  });

  test("omits Mermaid CDN script when document has no mermaid diagrams", () => {
    const html = getHtml(makeTemplateData({ content: "<p>Plain doc</p>" }));
    expect(html).not.toContain("mermaid.esm.min.mjs");
  });

  test("includes Mermaid CDN script when document contains mermaid blocks", () => {
    const html = getHtml(
      makeTemplateData({ content: '<pre class="mermaid">graph TD; A-->B;</pre>' }),
    );
    expect(html).toContain("mermaid.esm.min.mjs");
    expect(html).toContain("data-mermaid-src");
  });

  test("includes color-scheme meta, head theme init, and accessible buttons", () => {
    const html = getHtml(makeTemplateData());

    expect(html).toContain('<meta name="color-scheme" content="light dark">');
    expect(html).toContain('aria-label="Toggle dark mode"');
    expect(html).toContain('type="button" class="dark-toggle"');
    expect(html).toContain('type="button" class="btn-icon" id="copyBtn"');
    expect(html).toContain('role="status" aria-live="polite"');
  });
});
