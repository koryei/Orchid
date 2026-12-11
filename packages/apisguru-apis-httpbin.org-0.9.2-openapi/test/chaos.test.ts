import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DecodeError,
  HttpbinClient,
  TimeoutError,
  TokenRefresher,
  backoffDelay,
  decodeBody,
  parseRetryAfter,
  type FetchLike,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Scripted {
  status: number;
  body?: string;
  headers?: Record<string, string>;
  delayMs?: number;
  fail?: Error;
}

interface StatefulMock {
  fetch: FetchLike;
  calls: { method: string; url: string; signal: AbortSignal | undefined }[];
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function text(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers });
}

/** A stateful mock HTTP server: each call consumes the next scripted response. */
function stateful(script: Scripted[]): StatefulMock {
  const calls: StatefulMock["calls"] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      method: init?.method ?? "GET",
      url: String(input),
      signal: init?.signal ?? undefined,
    });
    const entry = script[Math.min(index, script.length - 1)];
    index += 1;
    if (!entry) throw new Error("empty script");
    if (entry.delayMs !== undefined && entry.delayMs > 0) {
      await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(resolve, entry.delayMs);
        init?.signal?.addEventListener("abort", () => {
          clearTimeout(timer);
          reject(new Error("aborted"));
        });
      });
    }
    if (entry.fail) throw entry.fail;
    const headers = entry.headers ?? { "Content-Type": "application/json" };
    return new Response(entry.body ?? "", { status: entry.status, headers });
  };
  return { fetch: fetchImpl, calls };
}

describe("chaos: 429 rate limiting and Retry-After backoff", () => {
  test("429 with numeric Retry-After is retried and eventually succeeds", async () => {
    const mock = stateful([
      { status: 429, body: "{}", headers: { "Retry-After": "0" } },
      { status: 200, body: '{"ok":true}' },
    ]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.uuid()).resolves.toEqual({ ok: true });
    expect(mock.calls).toHaveLength(2);
  });

  test("429 without Retry-After falls back to exponential backoff", async () => {
    const mock = stateful([
      { status: 429, body: "{}" },
      { status: 429, body: "{}" },
      { status: 200, body: '{"ok":1}' },
    ]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1, maxDelayMs: 4 });
    await expect(client.ip()).resolves.toEqual({ ok: 1 });
    expect(mock.calls).toHaveLength(3);
  });

  test("Retry-After is capped so a hostile server cannot stall the client", () => {
    expect(parseRetryAfter("999999", 2000)).toBe(2000);
    expect(parseRetryAfter("2", 2000)).toBe(2000);
    expect(parseRetryAfter("0", 2000)).toBe(0);
    expect(parseRetryAfter("-5", 2000)).toBeNull();
    expect(parseRetryAfter("not-a-number", 2000)).toBeNull();
    expect(parseRetryAfter(null, 2000)).toBeNull();
  });

  test("an HTTP-date Retry-After in the past retries immediately", () => {
    const past = new Date(Date.now() - 60_000).toUTCString();
    expect(parseRetryAfter(past, 2000)).toBe(0);
    const future = new Date(Date.now() + 60_000).toUTCString();
    expect(parseRetryAfter(future, 2000)).toBe(2000);
  });

  test("persistent 429 surfaces an ApiError with status 429 after retries", async () => {
    const mock = stateful([{ status: 429, body: '{"error":"slow down"}', headers: { "Retry-After": "0" } }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.headers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) expect(error.status).toBe(429);
    expect(mock.calls).toHaveLength(2);
  });

  test("backoff grows exponentially and is capped at maxDelayMs", () => {
    expect(backoffDelay(10, 0, 1000)).toBe(10);
    expect(backoffDelay(10, 1, 1000)).toBe(20);
    expect(backoffDelay(10, 3, 1000)).toBe(80);
    expect(backoffDelay(10, 20, 1000)).toBe(1000);
  });
});

