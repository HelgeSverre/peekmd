import { resolve, dirname } from "path";
import { createServer, type ServerState } from "../../../src/server/index.ts";
import {
  getDirName,
  getRelativePath,
  getFilename,
} from "../../../src/utils/paths.ts";

export interface TestServer {
  url: string;
  port: number;
  stop: () => void;
}

export async function startTestServer(
  markdownPath: string,
  port?: number,
): Promise<TestServer> {
  const filePath = resolve(markdownPath);
  const content = await Bun.file(filePath).text();
  const filename = getFilename(filePath);
  const repoName = getDirName(filePath);
  const dirPath = getRelativePath(filePath) || "";
  const markdownDir = dirname(filePath);

  const state: ServerState = { server: null, isOpen: true };

  const { port: boundPort, stop } = await createServer(
    {
      port: port ?? 0,
      filePath,
      filename,
      content,
      repoName,
      dirPath,
      markdownDir,
      autoClose: false,
    },
    state,
  );

  const url = `http://localhost:${boundPort}`;

  await waitForServer(url);

  return {
    url,
    port: boundPort,
    stop,
  };
}

async function waitForServer(
  url: string,
  timeout: number = 5000,
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return;
      }
    } catch {
      // Server not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Server at ${url} did not become ready within ${timeout}ms`);
}
