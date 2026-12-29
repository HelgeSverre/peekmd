import {
  chromium,
  type Browser,
  type Page,
  type BrowserContext,
} from "playwright";

export interface ScreenshotOptions {
  url: string;
  selector?: string;
  darkMode?: boolean;
  waitForMermaid?: boolean;
  viewport?: { width: number; height: number };
}

let browser: Browser | null = null;

export async function getBrowser(): Promise<Browser> {
  if (!browser) {
    browser = await chromium.launch({ headless: true });
  }
  return browser;
}

export async function closeBrowser(): Promise<void> {
  if (browser) {
    await browser.close();
    browser = null;
  }
}

export async function captureScreenshot(
  options: ScreenshotOptions,
): Promise<Buffer> {
  const {
    url,
    selector = '[data-testid="markdown-body"]',
    darkMode = false,
    waitForMermaid = true,
    viewport = { width: 1280, height: 800 },
  } = options;

  const browser = await getBrowser();
  const context: BrowserContext = await browser.newContext({
    viewport,
    colorScheme: darkMode ? "dark" : "light",
  });

  const page: Page = await context.newPage();

  try {
    await page.goto(url, { waitUntil: "networkidle" });

    // Confirm dark mode state matches colorScheme preference without toggling it off
    await page.waitForFunction(
      (expectedDark) =>
        document.documentElement.classList.contains("dark") === expectedDark,
      darkMode,
      { timeout: 2000 },
    );

    // Wait for Mermaid diagrams to render
    if (waitForMermaid) {
      await waitForMermaidDiagrams(page);
    }

    // Wait for fonts to load
    await waitForFonts(page);

    // Find the target element
    const element = page.locator(selector).first();
    await element.waitFor({ state: "visible", timeout: 5000 });

    // Capture screenshot of the element
    const screenshot = await element.screenshot({
      type: "png",
    });

    return Buffer.from(screenshot);
  } finally {
    await context.close();
  }
}

async function waitForMermaidDiagrams(
  page: Page,
  timeout: number = 10000,
): Promise<void> {
  try {
    const mermaidContainers = page.locator(
      ".mermaid, pre.mermaid, [data-mermaid]",
    );
    const count = await mermaidContainers.count();

    if (count === 0) {
      return;
    }

    await page.waitForFunction(
      () => {
        const containers = document.querySelectorAll(
          ".mermaid, pre.mermaid, [data-mermaid]",
        );
        if (containers.length === 0) return true;

        return Array.from(containers).every(
          (container) => container.querySelector("svg") !== null,
        );
      },
      { timeout },
    );

    // Fail loudly if Mermaid rendered a syntax error diagram
    const hasMermaidError = await page.evaluate(() => {
      const containers = document.querySelectorAll(".mermaid, pre.mermaid");
      return Array.from(containers).some(
        (c) =>
          c.querySelector('svg[aria-roledescription="error"]') !== null ||
          (c.textContent ?? "").includes("Syntax error in text"),
      );
    });
    if (hasMermaidError) {
      throw new Error("Mermaid diagram failed to render (syntax error)");
    }

    await page.waitForTimeout(200);
  } catch (err) {
    if (err instanceof Error && err.message.includes("Mermaid diagram failed")) {
      throw err;
    }
    console.warn("Timeout waiting for Mermaid diagrams to render");
  }
}

async function waitForFonts(page: Page, timeout: number = 5000): Promise<void> {
  try {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(100);
  } catch {
    console.warn("Timeout waiting for fonts to load");
  }
}

export async function captureGistScreenshot(
  gistUrl: string,
  darkMode: boolean = false,
): Promise<Buffer> {
  const browser = await getBrowser();
  const context: BrowserContext = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: darkMode ? "dark" : "light",
  });

  const page: Page = await context.newPage();

  try {
    await page.goto(gistUrl, { waitUntil: "networkidle" });

    const element = page.locator(".markdown-body").first();
    await element.waitFor({ state: "visible", timeout: 10000 });

    await waitForFonts(page);
    await page.waitForTimeout(500);

    const screenshot = await element.screenshot({
      type: "png",
    });

    return Buffer.from(screenshot);
  } finally {
    await context.close();
  }
}
