/**
 * Copies one replay to R2 in parts, saving its place after each.
 *
 * A service can run for five hours (about 150 MB), which is too big to hold in
 * an edge function's memory and may be too slow for one run. So it is an S3
 * multipart upload of ranged reads: whatever a run does not finish, the next
 * one picks up. The network and the database are passed in, which is what lets
 * `src/test/replay-copy.test.ts` run it.
 */

/** R2 wants every part but the last to be the same size, and at least 5 MiB. */
export const PART_SIZE = 10 * 1024 * 1024;

export interface CopyState {
  uploadId: string;
  etag: string;
  size: number;
  parts: string[];
}

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

export interface CopyJob {
  sourceUrl: string;
  /** The object's full R2 URL, without a query. */
  targetUrl: string;
  state: CopyState | null;
  source: Fetch;
  /** A fetch that signs its requests for R2. */
  r2: Fetch;
  /** Null means "start again next time". */
  save: (state: CopyState | null) => Promise<void>;
  outOfTime: () => boolean;
  partSize?: number;
}

const must = async (res: Response, what: string) => {
  if (!res.ok) throw new Error(`${what} failed (${res.status}): ${(await res.text()).slice(0, 200)}`);
  return res;
};

/** The file's size once it is wholly in R2, or null if there is more to do. */
export async function copyReplay(job: CopyJob): Promise<number | null> {
  const { sourceUrl, targetUrl, source, r2, save, outOfTime, partSize = PART_SIZE } = job;
  let state = job.state;

  const readPart = async (index: number) => {
    const from = index * partSize;
    const res = await source(sourceUrl, { headers: { Range: `bytes=${from}-${from + partSize - 1}` } });
    if (res.status !== 206) {
      await res.body?.cancel();
      throw new Error(`Reading the replay failed (${res.status})`);
    }
    const size = Number(res.headers.get("content-range")?.split("/")[1]);
    const etag = res.headers.get("etag") ?? "";
    if (!Number.isInteger(size) || size <= 0) throw new Error("The replay's size is unknown");
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength !== Math.min(partSize, size - from)) throw new Error("The replay was cut short");
    return { bytes, size, etag };
  };

  while (!state || state.parts.length * partSize < state.size) {
    if (outOfTime()) return null;
    const index = state?.parts.length ?? 0;
    const part = await readPart(index);

    if (!state) {
      const xml = await (await must(
        await r2(`${targetUrl}?uploads`, { method: "POST", headers: { "content-type": "audio/mpeg" } }),
        "Starting the upload",
      )).text();
      const uploadId = xml.match(/<UploadId>([^<]+)<\/UploadId>/)?.[1];
      if (!uploadId) throw new Error("R2 gave no upload id");
      state = { uploadId, etag: part.etag, size: part.size, parts: [] };
    } else if (part.etag !== state.etag || part.size !== state.size) {
      // Trimmed on Seraphmedia since we began: the halves would not match.
      await r2(`${targetUrl}?uploadId=${encodeURIComponent(state.uploadId)}`, { method: "DELETE" });
      await save(null);
      throw new Error("The replay changed while it was being copied");
    }

    const put: Response = await must(
      await r2(`${targetUrl}?partNumber=${index + 1}&uploadId=${encodeURIComponent(state.uploadId)}`, { method: "PUT", body: part.bytes }),
      "Uploading a part",
    );
    const tag = put.headers.get("etag");
    if (!tag) throw new Error("R2 gave no etag for a part");
    state = { ...state, parts: [...state.parts, tag] };
    await save(state);
  }

  const list = state.parts.map((tag, i) => `<Part><PartNumber>${i + 1}</PartNumber><ETag>${tag}</ETag></Part>`).join("");
  const done = await r2(`${targetUrl}?uploadId=${encodeURIComponent(state.uploadId)}`, {
    method: "POST",
    headers: { "content-type": "application/xml" },
    body: `<CompleteMultipartUpload>${list}</CompleteMultipartUpload>`,
  });
  // S3 can answer 200 with an error inside. And a run that died just after
  // completing leaves an upload that is gone but a file that is there, so the
  // file itself has the last word.
  const answer = await done.text();
  const head = await r2(targetUrl, { method: "HEAD" });
  if (!head.ok || Number(head.headers.get("content-length")) !== state.size) {
    await save(null);
    throw new Error(`Finishing the upload failed (${done.status}): ${answer.slice(0, 200)}`);
  }
  return state.size;
}
