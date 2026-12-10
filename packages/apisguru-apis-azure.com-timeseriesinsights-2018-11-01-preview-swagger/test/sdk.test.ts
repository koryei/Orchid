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
  body: string | undefined;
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /availability",
      "POST /eventSchema",
      "GET /timeseries/hierarchies",
      "POST /timeseries/hierarchies/$batch",
      "GET /timeseries/instances",
      "POST /timeseries/instances/$batch",
      "POST /timeseries/instances/search",
      "POST /timeseries/instances/suggest",
      "GET /timeseries/modelSettings",
      "PATCH /timeseries/modelSettings",
      "POST /timeseries/query",
      "GET /timeseries/types",
      "POST /timeseries/types/$batch",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getAvailability sends api-version and storeType query params", async () => {
    const payload = { availability: { intervalSize: "PT1H" } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getAvailability({ storeType: "warmstore" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/availability");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01-preview");
    expect(url.searchParams.get("storeType")).toBe("warmstore");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getEventSchema posts the JSON body and forwards client ids as headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: [] }));
    const client = createClient({ fetch, baseUrl: "https://env.example.test/" });
    const body = { searchSpan: { from: "2020-01-01T00:00:00Z", to: "2020-01-02T00:00:00Z" } };
    const result = await client.getEventSchema({
      body,
      clientRequestId: "req-1",
      clientSessionId: "sess-1",
    });
    expect(result).toEqual({ properties: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://env.example.test");
    expect(url.pathname).toBe("/eventSchema");
    expect(url.searchParams.get("clientRequestId")).toBeNull();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("req-1");
    expect(calls[0]?.headers.get("x-ms-client-session-id")).toBe("sess-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("paged GET operations forward the continuation token", async () => {
    const { fetch, calls } = mockFetch(() => json({ types: [] }));
    const client = new OrchidClient({ fetch, apiVersion: "custom-version" });
    await client.getTypes({ continuationToken: "abc" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/timeseries/types");
    expect(url.searchParams.get("continuationToken")).toBe("abc");
    expect(url.searchParams.get("api-version")).toBe("custom-version");
  });

  test("batch operations post to $batch paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ get: [] }));
    const client = new OrchidClient({ fetch });
    await client.executeHierarchiesBatch({ body: { get: { hierarchyIds: [] } } });
    await client.executeInstancesBatch({ body: { get: { names: [] } } });
    await client.executeTypesBatch({ body: { put: [] } });
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /timeseries/hierarchies/$batch",
      "POST /timeseries/instances/$batch",
      "POST /timeseries/types/$batch",
    ]);
  });

  test("search, suggest, model settings and query operations hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch });
    await client.searchInstances({ body: { searchString: "floor" }, continuationToken: "t1" });
    await client.suggestInstances({ body: { searchString: "fl" } });
    await client.getModelSettings();
    await client.updateModelSettings({ body: { name: "Thermostats" } });
    await client.executeQuery({ body: { getEvents: {} }, storeType: "coldstore" });
    await client.getHierarchies();
    await client.getInstances();
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname}`)).toEqual([
      "POST /timeseries/instances/search",
      "POST /timeseries/instances/suggest",
      "GET /timeseries/modelSettings",
      "PATCH /timeseries/modelSettings",
      "POST /timeseries/query",
      "GET /timeseries/hierarchies",
      "GET /timeseries/instances",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("continuationToken")).toBe("t1");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("storeType")).toBe("coldstore");
  });

  test("sends the bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    await client.getModelSettings();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ types: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTypes()).resolves.toEqual({ types: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInstances().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getModelSettings()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTypes()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTypes({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and unsupported base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/timeseries/types")).toThrow("Unsupported protocol");
    const good = new OrchidClient({ baseUrl: "https://env.example.test" });
    expect(good.buildUrl("/timeseries/types", { a: "b" }).toString()).toBe(
      "https://env.example.test/timeseries/types?a=b"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get types handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ types: [{ name: "DefaultType" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "time_series_types_get");
    if (!tool) {
      throw new Error("time_series_types_get tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"types":[{"name":"DefaultType"}]}');
  });

  test("event schema handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("query_get_event_schema", { body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_get_event_schema", {
      body: { searchSpan: { from: "2020-01-01T00:00:00Z", to: "2020-01-02T00:00:00Z" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("query handler posts the body and forwards the store type", async () => {
    const { fetch, calls } = mockFetch(() => json({ progress: 100 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("query_execute", {
      storeType: "warmstore",
      body: { aggregateSeries: { interval: "PT1M" } },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"progress":100}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/timeseries/query");
    expect(url.searchParams.get("storeType")).toBe("warmstore");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
