import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OpenAQClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startMock, type MockServer } from "./chaos-mock";

let server: MockServer | null = null;

function mock(steps: Parameters<typeof startMock>[0] = []): MockServer {
  server = startMock(steps);
  return server;
}

afterEach(() => {
  server?.stop();
  server = null;
});

function clientFor(target: MockServer, extra: Record<string, unknown> = {}): OpenAQClient {
  return new OpenAQClient({
    baseUrl: target.baseUrl,
    baseDelayMs: 1,
    maxRetries: 2,
    ...extra,
  });
}

describe("chaos: rate limits and transient outages", () => {
  test("429 with Retry-After seconds is honoured before the retry", async () => {
    const target = mock([
      { kind: "json", status: 429, body: { detail: "slow down" }, headers: { "Retry-After": "0" } },
      { kind: "json", body: { meta: { found: 1 } } },
    ]);
    const client = clientFor(target);
    const started = performance.now();
    const result = await client.summary();
    expect(result).toEqual({ meta: { found: 1 } });
    expect(target.hits).toHaveLength(2);
    expect(performance.now() - started).toBeLessThan(2_000);
  });

  test("429 with an HTTP-date Retry-After still retries instead of throwing", async () => {
    const target = mock([
      { kind: "retryAfterDate", offsetMs: -5_000, body: { detail: "window" } },
      { kind: "json", body: { meta: {} } },
    ]);
    const client = clientFor(target);
    await expect(client.ping()).resolves.toEqual({ meta: {} });
    expect(target.hits).toHaveLength(2);
  });

  test("429 exhausts retries and surfaces ApiError with the status", async () => {
    const target = mock([
      { kind: "json", status: 429, body: { detail: "again" }, headers: { "Retry-After": "0" } },
    ]);
    const client = clientFor(target, { maxRetries: 1 });
    const error = await client.ping().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ detail: "again" });
    }
    expect(target.hits).toHaveLength(2);
  });

  test("502 transient outage recovers on the next attempt", async () => {
    const target = mock([
      { kind: "json", status: 502, body: { detail: "bad gateway" } },
      { kind: "json", body: { meta: { name: "openaq" }, results: [] } },
    ]);
    const client = clientFor(target);
    await expect(client.countriesV2({ limit: 1 })).resolves.toEqual({
      meta: { name: "openaq" },
      results: [],
    });
    expect(target.hits).toHaveLength(2);
  });

  test("503 then 504 then success walks the full retry ladder", async () => {
    const target = mock([
      { kind: "json", status: 503, body: { detail: "unavailable" } },
      { kind: "json", status: 504, body: { detail: "gateway timeout" } },
      { kind: "json", body: { results: [] } },
    ]);
    const client = clientFor(target);
    await expect(client.locationsV2({ limit: 2 })).resolves.toEqual({ results: [] });
    expect(target.hits).toHaveLength(3);
  });

  test("504 exhausts retries and reports the gateway timeout", async () => {
    const target = mock([{ kind: "json", status: 504, body: { detail: "timeout" } }]);
    const client = clientFor(target, { maxRetries: 2 });
    await expect(client.models()).rejects.toThrow("HTTP 504");
    expect(target.hits).toHaveLength(3);
  });

  test("404 is not retried", async () => {
    const target = mock([{ kind: "json", status: 404, body: { detail: "missing" } }]);
    const client = clientFor(target, { maxRetries: 3 });
    await expect(client.project(9)).rejects.toThrow("HTTP 404");
    expect(target.hits).toHaveLength(1);
  });

  test("network failure is retried and then succeeds", async () => {
    let attempts = 0;
    const flaky: FetchLike = async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("ECONNRESET");
      }
      return new Response(JSON.stringify({ meta: {} }), { status: 200 });
    };
    const client = new OpenAQClient({ fetch: flaky, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.summary()).resolves.toEqual({ meta: {} });
    expect(attempts).toBe(2);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("AbortController timeout aborts a hanging response", async () => {
    const target = mock([{ kind: "hang" }]);
    const client = clientFor(target, { timeoutMs: 25, maxRetries: 0 });
    const error = await client.ping().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toBe("");
  });

  test("caller signal aborts before the request completes", async () => {
    const target = mock([{ kind: "hang" }]);
    const client = clientFor(target, { timeoutMs: 5_000, maxRetries: 0 });
    const controller = new AbortController();
    const pending = client.summary({ signal: controller.signal }).catch((err: unknown) => err);
    setTimeout(() => controller.abort(), 10);
    const error = await pending;
    expect(error instanceof Error).toBe(true);
  });

  test("timeout is retried and the retry can succeed", async () => {
    const target = mock([{ kind: "hang" }, { kind: "json", body: { meta: { ok: true } } }]);
    const client = clientFor(target, { timeoutMs: 30, maxRetries: 1 });
    await expect(client.ping()).resolves.toEqual({ meta: { ok: true } });
    expect(target.hits).toHaveLength(2);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on 200 raises a decoding error", async () => {
    const target = mock([{ kind: "raw", body: '{"meta": ' }]);
    const client = clientFor(target, { maxRetries: 0 });
    await expect(client.summary()).rejects.toThrow("Malformed JSON response");
  });

  test("empty 204 response resolves to undefined without throwing", async () => {
    const target = mock([{ kind: "empty", status: 204 }]);
    const client = clientFor(target);
    await expect(client.ping()).resolves.toBeUndefined();
    expect(target.hits).toHaveLength(1);
  });

  test("truncated chunked stream is detected as malformed JSON", async () => {
    const target = mock([{ kind: "chunks", chunks: ['{"meta":', '{"fo'] }]);
    const client = clientFor(target, { maxRetries: 0 });
    await expect(client.summary()).rejects.toThrow("Malformed JSON response");
  });

  test("chunked bodies are reassembled across stream boundaries", async () => {
    const target = mock([{ kind: "chunks", chunks: ['{"meta":', '{"found":', "3}}"] }]);
    const client = clientFor(target);
    await expect(client.summary()).resolves.toEqual({ meta: { found: 3 } });
  });

  test("malformed JSON in an error body is redacted and wrapped in ApiError", async () => {
    const target = mock([
      { kind: "raw", status: 500, body: '{"detail": "boom", token: sk-live-SECRETVALUE' },
    ]);
    const client = clientFor(target, { maxRetries: 0 });
    const error = await client.ping().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(String(error.body)).not.toContain("SECRETVALUE");
    }
  });

  test("prototype-polluting keys are stripped from a live response", async () => {
    const target = mock([{ kind: "raw", body: '{"results":[],"__proto__":{"polluted":true}}' }]);
    const client = clientFor(target);
    const result = (await client.summary()) as Record<string, unknown>;
    expect(Object.keys(result)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool surfaces a 503 as an error result after retries", async () => {
    const target = mock([{ kind: "json", status: 503, body: { detail: "down" } }]);
    const server = createMcpServer(clientFor(target, { maxRetries: 1 }));
    const result = await server.callTool("ping", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(target.hits).toHaveLength(2);
  });

  test("MCP tool returns protobuf summaries for binary tiles", async () => {
    const target = mock([
      { kind: "empty", status: 200, headers: { "Content-Type": "application/x-protobuf" } },
    ]);
    const server = createMcpServer(clientFor(target));
    const result = await server.callTool("get_tile", { z: 0, x: 0, y: 0 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"byteLength\":0,\"encoding\":\"protobuf\"}");
  });
});
