import { test, expect, describe } from "bun:test";
import {
  processAlerts,
  ALERT_ICONS,
  isAlertType,
} from "../../src/markdown/plugins/alerts.ts";
import { renderMarkdown } from "../../src/markdown/parser.ts";

describe("processAlerts", () => {
  test("converts NOTE blockquote to alert", () => {
    const input = "<blockquote><p>[!NOTE]\nThis is a note.</p></blockquote>";
    const output = processAlerts(input);

    expect(output).toContain('class="markdown-alert markdown-alert-note"');
    expect(output).toContain('class="markdown-alert-title"');
    expect(output).toContain("Note");
    expect(output).toContain("This is a note.");
  });

  test("converts TIP blockquote to alert", () => {
    const input = "<blockquote><p>[!TIP]\nThis is a tip.</p></blockquote>";
    const output = processAlerts(input);

    expect(output).toContain('class="markdown-alert markdown-alert-tip"');
    expect(output).toContain("Tip");
  });

  test("converts IMPORTANT blockquote to alert", () => {
    const input =
      "<blockquote><p>[!IMPORTANT]\nThis is important.</p></blockquote>";
    const output = processAlerts(input);

    expect(output).toContain('class="markdown-alert markdown-alert-important"');
    expect(output).toContain("Important");
  });

  test("converts WARNING blockquote to alert", () => {
    const input =
      "<blockquote><p>[!WARNING]\nThis is a warning.</p></blockquote>";
    const output = processAlerts(input);

    expect(output).toContain('class="markdown-alert markdown-alert-warning"');
    expect(output).toContain("Warning");
  });

  test("converts CAUTION blockquote to alert", () => {
    const input =
      "<blockquote><p>[!CAUTION]\nThis is caution.</p></blockquote>";
    const output = processAlerts(input);

    expect(output).toContain('class="markdown-alert markdown-alert-caution"');
    expect(output).toContain("Caution");
  });

  test("leaves regular blockquotes unchanged", () => {
    const input = "<blockquote><p>This is a regular quote.</p></blockquote>";
    const output = processAlerts(input);

    expect(output).toBe(input);
  });

  test("handles case-insensitive alert types with capitalized title", () => {
    const input = "<blockquote><p>[!note]\nLowercase note.</p></blockquote>";
    const output = processAlerts(input);

    expect(output).toContain('class="markdown-alert markdown-alert-note"');
    expect(output).toContain(`${ALERT_ICONS.note}Note</p>`);
  });

  test("avoids empty paragraph when alert header is on its own paragraph", () => {
    const output = renderMarkdown("> [!TIP]\n>\n> First paragraph.\n>\n> Second paragraph.");

    expect(output).toContain('class="markdown-alert markdown-alert-tip"');
    expect(output).not.toContain("<p></p>");
    expect(output).toContain("<p>First paragraph.</p>");
    expect(output).toContain("<p>Second paragraph.</p>");
  });

  test("preserves nested blockquotes inside alerts", () => {
    const output = renderMarkdown("> [!NOTE]\n> Outer text\n>\n> > Nested quote");

    expect(output).toContain('class="markdown-alert markdown-alert-note"');
    expect(output).toContain("<blockquote>\n<p>Nested quote</p>\n</blockquote>");
    expect(output).not.toMatch(/<\/div>\s*<\/blockquote>/);
  });

  test("converts alerts nested inside regular blockquotes", () => {
    const input =
      "<blockquote><p>Outer</p><blockquote><p>[!WARNING]\nInner warning.</p></blockquote></blockquote>";
    const output = processAlerts(input);

    expect(output).toContain("<blockquote><p>Outer</p>");
    expect(output).toContain('class="markdown-alert markdown-alert-warning"');
    expect(output).toContain("Inner warning.");
  });

  test("does not transform blockquotes inside pre blocks", () => {
    const input = "<pre><blockquote><p>[!NOTE]\nLiteral</p></blockquote></pre>";
    const output = processAlerts(input);

    expect(output).toBe(input);
  });
});

describe("ALERT_ICONS", () => {
  test("has all alert type icons", () => {
    expect(ALERT_ICONS.note).toBeDefined();
    expect(ALERT_ICONS.tip).toBeDefined();
    expect(ALERT_ICONS.important).toBeDefined();
    expect(ALERT_ICONS.warning).toBeDefined();
    expect(ALERT_ICONS.caution).toBeDefined();
  });

  test("icons are SVG elements", () => {
    expect(ALERT_ICONS.note).toContain("<svg");
    expect(ALERT_ICONS.note).toContain("</svg>");
  });
});

describe("isAlertType", () => {
  test("returns true for valid alert types", () => {
    expect(isAlertType("note")).toBe(true);
    expect(isAlertType("tip")).toBe(true);
    expect(isAlertType("important")).toBe(true);
    expect(isAlertType("warning")).toBe(true);
    expect(isAlertType("caution")).toBe(true);
  });

  test("returns false for invalid types", () => {
    expect(isAlertType("error")).toBe(false);
    expect(isAlertType("info")).toBe(false);
    expect(isAlertType("")).toBe(false);
  });
});
