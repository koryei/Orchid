import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TflClient,
  createClient,
  findEndpoint,
  parseQueryParam,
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

describe("SDK endpoint manifest", () => {
  test("declares every operation once with unique paths and operation ids", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    const ids = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.path.startsWith("/"))).toBe(true);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.method === "GET")).toBe(true);
    expect(SDK_ENDPOINTS.length).toBeGreaterThan(80);
  });

  test("resolves endpoints by operation id and decodes query declarations", () => {
    expect(findEndpoint("BikePoint_Get")?.path).toBe("/BikePoint/{id}");
    expect(findEndpoint("nope_operation")).toBeUndefined();
    expect(parseQueryParam("query:s!")).toEqual({ name: "query", type: "string", required: true });
    expect(parseQueryParam("maxResults:i")).toEqual({ name: "maxResults", type: "integer", required: false });
    expect(parseQueryParam("modes:a")).toEqual({ name: "modes", type: "array", required: false });
  });
});

describe("TflClient", () => {
  test("calls the documented base URL for a parameterless operation", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "BikePoints_1" }]));
    const client = new TflClient({ fetch });
    const result = await client.call("BikePoint_GetAll");
    expect(result).toEqual([{ id: "BikePoints_1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.digital.tfl.gov.uk/BikePoint");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("renders scalar and array path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.call("AccidentStats_Get", { path: { year: 2023 } });
    await client.call("Line_Get", { path: { ids: ["victoria", "circle", "N133"] } });
    await client.call("Line_Get", { path: { ids: "victoria" } });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/AccidentStats/2023",
      "/Line/victoria,circle,N133",
      "/Line/victoria",
    ]);
  });

  test("appends array query parameters and API credentials", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new TflClient({ fetch, appKey: "key-1", appId: "app-1" });
    await client.call("Line_RouteByMode", {
      path: { modes: ["tube", "dlr"] },
      query: { serviceTypes: ["Regular", "Night"], detail: true, severityLevel: "5" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/Line/Mode/tube,dlr/Route");
    expect(url.searchParams.getAll("serviceTypes")).toEqual(["Regular", "Night"]);
    expect(url.searchParams.get("detail")).toBe("true");
    expect(url.searchParams.get("severityLevel")).toBe("5");
    expect(url.searchParams.get("app_key")).toBe("key-1");
    expect(url.searchParams.get("app_id")).toBe("app-1");
  });

  test("percent-encodes path values and omits absent query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TflClient({ fetch });
    await client.call("StopPoint_Search", { path: { query: "St. James's Park" }, query: { modes: ["tube", "dlr"] } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/StopPoint/Search/St.%20James's%20Park");
    expect(url.searchParams.getAll("modes")).toEqual(["tube", "dlr"]);
    expect(url.searchParams.has("faresOnly")).toBe(false);
  });

  test("rejects missing path and required query parameters before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new TflClient({ fetch });
    expect(() => client.buildUrl(findEndpoint("BikePoint_Get") ?? SDK_ENDPOINTS[0]!)).toThrow(
      "Missing path parameter: id"
    );
    await expect(client.call("BikePoint_Search", {})).rejects.toThrow("Missing required query parameter: query");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ modeName: "tube" })
    );
    const client = new TflClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Line_MetaModes")).resolves.toEqual({ modeName: "tube" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TflClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.call("AirQuality_Get").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
      expect(error.message).toBe("HTTP 503 for GET /AirQuality");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new TflClient({ fetch, maxRetries: 3 });
    await expect(client.call("Road_Get")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("returns raw text when the payload is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("inbound", { status: 200 }));
    const client = new TflClient({ fetch, maxRetries: 0 });
    await expect(
      client.call("StopPoint_Direction", { path: { id: "940GZZLUASL", toStopPointId: "940GZZLUBNK" } })
    ).resolves.toBe("inbound");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TflClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.call("Road_Get", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new TflClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(findEndpoint("Road_Get") ?? SDK_ENDPOINTS[0]!)).toThrow("Unsupported protocol");
  });

  test("binds every declared operation through operations()", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new TflClient({ fetch });
    const bound = client.operations();
    expect(Object.keys(bound)).toHaveLength(SDK_ENDPOINTS.length);
    await bound["BikePoint_GetAll"]?.();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/BikePoint");
  });

  test("rejects unknown operation ids", async () => {
    const client = new TflClient({ fetch: mockFetch(() => json([])).fetch });
    await expect(client.call("Unknown_Operation")).rejects.toThrow("Unknown operation: Unknown_Operation");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedProperty: true }).success).toBe(false);
    }
    expect(MCP_TOOLS[0]?.name).toBe("accident_stats_get");
  });

  test("handler executes the SDK call with path and query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ matches: [], total: 0 }));
    const tools = createMcpTools(new TflClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "StopPoint_Search");
    if (!tool) {
      throw new Error("StopPoint_Search tool missing");
    }
    const result = await tool.handler({ query: "waterloo", maxResults: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"matches":[],"total":0}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/StopPoint/Search/waterloo");
    expect(url.searchParams.get("maxResults")).toBe("5");
  });

  test("handler reports schema validation failures as tool errors", async () => {
    const server = createMcpServer(new TflClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("bike_point_search", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("Invalid input:")).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new TflClient({ fetch }));
    const failure = await server.callTool("line_meta_modes", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new TflClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
