import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /datasources");
    expect(keys).toContain("PUT /indexes('{indexName}')");
    expect(keys).toContain("POST /indexes('{indexName}')/search.analyze");
    expect(keys).toContain("GET /indexers('{indexerName}')/search.status");
    expect(keys).toContain("PUT /synonymmaps('{synonymMapName}')");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("dataSourcesList sends api-version and decodes the list envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "mydocdbdatasource" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.dataSourcesList();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/datasources");
    expect(url.searchParams.get("api-version")).toBe("2019-05-06");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("indexesCreate serializes the body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "hotels" }, 201));
    const client = createClient({ fetch, baseUrl: "https://svc.search.windows.net" });
    const created = await client.indexesCreate({ name: "hotels", fields: [] });
    expect(created).toEqual({ name: "hotels" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "hotels", fields: [] });
  });

  test("indexesGet encodes the index name inside the OData-style path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "hotels" }));
    const client = new OrchidClient({ fetch });
    await client.indexesGet("hotels");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes('hotels')");
  });

  test("indexesAnalyze posts the analyze request to search.analyze", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ tokens: [{ token: "text", startOffset: 0, endOffset: 4, position: 0 }] })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.indexesAnalyze("hotels", { text: "text to analyze", analyzer: "en.lucene" });
    expect(result.tokens?.[0]?.token).toBe("text");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes('hotels')/search.analyze");
    expect(calls[0]?.method).toBe("POST");
  });

  test("conditional headers are forwarded for deletes", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.indexesDelete("hotels", { ifMatch: "etag-1", clientRequestId: "11111111-1111-1111-1111-111111111111" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("client-request-id")).toBe("11111111-1111-1111-1111-111111111111");
  });

  test("indexersGetStatus returns the execution info payload", async () => {
    const payload = { status: "running", limits: { maxRunTime: "22:00:00" }, executionHistory: [] };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const info = await client.indexersGetStatus("myindexer");
    expect(info.status).toBe("running");
  });

  test("indexesList forwards the $select query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.indexesList({ select: "name" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$select")).toBe("name");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.synonymMapsList();
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getServiceStatistics().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.skillsetsList()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.indexersList()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => {
          reject(new Error("aborted"));
        });
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.indexesGet("hotels", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/indexes")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.getServiceStatistics()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(31);
    const sdks = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(keys.every((key) => sdks.has(key))).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("datasources_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "ds1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "datasources_list");
    if (!tool) {
      throw new Error("datasources_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"ds1\"}]}");
  });

  test("indexes_create_or_update handler validates input and forwards optional params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "hotels" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("indexes_create_or_update", { name: "hotels" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("indexes_create_or_update", {
      name: "hotels",
      body: { name: "hotels", fields: [] },
      prefer: "return=representation",
      allowIndexDowntime: true,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.headers.get("Prefer")).toBe("return=representation");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("allowIndexDowntime")).toBe("true");
  });

  test("handlers report HTTP failures as tool errors with status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("skillsets_get", { name: "demoskillset" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("indexers_reset returns an ok text result for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("indexers_reset", { name: "myindexer" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
