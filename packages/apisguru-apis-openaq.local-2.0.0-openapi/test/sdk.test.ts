import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenAQClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const countriesPayload = {
  meta: { found: 1, limit: 200, page: 1, name: "openaq-api", license: "CC BY 4.0d", website: "/" },
  results: [
    {
      code: "US",
      name: "United States",
      locations: 12,
      firstUpdated: "2015-01-01T00:00:00Z",
      lastUpdated: "2024-01-01T00:00:00Z",
      parameters: ["pm25"],
      count: 3,
      cities: 2,
      sources: 1,
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(36);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain("GET /ping");
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toContain(
      "GET /v2/locations/tiles/mobile/{z}/{x}/{y}.pbf"
    );
    expect(
      SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)
    ).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OpenAQClient", () => {
  test("ping hits /ping with a JSON accept header", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new OpenAQClient({ fetch });
    const result = await client.ping();
    expect(result).toEqual({ status: "ok" });
    expect(calls[0]?.url).toBe("http://openaq.local/ping");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("countriesV2 serializes repeated query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(countriesPayload));
    const client = createClient({ fetch });
    const result = await client.countriesV2({ limit: 5, country: ["US", "MX"], order_by: "count" });
    expect(result.results[0]?.code).toBe("US");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/countries");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.getAll("country")).toEqual(["US", "MX"]);
    expect(url.searchParams.get("order_by")).toBe("count");
  });

  test("countryV2 interpolates the path parameter and encodes it", async () => {
    const { fetch, calls } = mockFetch(() => json(countriesPayload));
    const client = new OpenAQClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.countryV2("US", { limit: 10 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v2/countries/US");
    expect(url.searchParams.get("limit")).toBe("10");
  });

  test("locationV2 resolves location_id path and skips undefined query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ meta: {}, results: [] }));
    const client = new OpenAQClient({ fetch });
    await client.locationV2(2178, { has_geo: true, radius: undefined, city: ["Chicago"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/locations/2178");
    expect(url.searchParams.get("has_geo")).toBe("true");
    expect(url.searchParams.has("radius")).toBe(false);
    expect(url.searchParams.get("city")).toBe("Chicago");
  });

  test("averagesV2 forwards required spatial and temporal aggregations", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ meta: { found: 0 }, results: [] })
    );
    const client = new OpenAQClient({ fetch });
    await client.averagesV2({ spatial: "country", temporal: "day", limit: 2, group: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/averages");
    expect(url.searchParams.get("spatial")).toBe("country");
    expect(url.searchParams.get("temporal")).toBe("day");
    expect(url.searchParams.get("group")).toBe("true");
  });

  test("tile endpoints request protobuf and return an ArrayBuffer", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(new Uint8Array([1, 2, 3]), { status: 200 })
    );
    const client = new OpenAQClient({ fetch });
    const buffer = await client.tile(6, 10, 20, { parameter: 2, location: [1, 2] });
    expect(buffer.byteLength).toBe(3);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/locations/tiles/6/10/20.pbf");
    expect(url.searchParams.getAll("location")).toEqual(["1", "2"]);
    expect(calls[0]?.headers.get("Accept")).toBe("application/x-protobuf");
  });

  test("tileViewer returns raw HTML text", async () => {
    const { fetch } = mockFetch(() => new Response("<html>viewer</html>", { status: 200 }));
    const client = new OpenAQClient({ fetch });
    const html = await client.tileViewer();
    expect(html).toBe("<html>viewer</html>");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new OpenAQClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.sourceReadme("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.sourceReadme("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/v2/projects/{project_id}")).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    expect(() => new OpenAQClient({ baseUrl: "ftp://example.test" }).buildUrl("/ping")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ meta: {} })
    );
    const client = new OpenAQClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.summary()).resolves.toEqual({ meta: {} });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OpenAQClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.ping().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: [] }, 422));
    const client = new OpenAQClient({ fetch, maxRetries: 3 });
    await expect(client.project(1)).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OpenAQClient({ fetch, maxRetries: 0 });
    await expect(client.summary()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new OpenAQClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.ping({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OpenAQClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.ping()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ping tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ status: "ok" }));
    const tools = createMcpTools(new OpenAQClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ping");
    if (!tool) {
      throw new Error("ping tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":\"ok\"}");
  });

  test("get_country_v2 validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "nope" }, 401));
    const server = createMcpServer(new OpenAQClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_country_v2", { country_id: "United States" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_country_v2", { country_id: "../etc" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_country_v2", { country_id: "US" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("tile tool decodes protobuf payloads into a summary", async () => {
    const { fetch, calls } = mockFetch(() => new Response(new Uint8Array([9, 9]), { status: 200 }));
    const server = createMcpServer(new OpenAQClient({ fetch }));
    const result = await server.callTool("get_tile", { z: 1, x: 2, y: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"byteLength\":2,\"encoding\":\"protobuf\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v2/locations/tiles/1/2/3.pbf");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OpenAQClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-openaq.local-2.0.0-openapi");
    expect(server.version).toBe("2.0.0");
  });
});
