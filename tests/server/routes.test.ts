import { test, expect, describe } from "bun:test";
import { handleRequest, type RouteContext } from "../../src/server/routes.ts";
import { resolve } from "path";

function createMockContext(
  overrides: Partial<RouteContext> = {},
): RouteContext {
  return {
    filename: "test.md",
    getContent: () => "# Hello World\n\nThis is a test.",
    repoName: "test-repo",
    dirPath: "",
    markdownDir: resolve(__dirname, "../fixtures"),
    onClose: () => {},
    onPing: () => {},
    ...overrides,
  };
}

function createRequest(path: string): Request {
  return new Request(`http://localhost:3456${path}`);
}

describe("handleRequest", () => {
  describe("GET /", () => {
    test("returns HTML response", async () => {
      const context = createMockContext();
      const response = await handleRequest(createRequest("/"), context);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toBe(
        "text/html; charset=utf-8",
      );
    });

    test("renders markdown content", async () => {
      const context = createMockContext({
        getContent: () => "# My Title\n\nSome paragraph text.",
      });
      const response = await handleRequest(createRequest("/"), context);
      const html = await response.text();

      expect(html).toContain("My Title");
      expect(html).toContain("Some paragraph text");
    });

    test("includes repo name and filename in output", async () => {
      const context = createMockContext({
        repoName: "my-awesome-repo",
        filename: "README.md",
      });
      const response = await handleRequest(createRequest("/"), context);
      const html = await response.text();

      expect(html).toContain("my-awesome-repo");
      expect(html).toContain("README.md");
    });

    test("renders code blocks with syntax highlighting", async () => {
      const context = createMockContext({
        getContent: () => "```javascript\nconst x = 1;\n```",
      });
      const response = await handleRequest(createRequest("/"), context);
      const html = await response.text();

      expect(html).toContain("<pre>");
      expect(html).toContain("<code");
      expect(html).toContain("hljs");
    });

    test("reflects updated content when getContent changes", async () => {
      let current = "# Version 1";
      const context = createMockContext({ getContent: () => current });

      const html1 = await (await handleRequest(createRequest("/"), context)).text();
      expect(html1).toContain("Version 1");

      current = "# Version 2";
      const html2 = await (await handleRequest(createRequest("/"), context)).text();
      expect(html2).toContain("Version 2");
      expect(html2).not.toContain("Version 1");
    });

    test("escapes HTML in repoName, filename, and topics", async () => {
      const context = createMockContext({
        repoName: "<evil>&repo",
        filename: "bad<name>.md",
      });
      const html = await (await handleRequest(createRequest("/"), context)).text();

      expect(html).not.toContain("<evil>");
      expect(html).not.toContain("<name>");
      expect(html).toContain("&lt;evil&gt;&amp;repo");
    });
  });

  describe("GET /ping", () => {
    test("returns ok and invokes onPing", async () => {
      let pingCalled = false;
      const context = createMockContext({
        onPing: () => {
          pingCalled = true;
        },
      });

      const response = await handleRequest(createRequest("/ping"), context);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe("ok");
      expect(pingCalled).toBe(true);
    });
  });

  describe("GET /close", () => {
    test("returns ok response", async () => {
      const context = createMockContext();
      const response = await handleRequest(createRequest("/close"), context);

      expect(response.status).toBe(200);
      expect(await response.text()).toBe("ok");
    });

    test("calls onClose callback", async () => {
      let closeCalled = false;
      const context = createMockContext({
        onClose: () => {
          closeCalled = true;
        },
      });

      await handleRequest(createRequest("/close"), context);

      expect(closeCalled).toBe(true);
    });
  });

  describe("GET /__assets__/*", () => {
    test("returns 404 for non-existent asset", async () => {
      const context = createMockContext();
      const response = await handleRequest(
        createRequest("/__assets__/nonexistent.png"),
        context,
      );

      expect(response.status).toBe(404);
    });

    test("returns 400 for malformed URI encoding", async () => {
      const context = createMockContext();
      const response = await handleRequest(
        createRequest("/__assets__/%E0%A4%A"),
        context,
      );

      expect(response.status).toBe(400);
    });

    test("serves existing asset from markdown directory", async () => {
      const context = createMockContext({
        markdownDir: resolve(__dirname, "../fixtures"),
      });
      const response = await handleRequest(
        createRequest("/__assets__/basic.md"),
        context,
      );

      expect(response.status).toBe(200);
      expect(response.headers.get("Cache-Control")).toBe("no-cache");
      expect(await response.text()).toContain("Basic Markdown");
    });

    test("blocks directory traversal attempts", async () => {
      const context = createMockContext();
      const response = await handleRequest(
        createRequest("/__assets__/../../../etc/passwd"),
        context,
      );

      expect(response.status).toBe(404);
    });
  });

  describe("404 handling", () => {
    test("returns 404 for unknown routes", async () => {
      const context = createMockContext();

      const paths = ["/unknown", "/api/test", "/foo/bar"];
      for (const path of paths) {
        const response = await handleRequest(createRequest(path), context);
        expect(response.status).toBe(404);
        expect(await response.text()).toBe("Not found");
      }
    });
  });
});
