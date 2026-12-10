import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import {
  CloudSearchApiError,
  CloudSearchClient,
  SDK_ENDPOINTS,
  SDK_ENDPOINTS_BY_KEY,
  buildUrl,
} from "../src/client";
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
 * sequence of responses so retry and OAuth-refresh behaviour can be asserted.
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

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): CloudSearchClient {
  return new CloudSearchClient({
    baseUrl: "https://cloudsearch.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("CloudSearchClient", () => {
  test("search posts the JSON query body to /v1/query/search", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: [{ title: "Doc" }] }));
    const client = makeClient(fetch);
    const response = await client.search({ query: "hello", pageSize: 5 });
    expect(response.results).toEqual([{ title: "Doc" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://cloudsearch.googleapis.com/v1/query/search");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ query: "hello", pageSize: 5 });
  });

  test("getItem interpolates a hierarchical resource name and keeps slashes", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "datasources/1/items/2" }));
    const client = makeClient(fetch);
    const item = await client.getItem("datasources/1/items/2", { enableDebugging: true });
    expect(item.name).toBe("datasources/1/items/2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://cloudsearch.googleapis.com/v1/indexing/datasources/1/items/2?debugOptions.enableDebugging=true"
    );
  });

  test("deleteItem sends DELETE with the mode and version query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "operations/abc", done: true }));
    const client = makeClient(fetch);
    const operation = await client.deleteItem("datasources/1/items/2", { mode: "ASYNCHRONOUS", version: "v7" });
    expect(operation.name).toBe("operations/abc");
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1/indexing/datasources/1/items/2");
    expect(url.searchParams.get("mode")).toBe("ASYNCHRONOUS");
    expect(url.searchParams.get("version")).toBe("v7");
  });

  test("getSchema returns the registered schema object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { objectDefinitions: [{ name: "Document" }] }));
    const client = makeClient(fetch);
    const schema = await client.getSchema("datasources/1");
    expect(schema.objectDefinitions).toEqual([{ name: "Document" }]);
    expect(calls[0]?.url).toBe("https://cloudsearch.googleapis.com/v1/indexing/datasources/1/schema");
  });

  test("uploadMedia sends raw octet-stream bytes", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { resourceName: "media/1" }));
    const client = makeClient(fetch);
    const media = await client.uploadMedia("datasources/1/items/2", new Blob(["raw-bytes"]));
    expect(media.resourceName).toBe("media/1");
    expect(calls[0]?.url).toBe("https://cloudsearch.googleapis.com/v1/media/datasources/1/items/2");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
    expect(await new Response(calls[0]?.body).text()).toBe("raw-bytes");
  });

  test("listQuerySources forwards request option query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { sources: [{ displayName: "Drive" }] }));
    const client = makeClient(fetch);
    const sources = await client.listQuerySources({ languageCode: "en-US", timeZone: "UTC", pageToken: undefined });
    expect(sources.sources?.[0]?.displayName).toBe("Drive");
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("requestOptions.languageCode")).toBe("en-US");
    expect(url.searchParams.get("requestOptions.timeZone")).toBe("UTC");
    expect(url.searchParams.has("pageToken")).toBe(false);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, { name: "operations/1" })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const operation = await client.getOperation("operations/1");
    expect(operation.name).toBe("operations/1");
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { sources: [] })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.listDataSources();
    expect(result.sources).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a CloudSearchApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Item not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getItem("datasources/1/items/9").catch((e: unknown) => e);
    expect(err instanceof CloudSearchApiError).toBe(true);
    const apiError = err as CloudSearchApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Item not found");
  });

  test("times out a hanging request through AbortController", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      })) as typeof globalThis.fetch;
    const client = new CloudSearchClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.getCustomerSettings()).rejects.toThrow();
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new CloudSearchClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getCustomerSettings();
    await client.getCustomerSettings();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("rejects header values containing CR or LF", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new CloudSearchClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Injected: 1" } });
    await expect(client.getCustomerSettings()).rejects.toThrow(/CR or LF/);
  });
});

describe("buildUrl", () => {
  test("encodes segments, preserves slashes and appends the query", () => {
    const url = buildUrl(
      "https://cloudsearch.googleapis.com",
      "/v1/indexing/{name}/items",
      { name: "datasources/1 a/items/2" },
      { brief: true, pageSize: 10, pageToken: undefined }
    );
    expect(url).toBe("https://cloudsearch.googleapis.com/v1/indexing/datasources/1%20a/items/2/items?brief=true&pageSize=10");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://cloudsearch.googleapis.com", "/v1/indexing/{name}", { name: "datasources/../admin" })).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://cloudsearch.googleapis.com", "/v1/indexing/{name}")).toThrow(/Missing required path parameter/);
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1/query/sources")).toThrow();
  });

  test("keeps CRLF out of the query string", () => {
    const url = buildUrl("https://cloudsearch.googleapis.com", "/v1/query/sources", undefined, { q: "a\r\nX: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.name.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });

  test("search tool validates and forwards the request body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { hasMoreResults: false }));
    const client = makeClient(fetch);
    const result = await callMcpTool("search", { body: { query: "quarterly report", pageSize: 20 } }, client);
    expect(result).toEqual({ hasMoreResults: false });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ query: "quarterly report", pageSize: 20 });
  });

  test("get_search_application tool reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "searchapplications/app1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_search_application", { name: "searchapplications/app1" }, client);
    expect(result).toEqual({ name: "searchapplications/app1" });
    expect(calls[0]?.url).toBe("https://cloudsearch.googleapis.com/v1/settings/searchapplications/app1");
  });

  test("upload_media tool decodes base64 content into octet-stream bytes", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { resourceName: "media/9" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "upload_media",
      { resourceName: "datasources/1/items/2", content: btoa("hello"), encoding: "base64" },
      client
    );
    expect(result).toEqual({ resourceName: "media/9" });
    expect(await new Response(calls[0]?.body).text()).toBe("hello");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "operations/1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "operations/1" }).success).toBe(true);
    const statsTool = MCP_TOOLS_BY_NAME.get("get_index_stats");
    expect(statsTool?.inputSchema.safeParse({ fromDay: 32 }).success).toBe(false);
    expect(statsTool?.inputSchema.safeParse({ fromDay: 1, toMonth: 12 }).success).toBe(true);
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
    expect(SDK_ENDPOINTS_BY_KEY.size).toBe(SDK_ENDPOINTS.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.startsWith("cloudsearch.")).toBe(true);
      expect(ep.path.startsWith("/v1")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-cloudsearch-v1-openapi", "test"))).toBe(true);
  });
});
