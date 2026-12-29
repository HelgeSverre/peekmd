import { test, expect, describe } from "bun:test";
import { highlightCode } from "../../src/markdown/plugins/highlight.ts";
import { renderMarkdown } from "../../src/markdown/parser.ts";

describe("highlightCode", () => {
  test("highlights known languages", () => {
    const js = highlightCode("const x = 1;", "javascript");
    expect(js).toContain("hljs-keyword");
    expect(js).toContain("const");

    const py = highlightCode("def foo():\n    return 42", "python");
    expect(py).toContain("hljs-keyword");
    expect(py).toContain("hljs-title");
  });

  test("returns empty string for unlabeled code blocks", () => {
    expect(highlightCode("plain text\nno language", "")).toBe("");
  });

  test("returns empty string for unknown languages", () => {
    expect(highlightCode("some text", "nonexistent-lang-xyz")).toBe("");
  });

  test("plain fenced code blocks are escaped without syntax highlighting", () => {
    const output = renderMarkdown("```\n<script>alert(1)</script>\n```");
    expect(output).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(output).not.toContain("<script>");
    expect(output).not.toContain("hljs-");
  });
});

describe("mermaid plugin", () => {
  test("renders mermaid fences as pre.mermaid", () => {
    const output = renderMarkdown("```mermaid\ngraph TD\n  A --> B\n```");
    expect(output).toContain('<pre class="mermaid">');
    expect(output).toContain("graph TD");
    expect(output).toContain("A --&gt; B");
  });

  test("matches mermaid language case-insensitively and with extra info", () => {
    const output = renderMarkdown("```MERMAID title=flow\ngraph LR\n  X-->Y\n```");
    expect(output).toContain('<pre class="mermaid">');
  });

  test("escapes HTML special characters inside mermaid blocks", () => {
    const output = renderMarkdown(
      '```mermaid\ngraph TD\n  A["List<String> & </pre><script>alert(1)</script>"]\n```',
    );
    expect(output).toContain("&lt;String&gt;");
    expect(output).toContain("&amp;");
    expect(output).toContain("&lt;/pre&gt;&lt;script&gt;");
    expect(output).not.toContain("<script>");
  });

  test("does not affect non-mermaid fences", () => {
    const output = renderMarkdown("```ts\nconst a = 1;\n```");
    expect(output).not.toContain('class="mermaid"');
    expect(output).toContain("language-ts");
  });
});

describe("task list plugin", () => {
  test("renders checked and unchecked task items", () => {
    const output = renderMarkdown("- [x] Done\n- [X] Also done\n- [ ] Todo");

    expect(output).toContain('class="contains-task-list"');
    expect(output).toContain('class="task-list-item"');
    expect(output).toContain(
      '<input type="checkbox" class="task-list-item-checkbox" checked disabled>Done',
    );
    expect(output).toContain(
      '<input type="checkbox" class="task-list-item-checkbox" checked disabled>Also done',
    );
    expect(output).toContain(
      '<input type="checkbox" class="task-list-item-checkbox" disabled>Todo',
    );
  });

  test("handles nested task lists", () => {
    const output = renderMarkdown("- [ ] Parent\n  - [x] Child done\n  - [ ] Child todo");

    expect(output.match(/class="contains-task-list"/g)?.length).toBe(2);
    expect(output.match(/task-list-item-checkbox/g)?.length).toBe(3);
  });

  test("supports task items in ordered lists", () => {
    const output = renderMarkdown("1. [x] First\n2. [ ] Second");

    expect(output).toContain('<ol class="contains-task-list">');
    expect(output).toContain('class="task-list-item"');
  });

  test("requires whitespace or end of text after checkbox marker", () => {
    const output = renderMarkdown("- [x]not-a-task\n- [ ]also-not");

    expect(output).not.toContain("task-list-item-checkbox");
    expect(output).not.toContain("contains-task-list");
  });

  test("does not convert checkbox inside nested blockquote of a list item", () => {
    const output = renderMarkdown("- > [ ] quoted checkbox");

    expect(output).not.toContain("task-list-item-checkbox");
    expect(output).not.toContain("contains-task-list");
  });

  test("leaves regular bullet lists untouched", () => {
    const output = renderMarkdown("- Alpha\n- Beta");

    expect(output).not.toContain("contains-task-list");
    expect(output).not.toContain("task-list-item");
  });
});
