import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SurreyClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
      "GET /areas",
      "GET /events",
      "GET /jurisdiction",
      "GET /jurisdictiongeography",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("SurreyClient", () => {
  test("listAreas requests /areas and forwards format", async () => {
    const payload = { areas: [{ id: "drivebc.ca/1", name: "Lower Mainland" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SurreyClient({ fetch });
    const result = await client.listAreas({ format: "json" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://data.surrey.ca");
    expect(url.pathname).toBe("/open511/areas");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("listEvents forwards every documented query parameter", async () => {
    const payload = { events: [{ id: "1", severity: "MAJOR" }], meta: { count: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listEvents({
      format: "json",
      status: "ACTIVE",
      severity: "MAJOR",
      jurisdiction: "surrey.ca",
      eventType: "INCIDENT",
      created: ">2013-12-01T12:00:00Z",
      updated: "<=2013-12-02T12:00:00Z",
      roadName: "Highway 1",
      areaId: "drivebc.ca/1",
      bbox: "-123.45,48.99,-122.45,49.49",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/open511/events");
    expect(url.searchParams.get("format")).toBe("json");
    expect(url.searchParams.get("status")).toBe("ACTIVE");
    expect(url.searchParams.get("severity")).toBe("MAJOR");
    expect(url.searchParams.get("jurisdiction")).toBe("surrey.ca");
    expect(url.searchParams.get("event_type")).toBe("INCIDENT");
    expect(url.searchParams.get("created")).toBe(">2013-12-01T12:00:00Z");
    expect(url.searchParams.get("updated")).toBe("<=2013-12-02T12:00:00Z");
    expect(url.searchParams.get("road_name")).toBe("Highway 1");
    expect(url.searchParams.get("area_id")).toBe("drivebc.ca/1");
    expect(url.searchParams.get("bbox")).toBe("-123.45,48.99,-122.45,49.49");
  });

  test("listJurisdictions and listJurisdictionGeography hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ jurisdictions: [] }));
    const client = new SurreyClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listJurisdictions();
    await client.listJurisdictionGeography({ format: "xml" });
    expect(calls).toHaveLength(2);
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.origin).toBe("https://example.test");
    expect(first.pathname).toBe("/api/jurisdiction");
    expect(second.pathname).toBe("/api/jurisdictiongeography");
    expect(second.searchParams.get("format")).toBe("xml");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ events: [] }));
    const client = new SurreyClient({ fetch });
    await client.listEvents({ status: "", severity: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ areas: [] })
    );
    const client = new SurreyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAreas()).resolves.toEqual({ areas: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new SurreyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listEvents().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad bbox" }, 400));
    const client = new SurreyClient({ fetch, maxRetries: 3 });
    await expect(client.listEvents({ bbox: "nope" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SurreyClient({ fetch, maxRetries: 0 });
    await expect(client.listAreas()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SurreyClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAreas({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new SurreyClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/areas")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new SurreyClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listAreas()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /areas", "GET /events", "GET /jurisdiction", "GET /jurisdictiongeography"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_areas handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ areas: [{ id: "a" }] }));
    const tools = createMcpTools(new SurreyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_areas");
    if (!tool) {
      throw new Error("list_areas tool missing");
    }
    const result = await tool.handler({ format: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"areas\":[{\"id\":\"a\"}]}");
  });

  test("list_events handler validates input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ events: [] }));
    const server = createMcpServer(new SurreyClient({ fetch }));
    const invalid = await server.callTool("list_events", { severity: "EXTREME" });
    expect(invalid.isError).toBe(true);
    const invalidBbox = await server.callTool("list_events", { bbox: "1,2,3" });
    expect(invalidBbox.isError).toBe(true);
    const ok = await server.callTool("list_events", { severity: "MINOR", bbox: "-123.45,48.99,-122.45,49.49" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("severity")).toBe("MINOR");
    expect(url.searchParams.get("bbox")).toBe("-123.45,48.99,-122.45,49.49");
  });

  test("list_jurisdictions handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new SurreyClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_jurisdictions", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new SurreyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
