import { describe, expect, it } from "vitest";
import { copyReplay, type CopyState } from "../../supabase/functions/_shared/replay-copy";

/** A source that serves ranges and an R2 that assembles parts, 4 bytes at a time. */
const setup = (text = "0123456789") => {
  const world = { text, etag: '"v1"', parts: new Map<number, string>(), object: null as string | null, uploads: 0, saved: null as CopyState | null };
  const source = async (_url: string, init?: RequestInit) => {
    const [from, to] = (init!.headers as Record<string, string>).Range.match(/\d+/g)!.map(Number);
    return new Response(world.text.slice(from, to + 1), {
      status: 206,
      headers: { etag: world.etag, "content-range": `bytes ${from}-${to}/${world.text.length}` },
    });
  };
  const r2 = async (url: string, init?: RequestInit) => {
    const query = new URL(url).searchParams;
    if (init?.method === "HEAD") {
      return new Response(null, world.object === null ? { status: 404 } : { headers: { "content-length": String(world.object.length) } });
    }
    if (init?.method === "PUT") {
      const n = Number(query.get("partNumber"));
      world.parts.set(n, new TextDecoder().decode(init.body as ArrayBuffer));
      return new Response(null, { headers: { etag: `"p${n}"` } });
    }
    if (init?.method === "DELETE") { world.parts.clear(); return new Response(null, { status: 204 }); }
    if (query.has("uploads")) { world.uploads++; return new Response("<UploadId>up/1</UploadId>"); }
    world.object = [...world.parts].sort((a, b) => a[0] - b[0]).map(([, v]) => v).join("");
    return new Response("<ok/>");
  };
  const run = (outOfTime = () => false) =>
    copyReplay({
      sourceUrl: "https://source.test/a.mp3", targetUrl: "https://r2.test/a.mp3", state: world.saved,
      source, r2, save: async (s) => { world.saved = s; }, outOfTime, partSize: 4,
    });
  return { world, run };
};

describe("copyReplay", () => {
  it("copies the whole file", async () => {
    const { world, run } = setup();
    expect(await run()).toBe(10);
    expect(world.object).toBe("0123456789");
  });

  it("handles a file that is an exact number of parts", async () => {
    const { world, run } = setup("01234567");
    expect(await run()).toBe(8);
    expect(world.parts.size).toBe(2);
  });

  it("stops when out of time and carries on from there", async () => {
    const { world, run } = setup();
    let checks = 0;
    expect(await run(() => ++checks > 2)).toBeNull();
    expect(world.saved?.parts).toHaveLength(2);
    expect(world.object).toBeNull();
    expect(await run()).toBe(10);
    expect(world.object).toBe("0123456789");
    expect(world.uploads).toBe(1);
  });

  it("starts again if the replay changed part-way", async () => {
    const { world, run } = setup();
    let checks = 0;
    await run(() => ++checks > 1);
    world.text = "abcdefghij";
    world.etag = '"v2"';
    await expect(run()).rejects.toThrow(/changed/);
    expect(world.saved).toBeNull();
    expect(await run()).toBe(10);
    expect(world.object).toBe("abcdefghij");
  });
});
