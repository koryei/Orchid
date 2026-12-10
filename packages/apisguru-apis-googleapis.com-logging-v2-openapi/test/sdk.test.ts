import { describe, expect, test } from "bun:test";
import { LoggingApiError, LoggingClient, SDK_ENDPOINTS, buildUrl, entries } from "../src/client";
import type { FetchLike } from "../src/client";
import { MCP_TOOLS, callMcpTool } from "../src/mcp";

interface Recorded {
  method: string;
  url: string;
  body: unknown;
  headers: Headers;
}

interface MockReply {
  status?: number;
  body?: unknown;
  headers?: Record<string, string>;
}

/** Builds a stateful mock fetch that records requests and replays queued replies. */
function mockFetch(replies: MockReply[]) {
  const calls: Recorded[] = [];
  const queue = [...replies];
  const impl: FetchLike = async (input, init) => {
    const request = new Request(input, init);
    const text = await request.text();
    calls.push({
      method: request.method,
      url: request.url,
      body: text.length > 0 ? JSON.parse(text) : undefined,
      headers: request.headers,
    });
    const reply = queue.shift() ?? { status: 200, body: {} };
    return new Response(reply.body === undefined ? null : JSON.stringify(reply.body), {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json", ...(reply.headers ?? {}) },
    });
  };
  return { impl, calls, remaining: () => queue.length };
}

function clientFor(fetchImpl: FetchLike, extra: Partial<ConstructorParameters<typeof LoggingClient>[0]> = {}) {
  return new LoggingClient({
    baseUrl: "https://logging.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: 0,
    timeoutMs: 2000,
    ...extra,
  });
}

