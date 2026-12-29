import { test, expect, describe, beforeEach, afterEach } from "bun:test";
import { mkdtempSync, rmSync, writeFileSync } from "fs";
import { join } from "path";
import { tmpdir } from "os";
import { createServer, type ServerState } from "../../src/server/index.ts";

describe("createServer integration", () => {
  let tempDir: string;
  let mdFile: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "peekmd-server-"));
    mdFile = join(tempDir, "README.md");
    writeFileSync(mdFile, "# Initial Heading\n\nInitial paragraph.");
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  test("serves rendered markdown and live-reloads over WebSocket on file edit", async () => {
    const state: ServerState = { server: null, isOpen: true };
    const { port, stop } = await createServer(
      {
        port: 0,
        filePath: mdFile,
        filename: "README.md",
        content: "# Initial Heading\n\nInitial paragraph.",
        repoName: "demo",
        dirPath: "",
        markdownDir: tempDir,
        autoClose: false,
      },
      state,
    );

    try {
      const initialRes = await fetch(`http://localhost:${port}/`);
      expect(initialRes.status).toBe(200);
      expect(await initialRes.text()).toContain("Initial Heading");

      // Non-upgrade GET /ws returns 400
      const wsHttpRes = await fetch(`http://localhost:${port}/ws`);
      expect(wsHttpRes.status).toBe(400);

      // Connect WebSocket client
      const messages: string[] = [];
      const ws = new WebSocket(`ws://localhost:${port}/ws`);
      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => resolve();
        ws.onerror = (e) => reject(e);
      });
      ws.onmessage = (event) => {
        messages.push(String(event.data));
      };

      // Edit file on disk and expect a "reload" message
      writeFileSync(mdFile, "# Updated Heading\n\nUpdated paragraph.");

      const deadline = Date.now() + 2000;
      while (messages.length === 0 && Date.now() < deadline) {
        await Bun.sleep(25);
      }
      expect(messages).toEqual(["reload"]);

      const updatedHtml = await (await fetch(`http://localhost:${port}/`)).text();
      expect(updatedHtml).toContain("Updated Heading");

      // Rewriting identical content should not trigger another reload
      writeFileSync(mdFile, "# Updated Heading\n\nUpdated paragraph.");
      await Bun.sleep(250);
      expect(messages).toEqual(["reload"]);

      ws.close();
    } finally {
      stop();
      stop(); // idempotent
    }
  });

  test("auto-closes after /close when no clients remain, unless cancelled by /ping", async () => {
    const state: ServerState = { server: null, isOpen: true };
    const { port, stop } = await createServer(
      {
        port: 0,
        filePath: mdFile,
        filename: "README.md",
        content: "# Test",
        repoName: "demo",
        dirPath: "",
        markdownDir: tempDir,
        autoClose: true,
        closeDelayMs: 80,
      },
      state,
    );

    try {
      // Trigger /close then cancel with /ping before delay expires
      await fetch(`http://localhost:${port}/close`);
      await Bun.sleep(20);
      await fetch(`http://localhost:${port}/ping`);
      await Bun.sleep(100);
      expect(state.server).not.toBeNull();

      // Now close without ping -> server should stop cleanly
      await fetch(`http://localhost:${port}/close`);
      await Bun.sleep(150);
      expect(state.server).toBeNull();
    } finally {
      stop();
    }
  });

  test("does not auto-close while another WebSocket tab is still connected", async () => {
    const state: ServerState = { server: null, isOpen: true };
    const { port, stop } = await createServer(
      {
        port: 0,
        filePath: mdFile,
        filename: "README.md",
        content: "# Test",
        repoName: "demo",
        dirPath: "",
        markdownDir: tempDir,
        autoClose: true,
        closeDelayMs: 60,
      },
      state,
    );

    const ws = new WebSocket(`ws://localhost:${port}/ws`);
    try {
      await new Promise<void>((resolve, reject) => {
        ws.onopen = () => resolve();
        ws.onerror = (e) => reject(e);
      });

      await fetch(`http://localhost:${port}/close`);
      await Bun.sleep(120);
      expect(state.server).not.toBeNull();
    } finally {
      ws.close();
      stop();
    }
  });

  test("respects autoClose: false", async () => {
    const state: ServerState = { server: null, isOpen: true };
    const { port, stop } = await createServer(
      {
        port: 0,
        filePath: mdFile,
        filename: "README.md",
        content: "# Test",
        repoName: "demo",
        dirPath: "",
        markdownDir: tempDir,
        autoClose: false,
        closeDelayMs: 50,
      },
      state,
    );

    try {
      await fetch(`http://localhost:${port}/close`);
      await Bun.sleep(100);
      expect(state.server).not.toBeNull();
    } finally {
      stop();
    }
  });
});
