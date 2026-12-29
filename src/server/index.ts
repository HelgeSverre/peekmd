import type { Server, ServerWebSocket } from "bun";
import getPort from "get-port";
import { handleRequest, type RouteContext } from "./routes.ts";
import { watchFile } from "../utils/watcher.ts";

export interface ServerOptions {
  port?: number;
  filePath: string;
  filename: string;
  content: string;
  repoName: string;
  dirPath: string;
  markdownDir: string;
  autoClose?: boolean;
  closeDelayMs?: number;
}

export interface ServerState {
  server: Server<unknown> | null;
  isOpen: boolean;
}

export interface CreateServerResult {
  server: Server<unknown>;
  port: number;
  stop: () => void;
}

type Client = ServerWebSocket<unknown>;

export async function createServer(
  options: ServerOptions,
  state: ServerState,
): Promise<CreateServerResult> {
  const preferredPort = options.port ?? 3456;
  const listenPort =
    preferredPort === 0 ? 0 : await getPort({ port: preferredPort });

  if (preferredPort !== 0 && listenPort !== preferredPort) {
    console.log(`Port ${preferredPort} in use, using ${listenPort} instead.`);
  }

  let content = options.content;
  const clients = new Set<Client>();
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;

  const autoClose = options.autoClose ?? true;
  const closeDelayMs = options.closeDelayMs ?? 1000;

  let unwatch = () => {};
  let activeServer: Server<unknown> | null = null;

  const stop = () => {
    if (stopped) return;
    stopped = true;
    clearTimeout(closeTimer);
    unwatch();
    activeServer?.stop(true);
    activeServer = null;
    state.server = null;
  };

  const context: RouteContext = {
    filename: options.filename,
    getContent: () => content,
    repoName: options.repoName,
    dirPath: options.dirPath,
    markdownDir: options.markdownDir,
    onClose: () => {
      if (!autoClose) return;
      state.isOpen = false;
      clearTimeout(closeTimer);
      closeTimer = setTimeout(() => {
        if (!state.isOpen && clients.size === 0) {
          stop();
        }
      }, closeDelayMs);
    },
    onPing: () => {
      state.isOpen = true;
      clearTimeout(closeTimer);
    },
  };

  const broadcastReload = () => {
    for (const client of clients) {
      try {
        client.send("reload");
      } catch {
        clients.delete(client);
      }
    }
  };

  const reloadFromDisk = async () => {
    if (stopped) return;
    try {
      const nextContent = await Bun.file(options.filePath).text();
      if (nextContent === content) return;
      content = nextContent;
      broadcastReload();
    } catch {
      // File temporarily unreadable (mid-save) - ignore, next event will retry
    }
  };

  unwatch = watchFile(options.filePath, reloadFromDisk);

  const server = Bun.serve({
    port: listenPort,
    fetch: (request, srv) => {
      const url = new URL(request.url);

      if (url.pathname === "/ws") {
        if (srv.upgrade(request)) return;
        return new Response("Upgrade failed", { status: 400 });
      }

      return handleRequest(request, context);
    },
    websocket: {
      open: (ws) => {
        clients.add(ws);
        state.isOpen = true;
        clearTimeout(closeTimer);
      },
      close: (ws) => {
        clients.delete(ws);
      },
      message: () => {},
    },
    development: false,
  });

  activeServer = server;
  state.server = server;

  return {
    server,
    port: server.port ?? listenPort,
    stop,
  };
}
