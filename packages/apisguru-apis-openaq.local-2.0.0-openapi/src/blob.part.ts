/**
 * Response body reading helper shared by the SDK client. Keeps the byte cap
 * and the chunk merging in one place so the client stays small.
 */

/** Read at most `limit` bytes of a response body into a Blob. */
export async function readCapped(response: Response, limit: number): Promise<Blob> {
  if (Number(response.headers.get("Content-Length") ?? "0") > limit) {
    throw new Error(`Response body exceeds ${limit} bytes`);
  }
  const reader = response.body?.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (reader) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (value) {
      total += value.byteLength;
      if (total > limit) {
        await reader.cancel();
        throw new Error(`Response body exceeds ${limit} bytes`);
      }
      chunks.push(value);
    }
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new Blob([merged]);
}
