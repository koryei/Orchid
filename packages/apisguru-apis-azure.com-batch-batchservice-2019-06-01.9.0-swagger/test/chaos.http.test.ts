import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, BatchClient, type FetchLike } from "../src/client";

/**
 * Stateful chaos mock HTTP server.
 *
 * Behaviour changes per request according to a scripted state machine, so the
 * SDK is exercised against realistic hostile transport conditions: rate
 * limiting with `Retry-After`, transient 502/503/504 outages, hanging
 * responses for AbortController timeouts, truncated/malformed JSON, and empty
 * 204 replies.
 */

interface Served {
  pathname: string;
  method: string;
  authorization: string | null;
}

type Phase = (call: number, served: Served) => Response | Promise<Response>;

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

function scripted(phases: Phase[]): { fetch: FetchLike; served: Served[] } {
  const served: Served[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const record: Served = {
      pathname: url.pathname,
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
    };
    served.push(record);
    const index = Math.min(served.length - 1, phases.length - 1);
    const phase = phases[index];
    if (!phase) {
      return json({ value: [] });
    }
    return phase(served.length, record);
  };
  return { fetch: fetchImpl, served };
}

/** A fetch that never settles until its abort signal fires. */
const hangingFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")));
  });

const realFetch = globalThis.fetch;
const realServer = Bun.serve({ port: 0, fetch: () => json({ value: [] }) });
const realBase = `http://127.0.0.1:${realServer.port}`;

afterAll(() => {
  realServer.stop(true);
  globalThis.fetch = realFetch;
});

describe("chaos: 429 rate limiting with Retry-After", () => {
  test("honours Retry-After seconds and then succeeds", async () => {
    const started = Date.now();
    const { fetch, served } = scripted([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "1" }),
      () => json({ value: [{ id: "pool-1" }] }),
    ]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 2 });
    const response = await client.poolList();
    expect(response.data).toEqual({ value: [{ id: "pool-1" }] });
    expect(served).toHaveLength(2);
    expect(Date.now() - started).toBeGreaterThanOrEqual(900);
  });

  test("caps an absurd Retry-After at maxRetryAfterMs", async () => {
    const started = Date.now();
    const { fetch, served } = scripted([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "3600" }),
      () => json({ value: [] }),
    ]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 1, maxRetryAfterMs: 30 });
    await client.jobList();
    expect(served).toHaveLength(2);
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("ignores a non-numeric Retry-After and falls back to backoff", async () => {
    const { fetch, served } = scripted([
      () => json({ code: "TooManyRequests" }, 429, { "Retry-After": "soon" }),
      () => json({ value: [] }),
    ]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 1, baseDelayMs: 5 });
    const response = await client.certificateList();
    expect(response.status).toBe(200);
    expect(served).toHaveLength(2);
  });

  test("surfaces the 429 as ApiError once retries are exhausted", async () => {
    const { fetch, served } = scripted([() => json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" })]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 2, baseDelayMs: 1 });
    const error = await client.poolList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
    }
    expect(served).toHaveLength(3);
  });
});

describe("chaos: transient 5xx outages", () => {
  const transient = [502, 503, 504];

  for (const status of transient) {
    test(`retries ${status} and recovers`, async () => {
      const { fetch, served } = scripted([
        () => json({ code: "ServerBusy" }, status),
        () => json({ code: "ServerBusy" }, status),
        () => json({ value: [{ id: "job-1" }] }),
      ]);
      const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 3, baseDelayMs: 1 });
      const response = await client.jobList();
      expect(response.data).toEqual({ value: [{ id: "job-1" }] });
      expect(served).toHaveLength(3);
    });
  }

  test("alternates 503 and 504 before a final failure", async () => {
    const sequence = [503, 504, 503];
    const { fetch, served } = scripted(sequence.map((status) => () => json({ code: "Busy" }, status)));
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 2, baseDelayMs: 1 });
    const error = await client.poolGet("pool-1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(served).toHaveLength(3);
  });

  test("retries a network failure and then succeeds", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ECONNRESET");
      }
      return json({ id: "pool-1" });
    };
    const client = new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", maxRetries: 2, baseDelayMs: 1 });
    const response = await client.poolGet("pool-1");
    expect(response.data).toEqual({ id: "pool-1" });
    expect(attempts).toBe(2);
  });

  test("does not retry 400 or 409 responses", async () => {
    for (const status of [400, 409]) {
      const { fetch, served } = scripted([() => json({ code: "Bad" }, status)]);
      const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 4, baseDelayMs: 1 });
      await expect(client.poolAdd({ id: "pool-1" })).rejects.toThrow(`HTTP ${status}`);
      expect(served).toHaveLength(1);
    }
  });
});

