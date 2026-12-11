import { describe, expect, it } from "vitest";
import { detectBrowser, detectExtensions, jitteredDelayMs } from "@/lib/exam-precheck";

describe("detectBrowser", () => {
  it("reads Chrome, Edge, Firefox and Safari", () => {
    expect(detectBrowser("Mozilla/5.0 (X11) AppleWebKit/537.36 Chrome/158.0.0.0 Safari/537.36")).toMatchObject({ name: "Chrome", version: 158, supported: true, outdated: false });
    expect(detectBrowser("Mozilla/5.0 Chrome/120.0 Safari/537.36 Edg/120.0")).toMatchObject({ name: "Edge", version: 120 });
    expect(detectBrowser("Mozilla/5.0 Gecko/20100101 Firefox/100.0")).toMatchObject({ name: "Firefox", outdated: true });
    expect(detectBrowser("Mozilla/5.0 (iPhone) AppleWebKit Version/17.2 Mobile Safari/604.1")).toMatchObject({ name: "Safari", version: 17 });
  });
  it("flags unknown browsers as unsupported", () => {
    expect(detectBrowser("SomethingElse/1.0").supported).toBe(false);
  });
});

describe("jitteredDelayMs", () => {
  it("stays within ±40% and never under 10s", () => {
    expect(jitteredDelayMs(30, () => 0)).toBe(18_000);
    expect(jitteredDelayMs(30, () => 1)).toBe(42_000);
    expect(jitteredDelayMs(5, () => 0)).toBe(10_000);
  });
});

describe("detectExtensions", () => {
  it("finds injected helper elements and ignores a clean page", () => {
    const root = document.createElement("div");
    expect(detectExtensions(root)).toEqual([]);
    root.innerHTML = '<div id="monica-content-root"></div><grammarly-desktop-integration></grammarly-desktop-integration>';
    expect(detectExtensions(root)).toEqual(["Grammarly", "Monica AI"]);
  });
});