describe("SDK", () => {
  test("declares 42 endpoints covering every OpenAPI path/method", () => {
    expect(SDK_ENDPOINTS.length).toBe(42);
    const keys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.size).toBe(42);
    for (const expected of [
      "POST /v2/entries:write",
      "POST /v2/entries:list",
      "POST /v2/entries:tail",
      "POST /v2/entries:copy",
      "GET /v2/monitoredResourceDescriptors",
      "DELETE /v2/{logName}",
      "DELETE /v2/{metricName}",
      "GET /v2/{metricName}",
      "PUT /v2/{metricName}",
      "DELETE /v2/{name}",
      "GET /v2/{name}",
      "PATCH /v2/{name}",
      "GET /v2/{name}/cmekSettings",
      "PATCH /v2/{name}/cmekSettings",
      "GET /v2/{name}/locations",
      "GET /v2/{name}/operations",
      "GET /v2/{name}/settings",
      "PATCH /v2/{name}/settings",
      "POST /v2/{name}:cancel",
      "POST /v2/{name}:undelete",
      "POST /v2/{name}:updateAsync",
      "GET /v2/{parent}/buckets",
      "POST /v2/{parent}/buckets",
      "POST /v2/{parent}/buckets:createAsync",
      "GET /v2/{parent}/exclusions",
      "POST /v2/{parent}/exclusions",
      "GET /v2/{parent}/links",
      "POST /v2/{parent}/links",
      "GET /v2/{parent}/logs",
      "GET /v2/{parent}/metrics",
      "POST /v2/{parent}/metrics",
      "GET /v2/{parent}/recentQueries",
      "GET /v2/{parent}/savedQueries",
      "POST /v2/{parent}/savedQueries",
      "GET /v2/{parent}/sinks",
      "POST /v2/{parent}/sinks",
      "GET /v2/{parent}/views",
      "POST /v2/{parent}/views",
      "DELETE /v2/{sinkName}",
      "GET /v2/{sinkName}",
      "PATCH /v2/{sinkName}",
      "PUT /v2/{sinkName}",
    ]) {
      expect(keys.has(expected)).toBe(true);
    }
  });

  test("entries.write posts JSON body with bearer auth", async () => {
    const mock = mockFetch([{ body: { entries: [] } }]);
    const client = clientFor(mock.impl);
    const result = await client.writeEntries({
      logName: "projects/p/logs/app",
      entries: [entries.text("projects/p/logs/app", "hello")],
    });
    expect(result).toEqual({ entries: [] });
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0]!;
    expect(call.method).toBe("POST");
    expect(call.url).toBe("https://logging.googleapis.com/v2/entries:write");
    expect(call.headers.get("Authorization")).toBe("Bearer test-token");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.body).toEqual({ logName: "projects/p/logs/app", entries: [{ logName: "projects/p/logs/app", textPayload: "hello" }] });
  });

  test("path parameters are encoded per segment and query values are serialized", async () => {
    const mock = mockFetch([{ body: { logNames: ["projects/p/logs/a b"] } }, { body: { name: "op" } }]);
    const client = clientFor(mock.impl);
    const result = await client.listLogs("projects/p", { pageSize: 5, resourceNames: ["projects/p", "folders/f"] });
    expect(result.logNames).toEqual(["projects/p/logs/a b"]);
    const url = new URL(mock.calls[0]!.url);
    expect(url.pathname).toBe("/v2/projects/p/logs");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.getAll("resourceNames")).toEqual(["projects/p", "folders/f"]);

    await client.getOperation("projects/p/locations/global/operations/op%2F1");
    expect(mock.calls[1]!.url).toBe("https://logging.googleapis.com/v2/projects/p/locations/global/operations/op%252F1");
  });

  test("retries retryable failures honoring Retry-After", async () => {
    const mock = mockFetch([
      { status: 429, body: { error: { code: 429 } }, headers: { "Retry-After": "0" } },
      { status: 503, body: { error: { code: 503 } } },
      { body: { name: "projects/p/sinks/s", destination: "storage.googleapis.com/b" } },
    ]);
    const client = clientFor(mock.impl, { maxRetries: 2, baseDelayMs: 1 });
    const sink = await client.getSink("projects/p/sinks/s");
    expect(sink.name).toBe("projects/p/sinks/s");
    expect(mock.calls.length).toBe(3);
  });

  test("throws LoggingApiError on non-retryable errors without retrying", async () => {
    const mock = mockFetch([{ status: 404, body: { error: { code: 404, message: "not found" } } }]);
    const client = clientFor(mock.impl, { maxRetries: 3 });
    let caught: unknown;
    try {
      await client.getMetric("projects/p/metrics/m");
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(LoggingApiError);
    expect((caught as LoggingApiError).status).toBe(404);
    expect((caught as LoggingApiError).body).toEqual({ error: { code: 404, message: "not found" } });
    expect(mock.calls.length).toBe(1);
  });

  test("async token supplier is called before each request", async () => {
    const mock = mockFetch([{ body: {} }, { body: {} }]);
    let issued = 0;
    const client = clientFor(mock.impl, {
      token: undefined,
      getToken: () => `token-${++issued}`,
    });
    await client.getSettings("projects/p/settings");
    await client.getSettings("projects/p/settings");
    expect(mock.calls[0]!.headers.get("Authorization")).toBe("Bearer token-1");
    expect(mock.calls[1]!.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("buildUrl rejects traversal, missing params and unsafe protocols", () => {
    expect(buildUrl("https://logging.googleapis.com", "/v2/{parent}/logs", { parent: "projects/p" })).toBe(
      "https://logging.googleapis.com/v2/projects/p/logs"
    );
    expect(() => buildUrl("https://logging.googleapis.com", "/v2/{parent}", {})).toThrow("Missing required path parameter");
    expect(() => buildUrl("https://logging.googleapis.com", "/v2/{parent}", { parent: "" })).toThrow("must not be empty");
    expect(() => buildUrl("https://logging.googleapis.com", "/v2/{parent}", { parent: "projects/p\r\nX: y" })).toThrow(
      "CR, LF or NUL"
    );
    expect(() => buildUrl("file:///etc/passwd", "/v2/{parent}", { parent: "p" })).toThrow("Unsupported protocol");
  });
});

describe("MCP", () => {
  test("exposes one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(42);
    const names = new Set(MCP_TOOLS.map((tool) => tool.name));
    expect(names.size).toBe(42);
    const keys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(keys).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("handler executes the underlying SDK call", async () => {
    const mock = mockFetch([{ body: { buckets: [{ name: "projects/p/locations/global/buckets/b" }] } }]);
    const client = clientFor(mock.impl);
    const result = await callMcpTool("buckets_list", { parent: "projects/p/locations/global", pageSize: 10 }, client);
    expect(result).toEqual({ buckets: [{ name: "projects/p/locations/global/buckets/b" }] });
    expect(new URL(mock.calls[0]!.url).searchParams.get("pageSize")).toBe("10");
  });

  test("rejects invalid arguments and unknown tools", async () => {
    const mock = mockFetch([]);
    const client = clientFor(mock.impl);
    await expect(callMcpTool("buckets_list", { parent: "" }, client)).rejects.toThrow();
    await expect(callMcpTool("buckets_list", {}, client)).rejects.toThrow();
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
    expect(mock.calls.length).toBe(0);
  });

  test("entries_write tool validates and forwards entries", async () => {
    const mock = mockFetch([{ body: {} }]);
    const client = clientFor(mock.impl);
    await callMcpTool("entries_write", { entries: [{ textPayload: "hi", severity: "WARNING" }], dryRun: true }, client);
    expect(mock.calls[0]!.body).toEqual({ entries: [{ textPayload: "hi", severity: "WARNING" }], dryRun: true });
  });
});