describe("chaos: transient 502/503/504 outages", () => {
  test("502 then 503 then success recovers within the retry budget", async () => {
    const mock = stateful([
      { status: 502, body: "bad gateway" },
      { status: 503, body: "unavailable" },
      { status: 200, body: '{"recovered":true}' },
    ]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getRequest()).resolves.toEqual({ recovered: true });
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "GET"]);
  });

  test("504 gateway timeout is retried and surfaces ApiError when exhausted", async () => {
    const mock = stateful([{ status: 504, body: "timeout" }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const error = await client.getAnything().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) expect(error.status).toBe(504);
    expect(mock.calls).toHaveLength(3);
  });

  test("network failures are retried and then rethrown", async () => {
    const mock = stateful([{ status: 0, fail: new Error("ECONNRESET") }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.ip()).rejects.toThrow("ECONNRESET");
    expect(mock.calls).toHaveLength(3);
  });

  test("500 is not retried because it is not a transient outage code", async () => {
    const mock = stateful([{ status: 500, body: "boom" }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 3, baseDelayMs: 1 });
    await expect(client.ip()).rejects.toThrow("HTTP 500");
    expect(mock.calls).toHaveLength(1);
  });

  test("a transient outage that heals keeps the response body intact", async () => {
    const mock = stateful([
      { status: 503, body: "unavailable", headers: { "Retry-After": "0" } },
      { status: 200, body: '{"uuid":"4c2f9c1e-0000-4000-8000-000000000000"}' },
    ]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.uuid();
    expect(result).toEqual({ uuid: "4c2f9c1e-0000-4000-8000-000000000000" });
  });
});

describe("chaos: AbortController timeouts and cancellation", () => {
  test("a slow server trips the per-attempt timeout", async () => {
    const mock = stateful([{ status: 200, body: "{}", delayMs: 200 }]);
    const client = new HttpbinClient({ fetch: mock.fetch, timeoutMs: 10, maxRetries: 0 });
    const error = await client.getDelay(1).catch((err: unknown) => err);
    expect(error instanceof TimeoutError).toBe(true);
    if (error instanceof TimeoutError) expect(error.timeoutMs).toBe(10);
  });

  test("timeouts are retried before finally failing", async () => {
    const mock = stateful([{ status: 200, body: "{}", delayMs: 200 }]);
    const client = new HttpbinClient({ fetch: mock.fetch, timeoutMs: 10, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getDelay(1)).rejects.toBeInstanceOf(TimeoutError);
    expect(mock.calls).toHaveLength(2);
  });

  test("caller abort stops retries immediately", async () => {
    const controller = new AbortController();
    const mock = stateful([{ status: 200, body: "{}", delayMs: 200 }]);
    const client = new HttpbinClient({ fetch: mock.fetch, timeoutMs: 1000, maxRetries: 3, baseDelayMs: 1 });
    const pending = client.getRequest({ signal: controller.signal });
    setTimeout(() => controller.abort(), 5);
    await expect(pending).rejects.toThrow("aborted");
    expect(mock.calls).toHaveLength(1);
  });

  test("an already aborted signal never reaches the network", async () => {
    const controller = new AbortController();
    controller.abort();
    const mock = stateful([{ status: 200, body: "{}" }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.getRequest({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(mock.calls.length).toBeLessThanOrEqual(1);
  });
});

describe("chaos: malformed and empty response bodies", () => {
  test("malformed JSON raises a DecodeError", async () => {
    const mock = stateful([{ status: 200, body: '{"broken": ' }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await client.json().catch((err: unknown) => err);
    expect(error instanceof DecodeError).toBe(true);
    expect(String(error)).toContain("Malformed JSON");
  });

  test("truncated JSON stream chunk is detected", async () => {
    const mock = stateful([{ status: 200, body: '[1,2,3' }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.json()).rejects.toThrow("Malformed JSON");
  });

  test("empty 204 responses decode to null instead of throwing", async () => {
    const mock = stateful([{ status: 204, body: "", headers: {} }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.deleteRequest()).resolves.toBeNull();
  });

  test("empty body with an explicit json decoder returns null", async () => {
    const empty = new Response("", { status: 200, headers: { "Content-Type": "application/json" } });
    await expect(decodeBody(empty, "json", 1024, 8)).resolves.toBeNull();
  });

  test("empty body with a text decoder returns an empty string", async () => {
    const empty = new Response("", { status: 200 });
    await expect(decodeBody(empty, "text", 1024, 8)).resolves.toBe("");
  });

  test("JSON payloads exceeding the byte cap are rejected", async () => {
    const mock = stateful([{ status: 200, body: JSON.stringify({ big: "x".repeat(4096) }) }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0, maxBodyBytes: 128 });
    await expect(client.json()).rejects.toThrow("exceeds 128 bytes");
  });

  test("JSON payloads exceeding the depth cap are rejected", async () => {
    const mock = stateful([{ status: 200, body: "[[[[[[[[[[1]]]]]]]]]]" }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0, maxDepth: 3 });
    await expect(client.json()).rejects.toThrow("nesting exceeds 3");
  });

  test("non-JSON content types are returned as text", async () => {
    const mock = stateful([{ status: 200, body: "plain text", headers: { "Content-Type": "text/plain" } }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.xml()).resolves.toBe("plain text");
  });

  test("error responses carry a redacted body", async () => {
    const mock = stateful([{ status: 401, body: '{"detail":"Bearer leaked-secret-token"}' }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 });
    const error = await client.bearer().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(String(error.body)).not.toContain("leaked-secret-token");
      expect(String(error.body)).toContain("[REDACTED]");
    }
  });

  test("a manual redirect is returned instead of being treated as an error", async () => {
    const mock = stateful([{ status: 302, body: "", headers: { Location: "/get" } }]);
    const client = new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 });
    await expect(client.redirect(1)).resolves.toBe("");
  });
});

describe("chaos: OAuth refresh races", () => {
  test("a burst of concurrent callers performs exactly one refresh", async () => {
    let refreshes = 0;
    const refresher = new TokenRefresher(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const results = await Promise.all(Array.from({ length: 16 }, () => refresher.get()));
    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(refresher.refreshes).toBe(1);
  });

  test("callers arriving during an in-flight refresh join it", async () => {
    let refreshes = 0;
    const refresher = new TokenRefresher(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 10));
      return "shared-token";
    });
    const first = refresher.get();
    await new Promise((resolve) => setTimeout(resolve, 1));
    const second = refresher.get();
    expect(refresher.pendingRefresh).toBe(true);
    expect(await first).toBe("shared-token");
    expect(await second).toBe("shared-token");
    expect(refreshes).toBe(1);
    expect(refresher.pendingRefresh).toBe(false);
  });

  test("a failed refresh releases the lock so the next caller can retry", async () => {
    let attempts = 0;
    const refresher = new TokenRefresher(async () => {
      attempts += 1;
      if (attempts === 1) throw new Error("temporary failure");
      return "recovered-token";
    });
    await expect(refresher.get()).rejects.toThrow("Token refresh failed");
    expect(refresher.pendingRefresh).toBe(false);
    await expect(refresher.get()).resolves.toBe("recovered-token");
    expect(attempts).toBe(2);
  });

  test("concurrent callers all observe the same failure and no token", async () => {
    const refresher = new TokenRefresher(async () => {
      await new Promise((resolve) => setTimeout(resolve, 3));
      throw new Error("refresh denied");
    });
    const outcomes = await Promise.allSettled([refresher.get(), refresher.get(), refresher.get()]);
    expect(outcomes.every((outcome) => outcome.status === "rejected")).toBe(true);
    expect(refresher.peek()).toBeNull();
    expect(refresher.refreshes).toBe(1);
  });

  test("an invalid token format is rejected and not cached", async () => {
    const refresher = new TokenRefresher(async () => "bad token with spaces");
    await expect(refresher.get()).rejects.toThrow("Invalid token format");
    expect(refresher.peek()).toBeNull();
  });

  test("invalidate forces a fresh refresh on the next call", async () => {
    let refreshes = 0;
    const refresher = new TokenRefresher(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    await expect(refresher.get()).resolves.toBe("token-1");
    await expect(refresher.get()).resolves.toBe("token-1");
    refresher.invalidate();
    await expect(refresher.get()).resolves.toBe("token-2");
    expect(refreshes).toBe(2);
  });

  test("refresh errors never leak the underlying secret", async () => {
    const refresher = new TokenRefresher(async () => {
      throw new Error("denied for Bearer super-secret-refresh-value");
    });
    const error = await refresher.get().catch((err: unknown) => err);
    expect(String(error)).not.toContain("super-secret-refresh-value");
    expect(String(error)).toContain("Token refresh failed");
  });
});

describe("chaos: MCP server under hostile transport conditions", () => {
  test("MCP tool reports a rate-limit failure after retries as an error result", async () => {
    const mock = stateful([{ status: 429, body: "{}", headers: { "Retry-After": "0" } }]);
    const server = createMcpServer(new HttpbinClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 }));
    const result = await server.callTool("httpbin_uuid", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("429:")).toBe(true);
  });

  test("MCP tool surfaces a malformed JSON body as an error result", async () => {
    const mock = stateful([{ status: 200, body: "{{{not json" }]);
    const server = createMcpServer(new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 }));
    const result = await server.callTool("httpbin_json", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("Malformed JSON");
  });

  test("MCP tool tolerates a 204 empty response", async () => {
    const mock = stateful([{ status: 204, body: "", headers: {} }]);
    const server = createMcpServer(new HttpbinClient({ fetch: mock.fetch, maxRetries: 0 }));
    const result = await server.callTool("httpbin_deleteRequest", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("MCP tool recovers after a transient 503 outage", async () => {
    const mock = stateful([
      { status: 503, body: "down" },
      { status: 200, body: '{"args":{}}' },
    ]);
    const server = createMcpServer(new HttpbinClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 }));
    const result = await server.callTool("httpbin_getRequest", {});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"args":{}}');
  });

  test("MCP tool rejects invalid input before touching the network", async () => {
    const mock = stateful([{ status: 200, body: "{}" }]);
    const server = createMcpServer(new HttpbinClient({ fetch: mock.fetch }));
    const result = await server.callTool("httpbin_getStatus", { codes: "" });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
  });

  test("MCP tool times out cleanly on a hanging upstream", async () => {
    const mock = stateful([{ status: 200, body: "{}", delayMs: 200 }]);
    const server = createMcpServer(new HttpbinClient({ fetch: mock.fetch, timeoutMs: 10, maxRetries: 0 }));
    const result = await server.callTool("httpbin_getDelay", { delay: 1 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("timed out");
  });
});
