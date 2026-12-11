/**
 * Stateful chaos mock HTTP and OAuth refresh race suite.
 *
 * A local fetch double changes behaviour per request: rate limits with
 * `Retry-After`, transient 502/503/504 outages, a hang for the timeout path,
 * malformed JSON and empty 204 responses. Every case asserts the SDK either
 * recovers or fails with the exact expected error.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, DaniWebClient } from "../src/index";

interface Call {
  readonly method: string;
  readonly headers: Headers;
  readonly url: string;
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function asFetch(impl: FetchLike): typeof globalThis.fetch {
  return impl as unknown as typeof globalThis.fetch;
}

/** A scripted fetch: each entry is consumed in order, the last one repeats. */
function scriptedFetch(steps: ReadonlyArray<() => Response>): {
  fetch: typeof globalThis.fetch;
  calls: Call[];
} {
  const calls: Call[] = [];
  const impl: FetchLike = async (input, init) => {
    calls.push({ method: init?.method ?? "GET", headers: new Headers(init?.headers), url: String(input) });
    const step = steps[Math.min(calls.length - 1, steps.length - 1)];
    if (!step) throw new Error("scripted fetch has no steps");
    return step();
  };
  return { fetch: asFetch(impl), calls };
}

function json(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** A fetch that never answers until its signal aborts. */
const hangingFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    const signal = init?.signal;
    if (!signal) return;
    if (signal.aborted) {
      reject(new Error("aborted"));
      return;
    }
    signal.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });

