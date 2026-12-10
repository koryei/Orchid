import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { DatasetteApiError, DatasetteClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(fetchImpl: typeof globalThis.fetch, extra: { maxRetries?: number; baseDelayMs?: number } = {}): DatasetteClient {
  return new DatasetteClient({
    baseUrl: "http://datasette.local",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("DatasetteClient", () => {
  test("query issues a GET on /content.json with sql and _shape", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ pk: 1, title: "row" }]));
    const client = makeClient(fetch);
    const rows = await client.query({ sql: "select * from content" });
    expect(rows).toEqual([{ pk: 1, title: "row" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin + url.pathname).toBe("http://datasette.local/content.json");
    expect(url.searchParams.get("sql")).toBe("select * from content");
    expect(url.searchParams.get("_shape")).toBe("array");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("query forwards an explicit _shape and percent-encodes the SQL", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    const sql = "select * from t where name = 'a&b' order by 1";
    const rows = await client.query({ sql, _shape: "array" });
    expect(rows).toEqual([]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("sql")).toBe(sql);
    expect(url.searchParams.get("_shape")).toBe("array");
    expect(calls[0]?.url).toContain("a%26b");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, [{ pk: 2 }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const rows = await client.query({ sql: "select 1" });
    expect(rows).toEqual([{ pk: 2 }]);
    expect(calls).toHaveLength(2);
  });

  test("honours the Retry-After header on a 429 response", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0.01" }) : jsonResponse(200, [{ pk: 3 }])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const rows = await client.query({ sql: "select 1" });
    expect(rows).toEqual([{ pk: 3 }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a DatasetteApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(400, { title: "Bad request", detail: "near SELECT: syntax error" }));
    const client = makeClient(fetch);
    const err = await client.query({ sql: "selec 1" }).catch((e: unknown) => e);
    expect(err instanceof DatasetteApiError).toBe(true);
    const apiError = err as DatasetteApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { title: string }).title).toBe("Bad request");
  });

  test("does not retry non-retryable 400 responses", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { title: "Bad request" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.query({ sql: "selec 1" })).rejects.toBeInstanceOf(DatasetteApiError);
    expect(calls).toHaveLength(1);
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    let counter = 0;
    const client = new DatasetteClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.query({ sql: "select 1" });
    await client.query({ sql: "select 2" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new DatasetteClient({ fetch: slowFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.query({ sql: "select 1" })).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("strips a trailing slash from the base path and appends the template", () => {
    expect(buildUrl("http://datasette.local/", "/content.json", undefined, { sql: "select 1" })).toBe(
      "http://datasette.local/content.json?sql=select+1"
    );
  });

  test("encodes path parameters and skips undefined query values", () => {
    const url = buildUrl("https://datasette.io", "/db/{name}.json", { name: "my db" }, { limit: 10, cursor: undefined });
    expect(url).toBe("https://datasette.io/db/my%20db.json?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("http://datasette.local", "/db/{name}", { name: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/content.json")).toThrow();
  });

  test("rejects a missing path parameter", () => {
    expect(() => buildUrl("http://datasette.local", "/db/{name}.json")).toThrow("Missing required path parameter");
  });

  test("keeps CR/LF out of the serialized URL", () => {
    const url = buildUrl("http://datasette.local", "/content.json", undefined, { sql: "a\r\nb" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("query_content handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ pk: 1 }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("query_content", { sql: "select * from content" }, client);
    expect(result).toEqual([{ pk: 1 }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/content.json");
    expect(url.searchParams.get("sql")).toBe("select * from content");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("query_content");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ sql: "select 1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ sql: "select 1", _shape: "object" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ sql: "select 1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ sql: "select 1", _shape: "array" }).success).toBe(true);
  });

  test("rejects PRAGMA statements before they reach the network", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await expect(callMcpTool("query_content", { sql: "PRAGMA table_info(content)" }, client)).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-datasette.local-v1-openapi", "test"))).toBe(true);
  });
});
