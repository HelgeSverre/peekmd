import { test, expect, describe } from "bun:test";
import { getBrowserCommand } from "../../src/utils/browser.ts";

describe("getBrowserCommand", () => {
  test("returns open command on macOS", () => {
    expect(getBrowserCommand("http://localhost:3456", "darwin")).toEqual([
      "open",
      "http://localhost:3456",
    ]);
  });

  test("returns cmd start command on Windows", () => {
    expect(getBrowserCommand("http://localhost:3456", "win32")).toEqual([
      "cmd",
      "/c",
      "start",
      "",
      "http://localhost:3456",
    ]);
  });

  test("returns xdg-open on Linux and BSDs", () => {
    expect(getBrowserCommand("http://localhost:3456", "linux")).toEqual([
      "xdg-open",
      "http://localhost:3456",
    ]);
    expect(getBrowserCommand("http://localhost:3456", "freebsd")).toEqual([
      "xdg-open",
      "http://localhost:3456",
    ]);
  });

  test("returns null on unsupported platforms", () => {
    expect(getBrowserCommand("http://localhost:3456", "aix")).toBeNull();
    expect(getBrowserCommand("http://localhost:3456", "haiku")).toBeNull();
  });
});
