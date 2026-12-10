import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, TOOL_INPUT_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const DATASOURCE = "/datasources('{dataSourceName}')";
const INDEX_STATS = "/indexes('{indexName}')/search.stats";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`PUT ${DATASOURCE}`);
    expect(keys).toContain("POST /indexes('{indexName}')/search.analyze");
    expect(keys).toContain(`GET ${INDEX_STATS}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("fills path parameters, defaults api-version and sends the api key", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "ds-1" }] }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.call("GET", "/datasources");
    expect(result).toEqual({ value: [{ name: "ds-1" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/datasources");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(calls[0]?.headers.get("api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("percent-encodes path segments and forwards query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, baseUrl: "https://svc.search.windows.net" });
    await client.call(
      "GET",
      INDEX_STATS,
      { indexName: "hotels/../prod" },
      { query: { $select: "name", allowIndexDowntime: true } }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes('hotels%2F..%2Fprod')/search.stats");
    expect(url.searchParams.get("$select")).toBe("name");
    expect(url.searchParams.get("allowIndexDowntime")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("serializes JSON bodies and forwards If-Match headers for PUT operations", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ds-1" }, 201));
    const client = new OrchidClient({ fetch });
    const payload = { name: "ds-1", type: "azuresql", credentials: { connectionString: "x" } };
    const result = await client.call("PUT", DATASOURCE, { dataSourceName: "ds-1" }, {
      body: payload,
      headers: { "If-Match": "etag-1" },
    });
    expect(result).toEqual({ name: "ds-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "throttled" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("GET", "/indexes")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("GET", "/indexers").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects missing path parameters, CRLF headers and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.call("GET", DATASOURCE, {})).rejects.toThrow(
      "Missing required path parameter: dataSourceName"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "ok\r\nX-Evil: 1" },
    });
    await expect(injected.call("GET", "/indexes")).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.call("GET", "/indexes")).rejects.toThrow("Malformed JSON response");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(20);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(20);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ surprise: true }).success).toBe(false);
    }
  });

  test("tool names are unique and derived from operationIds", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(20);
    expect(names).toContain("data_sources_list");
    expect(names).toContain("indexes_analyze");
    expect(names).toContain("indexers_get_status");
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "hotels" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "indexes_list");
    if (!tool) {
      throw new Error("indexes_list tool missing");
    }
    const result = await tool.handler({ query: { $select: "*" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "hotels" }] }));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/indexes");
    expect(url.searchParams.get("$select")).toBe("*");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("indexes_list", { pathParams: 7 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("indexes_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
    expect(TOOL_INPUT_SCHEMA.safeParse({ query: { "$select": "name" } }).success).toBe(true);
  });
});