describe("chaos: AbortController timeouts", () => {
  test("aborts a hanging request after timeoutMs", async () => {
    const started = Date.now();
    const client = new BatchClient({ fetch: hangingFetch, baseUrl: "https://acct.test", timeoutMs: 20, maxRetries: 0 });
    const error = await client.poolList().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const elapsed = Date.now() - started;
    expect(elapsed).toBeGreaterThanOrEqual(10);
    expect(elapsed).toBeLessThan(2_000);
  });

  test("honours a caller signal that fires mid-flight", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted by caller")));
        setTimeout(() => controller.abort(), 5);
      });
    const client = new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", timeoutMs: 5_000, maxRetries: 0 });
    await expect(client.poolList({}, { signal: controller.signal })).rejects.toThrow("aborted by caller");
  });

  test("an already-aborted caller signal is still bounded by the per-attempt timeout", async () => {
    const controller = new AbortController();
    controller.abort();
    const started = Date.now();
    const client = new BatchClient({ fetch: hangingFetch, baseUrl: "https://acct.test", timeoutMs: 20, maxRetries: 0 });
    await expect(client.poolList({}, { signal: controller.signal })).rejects.toThrow();
    expect(Date.now() - started).toBeLessThan(2_000);
  });

  test("retries after a timeout when retries remain", async () => {
    let attempts = 0;
    const fetchImpl: FetchLike = (_input, init) => {
      attempts += 1;
      if (attempts === 1) {
        return new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error("timeout")));
        });
      }
      return Promise.resolve(json({ value: [] }));
    };
    const client = new BatchClient({ fetch: fetchImpl, baseUrl: "https://acct.test", timeoutMs: 20, maxRetries: 1, baseDelayMs: 1 });
    const response = await client.poolList();
    expect(response.data).toEqual({ value: [] });
    expect(attempts).toBe(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = scripted([() => new Response('{"value": [', { status: 200, headers: { "Content-Type": "application/json" } })]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 0 });
    await expect(client.poolList()).rejects.toThrow("Malformed JSON response body");
  });

  test("rejects a truncated stream body", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode('{"value": [{"id": "po'));
        controller.close();
      },
    });
    const { fetch } = scripted([() => new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } })]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 0 });
    await expect(client.jobList()).rejects.toThrow("Malformed JSON response body");
  });

  test("returns undefined data for an empty 204", async () => {
    const { fetch, served } = scripted([() => empty(204)]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    const response = await client.poolDelete("pool-1");
    expect(response.status).toBe(204);
    expect(response.data).toBeUndefined();
    expect(served).toHaveLength(1);
  });

  test("returns raw text for a non-JSON content type", async () => {
    const { fetch } = scripted([() => new Response("node-1,idle\nnode-2,busy", { status: 200, headers: { "Content-Type": "text/plain" } })]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    const response = await client.fileGetFromTask("job", "task", "stdout.txt");
    expect(response.data).toBe("node-1,idle\nnode-2,busy");
  });

  test("treats an empty JSON body as undefined", async () => {
    const { fetch } = scripted([() => new Response("", { status: 200, headers: { "Content-Type": "application/json" } })]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test" });
    const response = await client.jobGetTaskCounts("job-1");
    expect(response.data).toBeUndefined();
  });

  test("carries the parsed error body on ApiError", async () => {
    const { fetch } = scripted([() => json({ code: "JobNotFound", message: "gone" }, 404)]);
    const client = new BatchClient({ fetch, baseUrl: "https://acct.test", maxRetries: 0 });
    const error = await client.jobGet("missing").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.body).toEqual({ code: "JobNotFound", message: "gone" });
    }
  });
});

describe("chaos: stateful real HTTP server", () => {
  test("talks to a live Bun.serve mock that flips state per request", async () => {
    let hits = 0;
    const server = Bun.serve({
      port: 0,
      fetch() {
        hits += 1;
        if (hits === 1) {
          return json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" });
        }
        if (hits === 2) {
          return json({ code: "ServerBusy" }, 503);
        }
        return json({ value: [{ id: `pool-${hits}` }] });
      },
    });
    try {
      const client = new BatchClient({ baseUrl: `http://127.0.0.1:${server.port}`, maxRetries: 3, baseDelayMs: 1 });
      const response = await client.poolList();
      expect(response.data).toEqual({ value: [{ id: "pool-3" }] });
      expect(hits).toBe(3);
    } finally {
      server.stop(true);
    }
  });

  test("a live server returning malformed JSON is rejected", async () => {
    const server = Bun.serve({
      port: 0,
      fetch: () => new Response("{oops", { status: 200, headers: { "Content-Type": "application/json" } }),
    });
    try {
      const client = new BatchClient({ baseUrl: `http://127.0.0.1:${server.port}`, maxRetries: 0 });
      await expect(client.poolGet("pool-1")).rejects.toThrow("Malformed JSON response body");
    } finally {
      server.stop(true);
    }
  });

  test("a live server echoing request metadata is read back correctly", async () => {
    const server = Bun.serve({
      port: 0,
      fetch(request) {
        const url = new URL(request.url);
        return json({
          method: request.method,
          pathname: url.pathname,
          apiVersion: url.searchParams.get("api-version"),
          filter: url.searchParams.get("$filter"),
        });
      },
    });
    try {
      const client = new BatchClient({ baseUrl: `http://127.0.0.1:${server.port}` });
      const response = await client.jobList({ filter: "state eq 'active'" });
      expect(response.data).toEqual({
        method: "GET",
        pathname: "/jobs",
        apiVersion: "2019-06-01.9.0",
        filter: "state eq 'active'",
      });
    } finally {
      server.stop(true);
    }
  });

  test("the shared server answers the default origin", async () => {
    globalThis.fetch = realFetch;
    const client = new BatchClient({ baseUrl: realBase });
    const response = await client.poolList();
    expect(response.status).toBe(200);
  });
});
