import { test, expect, describe } from "bun:test";
import { slugify } from "../../src/markdown/plugins/anchors.ts";
import { renderMarkdown } from "../../src/markdown/parser.ts";

describe("slugify", () => {
  test("converts to lowercase", () => {
    expect(slugify("Hello World")).toBe("hello-world");
  });

  test("replaces spaces with hyphens", () => {
    expect(slugify("hello world")).toBe("hello-world");
  });

  test("removes special characters", () => {
    expect(slugify("Hello! World?")).toBe("hello-world");
  });

  test("removes HTML tags", () => {
    expect(slugify("Hello <code>World</code>")).toBe("hello-world");
  });

  test("handles multiple spaces", () => {
    expect(slugify("hello   world")).toBe("hello-world");
  });

  test("trims whitespace", () => {
    expect(slugify("  hello world  ")).toBe("hello-world");
  });

  test("preserves hyphens", () => {
    expect(slugify("hello-world")).toBe("hello-world");
  });

  test("handles underscores", () => {
    expect(slugify("hello_world")).toBe("hello_world");
  });

  test("handles numbers", () => {
    expect(slugify("Version 2.0")).toBe("version-20");
  });

  test("handles empty string", () => {
    expect(slugify("")).toBe("");
  });

  test("handles only special characters", () => {
    expect(slugify("!@#$%")).toBe("");
  });
});

describe("anchors plugin", () => {
  test("adds id and accessible anchor link to headings", () => {
    const output = renderMarkdown("## Getting Started");

    expect(output).toContain('<h2 id="getting-started">');
    expect(output).toContain('href="#getting-started"');
    expect(output).toContain('aria-hidden="true"');
    expect(output).toContain('tabindex="-1"');
  });

  test("deduplicates repeated heading slugs", () => {
    const output = renderMarkdown("## Usage\n\n## Usage\n\n## Usage");

    expect(output).toContain('<h2 id="usage">');
    expect(output).toContain('<h2 id="usage-1">');
    expect(output).toContain('<h2 id="usage-2">');
  });

  test("avoids collisions with explicitly numbered headings", () => {
    const output = renderMarkdown("## Foo\n\n## Foo 1\n\n## Foo");

    expect(output).toContain('<h2 id="foo">');
    expect(output).toContain('<h2 id="foo-1">');
    expect(output).toContain('<h2 id="foo-2">');
  });

  test("resets slug deduplication across separate renderMarkdown calls", () => {
    const first = renderMarkdown("## Repeat");
    const second = renderMarkdown("## Repeat");

    expect(first).toContain('<h2 id="repeat">');
    expect(second).toContain('<h2 id="repeat">');
  });

  test("extracts heading text from inline code, emphasis, and links", () => {
    const output = renderMarkdown("## Using `peekmd` with **Bold** and [Links](https://example.com)");

    expect(output).toContain('<h2 id="using-peekmd-with-bold-and-links">');
  });

  test("skips anchor attributes when heading produces an empty slug", () => {
    const output = renderMarkdown("## !@#$%");

    expect(output).not.toContain('id=""');
    expect(output).not.toContain('href="#"');
  });
});
