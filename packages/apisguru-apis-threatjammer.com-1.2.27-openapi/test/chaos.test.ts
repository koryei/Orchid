import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, createClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { failureOf, jsonReply, startMock, stopAllMocks, type MockReply } from "./chaos-server";

afterEach(async (): Promise<void> => {
  await stopAllMocks();
});

function clientFor(url: string, extra: { maxRetries?: number; baseDelayMs?: number; timeoutMs?: number; apiKey?: string } = {}): OrchidClient {
  return new OrchidClient({
    baseUrl: url,
    maxRetries: extra.maxRetries ?? 2,
    baseDelayMs: extra.baseDelayMs ?? 1,
    timeoutMs: extra.timeoutMs ?? 5_000,
    apiKey: extra.apiKey,
  });
}

describe("chaos: rate limiting and transient outages", () => {
  test("429 with Retry-After is honoured instead of the base delay", async () => {
    const server = await startMock((request) =>
      request.index === 0 ? jsonReply({ detail: "slow down" }, 429, { "Retry-After": "0.05" }) : jsonReply({ status: "ENABLED" })
    );
    const client = clientFor(server.url, { baseDelayMs: 1_000, maxRetries: 2 });
    const started = performance.now();
    const result = await client.queryTokenInfo();
    const elapsed = performance.now() - started;
    expect(result).toEqual({ status: "ENABLED" });
    expect(server.requests).toHaveLength(2);
    expect(elapsed).toBeGreaterThanOrEqual(40);
    expect(elapsed).toBeLessThan(900);
  });

  test("exhausted 429 retries surface ApiError with status and body", async () => {
    const server = await startMock(() => jsonReply({ detail: "quota" }, 429, { "Retry-After": "0" }));
    const client = clientFor(server.url, { maxRetries: 2 });
    const error = await failureOf(client.queryTokenInfo());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(429);
      expect(error.body).toEqual({ detail: "quota" });
    }
    expect(server.requests).toHaveLength(3);
  });

  test("502 bad gateway is retried and then succeeds", async () => {
    const server = await startMock((request) =>
      request.index === 0 ? jsonReply({ detail: "gateway" }, 502) : jsonReply({ ok: true })
    );
    const client = clientFor(server.url);
    await expect(client.queryTokenInfo()).resolves.toEqual({ ok: true });
    expect(server.requests).toHaveLength(2);
  });

  test("503 outage retries twice then recovers", async () => {
    const server = await startMock((request) =>
      request.index < 2 ? jsonReply({ detail: "maintenance" }, 503) : jsonReply({ region_id: "dublin" })
    );
    const client = clientFor(server.url, { maxRetries: 2 });
    await expect(client.queryTokenInfo()).resolves.toEqual({ region_id: "dublin" });
    expect(server.requests).toHaveLength(3);
  });

  test("504 gateway timeout exhausts retries", async () => {
    const server = await startMock(() => jsonReply({ detail: "timeout" }, 504));
    const client = clientFor(server.url, { maxRetries: 1 });
    const error = await failureOf(client.queryTokenInfo());
    expect(error instanceof ApiError && error.status === 504).toBe(true);
    expect(server.requests).toHaveLength(2);
  });

  test("500 is not retried and surfaces immediately", async () => {
    const server = await startMock(() => jsonReply({ detail: "boom" }, 500));
    const client = clientFor(server.url, { maxRetries: 3 });
    const error = await failureOf(client.queryTokenInfo());
    expect(error instanceof ApiError && error.status === 500).toBe(true);
    expect(server.requests).toHaveLength(1);
  });

  test("401 is not retried", async () => {
    const server = await startMock(() => jsonReply({ detail: "unauthorized" }, 401));
    const client = clientFor(server.url, { maxRetries: 3, apiKey: "tj_live_secret" });
    const error = await failureOf(client.queryTokenInfo());
    expect(error instanceof ApiError && error.status === 401).toBe(true);
    expect(server.requests).toHaveLength(1);
    expect(error instanceof Error && error.message).toBe("HTTP 401 for GET /v1/token");
  });

  test("request bodies are re-sent unchanged on retry", async () => {
    const server = await startMock((request) =>
      request.index === 0 ? jsonReply({ detail: "busy" }, 503) : jsonReply({ accepted: true })
    );
    const client = clientFor(server.url);
    await expect(client.assessIpSet(["1.1.1.1", "8.8.8.8"])).resolves.toEqual({ accepted: true });
    expect(server.requests).toHaveLength(2);
    for (const request of server.requests) {
      expect(request.method).toBe("POST");
      expect(request.body).toBe("[\"1.1.1.1\",\"8.8.8.8\"]");
      expect(request.contentType).toBe("application/json");
    }
  });

  test("network errors are retried and then succeed", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      if (calls < 3) {
        throw new Error("socket hang up");
      }
      return new Response(JSON.stringify({ healed: true }), { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 2, baseDelayMs: 1 });
    await expect(client.queryTokenInfo()).resolves.toEqual({ healed: true });
    expect(calls).toBe(3);
  });

  test("network errors exhaust retries with a redacted message", async () => {
    const secret = "tj_live_0123456789abcdef";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED with Bearer ${secret}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: secret, maxRetries: 1, baseDelayMs: 1 });
    const error = await failureOf(client.queryTokenInfo());
    expect(error instanceof Error).toBe(true);
    expect(error instanceof Error && error.message).not.toContain(secret);
  });
});

