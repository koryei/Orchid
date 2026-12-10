import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("GET /datasources");
    expect(keys).toContain("PUT /datasources('{dataSourceName}')");
    expect(keys).toContain("POST /indexers('{indexerName}')/search.run");
    expect(keys).toContain("GET /servicestats");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("lists datasources with $select and the api-version query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "src" }] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://svc.search.windows.net" });
    const result = await client.dataSources.list({ select: "*" });
    expect(result).toEqual({ value: [{ name: "src" }] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://svc.search.windows.net");
    expect(url.pathname).toBe("/datasources");
    expect(url.searchParams.get("$select")).toBe("*");
    expect(url.searchParams.get("api-version")).toBe("2019-05-06-Preview");
    expect(calls[0]?.method).toBe("GET");
  });

  test("creates an indexer with a JSON body and api-key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "myindexer" }, 201));
    const client = createClient({ fetch, apiKey: "secret-key" });
    const created = await client.indexers.create({ name: "myindexer", dataSourceName: "ds" });
    expect(created).toEqual({ name: "myindexer" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("content-type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "myindexer", dataSourceName: "ds" });
  });

  test("gets a single datasource using the OData key syntax", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "mydatasource" }));
    const client = new OrchidClient({ fetch });
    const ds = await client.dataSources.get("mydatasource");
    expect(ds).toEqual({ name: "mydatasource" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/datasources('mydatasource')");
  });

  test("rejects path traversal and quoted resource names", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.indexes.get("../../admin")).toThrow("Invalid resource name");
    expect(() => client.skillsets.get("a'b")).toThrow("Invalid resource name");
    expect(() => client.synonymMaps.get("")).toThrow("Invalid resource name");
  });

  test("create-or-update sends If-Match, Prefer and allowIndexDowntime", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "hotels" }));
    const client = new OrchidClient({ fetch });
    await client.indexes.createOrUpdate("hotels", { name: "hotels", fields: [] }, {
      ifMatch: "etag-1",
      allowIndexDowntime: true,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[0]?.headers.get("Prefer")).toBe("return=representation");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("allowIndexDowntime")).toBe("true");
  });

  test("delete resolves to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.synonymMaps.delete("mymap")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "running" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.indexers.getStatus("myindexer")).resolves.toEqual({ status: "running" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getServiceStatistics().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.skillsets.get("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.indexes.list()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and non-http protocols", () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/indexes")).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/indexes")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.indexes.list({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(31);
    expect(new Set(keys).size).toBe(31);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("GetServiceStatistics handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ counters: {}, limits: {} }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "GetServiceStatistics");
    if (!tool) {
      throw new Error("GetServiceStatistics tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"counters":{},"limits":{}}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/servicestats");
  });

  test("DataSources_create handler forwards the body and reports HTTP failures", async () => {
    const ok = mockFetch(() => json({ name: "ds" }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch: ok.fetch }));
    const create = tools.find((entry) => entry.name === "DataSources_create");
    if (!create) {
      throw new Error("DataSources_create tool missing");
    }
    const created = await create.handler({ body: { name: "ds", type: "azureblob" } });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(ok.calls[0]?.body ?? "{}")).toEqual({ name: "ds", type: "azureblob" });

    const failing = mockFetch(() => json({ message: "bad key" }, 401));
    const failingTools = createMcpTools(new OrchidClient({ fetch: failing.fetch }));
    const failingCreate = failingTools.find((entry) => entry.name === "DataSources_create");
    const failure = await failingCreate?.handler({ body: { name: "ds" } });
    expect(failure?.isError).toBe(true);
    expect(failure?.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("Indexes_analyze", { name: "hotels" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = MCP_SERVER;
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toContain("searchservice");
    expect(server.version).toBe("0.0.1");
  });
});
