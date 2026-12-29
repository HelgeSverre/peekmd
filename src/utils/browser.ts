export function getBrowserCommand(
  url: string,
  platform: NodeJS.Platform = process.platform,
): string[] | null {
  switch (platform) {
    case "darwin":
      return ["open", url];
    case "win32":
      return ["cmd", "/c", "start", "", url];
    case "linux":
    case "freebsd":
    case "openbsd":
    case "sunos":
      return ["xdg-open", url];
    default:
      return null;
  }
}

export async function openBrowser(url: string): Promise<void> {
  const command = getBrowserCommand(url);
  if (!command) return;

  try {
    const proc = Bun.spawn(command, {
      stdout: "ignore",
      stderr: "ignore",
    });
    const exitCode = await proc.exited;
    if (exitCode !== 0) {
      throw new Error(`Browser command exited with code ${exitCode}`);
    }
  } catch {
    console.log(
      "[peekmd] Could not open browser automatically. Please open the URL manually.",
    );
  }
}