describe("chaos: timeouts and aborts", () => {
  test("a hanging response is aborted by the per-attempt timeout", async () => {
    const server = await startMock((): MockReply => ({ hang: true }));
    const client = clientFor(server.url, { timeoutMs: 40, maxRetries: 0 });
    const started = performance.now();
    const error = await failureOf(client.queryTokenInfo());
    const elapsed = performance.now() - started;
    expect(error instanceof ApiError).toBe(false);
    expect(error instanceof Error && /abort/i.test(error.message)).toBe(true);
    expect(elapsed).toBeLessThan(2_000);
  });

  test("a hang on the first attempt is retried and then succeeds", async () => {
    const server = await startMock((request) => (request.index === 0 ? { hang: true } : jsonReply({ after: "retry" })));
    const client = clientFor(server.url, { timeoutMs: 40, maxRetries: 1 });
    await expect(client.queryTokenInfo()).resolves.toEqual({ after: "retry" });
    expect(server.requests).toHaveLength(2);
  });

  test("a caller AbortSignal cancels the in-flight request", async () => {
    const server = await startMock((): MockReply => ({ hang: true }));
    const controller = new AbortController();
    const client = clientFor(server.url, { timeoutMs: 5_000, maxRetries: 0 });
    setTimeout(() => controller.abort(), 20);
    const started = performance.now();
    const error = await failureOf(client.queryTokenInfo({ signal: controller.signal }));
    expect(error instanceof Error).toBe(true);
    expect(performance.now() - started).toBeLessThan(2_000);
  });
});

describe("chaos: malformed and empty payloads", () => {
  test("malformed JSON on a 200 response is rejected", async () => {
    const server = await startMock(() => ({ status: 200, body: "{not-json" }));
    const client = clientFor(server.url, { maxRetries: 0 });
    await expect(client.queryTokenInfo()).rejects.toThrow("Malformed JSON response");
  });

  test("malformed JSON on an error response keeps the raw text body", async () => {
    const server = await startMock(() => ({ status: 502, body: "<html>bad gateway</html>" }));
    const client = clientFor(server.url, { maxRetries: 0 });
    const error = await failureOf(client.queryTokenInfo());
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(502);
      expect(error.body).toBe("<html>bad gateway</html>");
    }
  });

  test("an empty 204 response resolves to undefined", async () => {
    const server = await startMock(() => ({ status: 204 }));
    const client = clientFor(server.url, { maxRetries: 0 });
    await expect(client.request({ method: "DELETE", path: "/v1/origin_token" })).resolves.toBeUndefined();
  });

  test("an empty 200 body resolves to undefined", async () => {
    const server = await startMock(() => ({ status: 200, body: "" }));
    const client = clientFor(server.url, { maxRetries: 0 });
    await expect(client.queryTokenInfo()).resolves.toBeUndefined();
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool reports a 403 as an error result", async () => {
    const server = await startMock(() => jsonReply({ detail: "forbidden" }, 403));
    const mcp = createMcpServer(clientFor(server.url, { maxRetries: 0 }));
    const result = await mcp.callTool("query_asn", { number: 15169 });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("MCP tool survives a 429 burst and returns the payload", async () => {
    const server = await startMock((request) =>
      request.index === 0 ? jsonReply({ detail: "slow" }, 429, { "Retry-After": "0" }) : jsonReply({ asn: 15169 })
    );
    const mcp = createMcpServer(clientFor(server.url, { maxRetries: 2 }));
    const result = await mcp.callTool("query_asn", { number: 15169 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"asn\":15169}");
  });

  test("MCP schema rejects an invalid input before any HTTP call", async () => {
    const server = await startMock(() => jsonReply({}));
    const mcp = createMcpServer(clientFor(server.url));
    const result = await mcp.callTool("query_asn", { number: "not-a-number" });
    expect(result.isError).toBe(true);
    expect(server.requests).toHaveLength(0);
  });
});

describe("chaos: concurrency", () => {
  test("twenty parallel requests each receive their own response", async () => {
    const server = await startMock((request) => {
      const marker = new URL(request.url).searchParams.get("page") ?? "0";
      return jsonReply({ marker, auth: request.auth });
    });
    const client = createClient({ baseUrl: server.url, apiKey: "shared-key", maxRetries: 0 });
    const results = await Promise.all(
      Array.from({ length: 20 }, (_unused, index) =>
        client.call<{ marker: string; auth: string | null }>("GET /v1/token/activity", { query: { page: index } })
      )
    );
    expect(results.map((entry) => entry.marker)).toEqual(Array.from({ length: 20 }, (_unused, index) => String(index)));
    for (const entry of results) {
      expect(entry.auth).toBe("Bearer shared-key");
    }
  });
});
