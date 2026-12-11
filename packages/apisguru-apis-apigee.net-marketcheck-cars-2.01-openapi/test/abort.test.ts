import { describe, expect, test } from "bun:test";
import { OrchidClient, createClient, type FetchLike } from "../src/client";
import { withOAuth, type TokenSource } from "../src/oauth";

function hangingFetch(seen: { count: number }): FetchLike {
  return (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      seen.count += 1;
      init?.signal?.addEventListener("abort", () => reject(new Error("aborted by signal")));
    });
}

function countingSource(): TokenSource & { calls: number } {
  const source = {
    calls: 0,
    fetchToken: async (): Promise<string> => {
      source.calls += 1;
      return `token-${source.calls}`;
    },
  };
  return source;
}

describe("abort signals inside the client", () => {
  test("a caller abort rejects the in-flight request", async () => {
    const seen = { count: 0 };
    const client = new OrchidClient({ fetch: hangingFetch(seen), maxRetries: 0 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    await expect(client.getDailyStats({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen.count).toBe(1);
  });

  test("a timed-out attempt is not retried when retries are disabled", async () => {
    const seen = { count: 0 };
    const client = new OrchidClient({ fetch: hangingFetch(seen), timeoutMs: 10, maxRetries: 0 });
    await expect(client.getDailyStats()).rejects.toThrow("aborted");
    expect(seen.count).toBe(1);
  });

  test("an OAuth wrapper refuses to send on an already-aborted signal", async () => {
    const seen = { count: 0 };
    const wrapped = withOAuth(hangingFetch(seen), { tokenSource: countingSource() });
    const controller = new AbortController();
    controller.abort();
    await expect(wrapped("http://localhost/a", { signal: controller.signal })).rejects.toThrow();
    expect(seen.count).toBe(0);
  });

  test("createClient keeps the caller signal per call", async () => {
    const seen = { count: 0 };
    const client = createClient({ fetch: hangingFetch(seen), maxRetries: 0 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 5);
    await expect(client.searchActiveCars({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen.count).toBe(1);
  });
});

describe("OAuth token rotation under retries", () => {
  test("a rotated token is reused by subsequent calls", async () => {
    const source = countingSource();
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      return calls === 1
        ? new Response("{}", { status: 401, headers: { "Content-Type": "application/json" } })
        : new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const wrapped = withOAuth(fetchImpl, { tokenSource: source });
    await wrapped("http://localhost/a");
    await wrapped("http://localhost/b");
    expect(source.calls).toBe(2);
    expect(calls).toBe(3);
  });
});
