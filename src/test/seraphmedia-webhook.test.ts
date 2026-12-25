import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CHANNEL, isBroadcastId, isMediaUrl, isTestTitle, verifySignature } from "../../supabase/functions/_shared/seraphmedia";
import { LIVE_CHANNEL } from "@/lib/seraphmedia";

const SECRET = "not-a-real-secret";
const NOW = 1_797_000_000_000;
const sign = (body: string, t = NOW / 1000, secret = SECRET) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${body}`).digest("hex")}`;

describe("verifySignature", () => {
  it("accepts a message signed with our secret", async () => {
    expect(await verifySignature(sign("{}"), "{}", SECRET, NOW)).toBe(true);
  });

  it("refuses a changed body, another secret, an old message or no signature", async () => {
    expect(await verifySignature(sign("{}"), "{ }", SECRET, NOW)).toBe(false);
    expect(await verifySignature(sign("{}", NOW / 1000, "other"), "{}", SECRET, NOW)).toBe(false);
    expect(await verifySignature(sign("{}", NOW / 1000 - 301), "{}", SECRET, NOW)).toBe(false);
    expect(await verifySignature(null, "{}", SECRET, NOW)).toBe(false);
    expect(await verifySignature("t=1,v1=zz", "{}", SECRET, NOW)).toBe(false);
    expect(await verifySignature(sign("{}"), "{}", "", NOW)).toBe(false);
  });
});

describe("what we act on", () => {
  it("knows a test from a sermon about tests", () => {
    for (const title of ["TESTING", "test", " Test 2 "]) expect(isTestTitle(title)).toBe(true);
    for (const title of ["The Test of Faith", "Testimony night", "", null]) expect(isTestTitle(title)).toBe(false);
  });

  it("copies only from Seraphmedia's media server", () => {
    expect(isMediaUrl("https://media.seraphmedia.com.ng/audio/live/x.mp3")).toBe(true);
    for (const url of ["http://media.seraphmedia.com.ng/x", "https://media.seraphmedia.com.ng.evil.test/x", "https://localhost/x", null]) {
      expect(isMediaUrl(url)).toBe(false);
    }
  });

  it("takes only plain ids, which become file names", () => {
    expect(isBroadcastId("b4396a01-6b8b-4c31-b470-6d3788386161")).toBe(true);
    expect(isBroadcastId("../../materials")).toBe(false);
  });

  it("listens to the channel the Live page shows", () => {
    expect(CHANNEL).toBe(LIVE_CHANNEL);
  });
});