describe("chaos: 429 rate limiting", () => {
  test("honours Retry-After before retrying a rate limited request", async () => {
    const mock = scriptedFetch([
      () => json(429, { error: "slow down" }, { "Retry-After": "1" }),
      () => json(200, { data: [{ id: 1 }] }),
    ]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const started = Date.now();
    const result = await client.getApps();
    const elapsed = Date.now() - started;
    expect(result.data).toEqual([{ id: 1 }]);
    expect(mock.calls.length).toBe(2);
    expect(elapsed).toBeGreaterThanOrEqual(900);
  });

  test("falls back to linear backoff when Retry-After is absent", async () => {
    const mock = scriptedFetch([() => json(429, { error: "slow down" }), () => json(200, { data: ["ok"] })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 5 });
    await expect(client.getIndustries()).resolves.toEqual({ data: ["ok"] });
    expect(mock.calls.length).toBe(2);
  });

  test("surfaces the rate limit error once retries are exhausted", async () => {
    const mock = scriptedFetch([() => json(429, { error: "slow down" }, { "Retry-After": "0" })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.getGroups()).rejects.toThrow("slow down");
    expect(mock.calls.length).toBe(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  test("retries 502 and then succeeds", async () => {
    const mock = scriptedFetch([() => json(502, { error: "bad gateway" }), () => json(200, { data: ["a"] })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getIndustries()).resolves.toEqual({ data: ["a"] });
    expect(mock.calls.length).toBe(2);
  });

  test("walks through 503 then 504 before recovering", async () => {
    const mock = scriptedFetch([
      () => json(503, { error: "unavailable" }),
      () => json(504, { error: "gateway timeout" }),
      () => json(200, { data: ["recovered"] }),
    ]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    const result = await client.getIndustries();
    expect(result.data).toEqual(["recovered"]);
    expect(mock.calls.length).toBe(3);
  });

  test("reports the final 503 when the outage never clears", async () => {
    const mock = scriptedFetch([() => json(503, { error: "unavailable" })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getMarkdownEmoticons()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(2);
  });

  test("does not retry a non retryable 400", async () => {
    const mock = scriptedFetch([() => json(400, { error: "bad request" })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getUsersById(1)).rejects.toThrow("bad request");
    expect(mock.calls.length).toBe(1);
  });
});

describe("chaos: timeouts and cancellation", () => {
  test("aborts a hanging request at the configured timeout", async () => {
    const calls: Call[] = [];
    const fetch = asFetch((input, init) => {
      calls.push({ method: init?.method ?? "GET", headers: new Headers(init?.headers), url: String(input) });
      return hangingFetch(input, init);
    });
    const client = new DaniWebClient({ fetch, maxRetries: 0, timeoutMs: 25 });
    await expect(client.getIndustries()).rejects.toThrow("aborted");
    expect(calls.length).toBe(1);
  });

  test("retries a timed out request and succeeds on the next attempt", async () => {
    let attempts = 0;
    const fetch = asFetch((input, init) => {
      attempts += 1;
      if (attempts === 1) return hangingFetch(input, init);
      return Promise.resolve(json(200, { data: [{ id: 2 }] }));
    });
    const client = new DaniWebClient({ fetch, maxRetries: 1, timeoutMs: 25, baseDelayMs: 1 });
    await expect(client.getGroups()).resolves.toEqual({ data: [{ id: 2 }] });
    expect(attempts).toBe(2);
  });

  test("a caller abort is terminal and never retried", async () => {
    let attempts = 0;
    const fetch = asFetch((input, init) => {
      attempts += 1;
      return hangingFetch(input, init);
    });
    const client = new DaniWebClient({ fetch, maxRetries: 3, baseDelayMs: 1 });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 10);
    await expect(client.getApps(undefined, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(attempts).toBe(1);
  });

  test("an already aborted signal is refused before any network call", async () => {
    const mock = scriptedFetch([() => json(200, { data: [] })]);
    const client = new DaniWebClient({ fetch: mock.fetch });
    const controller = new AbortController();
    controller.abort();
    await expect(client.getApps(undefined, { signal: controller.signal })).rejects.toThrow(
      "Request aborted by caller",
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const mock = scriptedFetch([() => new Response("{broken", { status: 200 })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.getIndustries()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text body for a malformed error response", async () => {
    const mock = scriptedFetch([() => new Response("<html>oops</html>", { status: 400 })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    try {
      await client.getIndustries();
      throw new Error("expected a failure");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect((error as ApiError).status).toBe(400);
      expect((error as ApiError).body).toBe("<html>oops</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const mock = scriptedFetch([() => new Response(null, { status: 204 })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.deleteWebhooks(4)).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("treats an empty 200 body as an empty payload", async () => {
    const mock = scriptedFetch([() => new Response("", { status: 200 })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.getMarkdownEmoticons()).resolves.toBeUndefined();
  });

  test("retries a malformed 200 body when retries remain", async () => {
    const mock = scriptedFetch([() => new Response("{broken", { status: 200 }), () => json(200, { data: ["3"] })]);
    const client = new DaniWebClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getIndustries()).resolves.toEqual({ data: ["3"] });
    expect(mock.calls.length).toBe(2);
  });
});

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share a single token refresh", async () => {
    const mock = scriptedFetch([() => json(200, { data: [] })]);
    let refreshes = 0;
    const token = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `tok-${refreshes}`;
    };
    const client = new DaniWebClient({ token, fetch: mock.fetch });
    await Promise.all([
      client.getApps(),
      client.getGroups(),
      client.getWebhooks(),
      client.getIndustries(),
      client.getUsersMe(),
    ]);
    expect(refreshes).toBe(1);
    for (const call of mock.calls) expect(call.headers.get("Authorization")).toBe("Bearer tok-1");
  });

  test("a synchronous provider throw does not poison later requests", async () => {
    const mock = scriptedFetch([() => json(200, { data: [] })]);
    let attempts = 0;
    const token = (): string => {
      attempts += 1;
      if (attempts === 1) throw new Error("provider exploded");
      return "recovered-token";
    };
    const client = new DaniWebClient({ token, fetch: mock.fetch });
    await expect(client.getApps()).rejects.toThrow("provider exploded");
    await expect(client.getGroups()).resolves.toBeDefined();
    expect(attempts).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
  });

  test("a rejected refresh is not cached and the next call refreshes again", async () => {
    const mock = scriptedFetch([() => json(200, { data: ["fresh"] })]);
    let attempts = 0;
    const token = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) throw new Error("refresh rejected");
      return "second-token";
    };
    const client = new DaniWebClient({ token, fetch: mock.fetch });
    await expect(client.getApps()).rejects.toThrow("refresh rejected");
    await expect(client.getIndustries()).resolves.toEqual({ data: ["fresh"] });
    expect(attempts).toBe(2);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer second-token");
  });

  test("a retried request reuses the same refreshed token", async () => {
    const mock = scriptedFetch([() => json(503, { error: "unavailable" }), () => json(200, { data: ["x"] })]);
    let refreshes = 0;
    const token = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 2));
      return "stable-token";
    };
    const client = new DaniWebClient({ token, fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getIndustries()).resolves.toEqual({ data: ["x"] });
    expect(refreshes).toBe(1);
    expect(mock.calls.length).toBe(2);
    for (const call of mock.calls) expect(call.headers.get("Authorization")).toBe("Bearer stable-token");
  });
});
