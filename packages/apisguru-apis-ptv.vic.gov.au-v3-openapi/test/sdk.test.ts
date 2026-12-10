import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PtvClient,
  SDK_ENDPOINTS,
  buildUrl,
  createClient,
  type FetchLike,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

interface CapturedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface MockResponse {
  readonly status?: number;
  readonly body?: string;
  readonly headers?: Record<string, string>;
}

function mockFetch(responses: MockResponse[]): { fetch: FetchLike; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  let index = 0;
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({ url: input, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    const next = responses[Math.min(index, responses.length - 1)] ?? {};
    index += 1;
    return new Response(next.body ?? "", {
      status: next.status ?? 200,
      headers: next.headers ?? { "content-type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("SDK endpoint manifest", () => {
  test("declares 26 unique PTV v3 operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(26);
    const keys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    expect(keys.size).toBe(26);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });

  test("MCP tools cover every SDK endpoint exactly", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) expect(mcpKeys.has(key)).toBe(true);
  });
});

describe("PtvClient", () => {
  test("lists route types and appends the developer id", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ route_types: [{ route_type: 0 }], status: { health: 1 } }) }]);
    const client = createClient({ baseUrl: "https://timetable.test", devid: "dev-1", fetch });
    const result = await client.routeTypes();
    expect(result.route_types?.length).toBe(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/route_types");
    expect(url.searchParams.get("devid")).toBe("dev-1");
  });

  test("serialises array query parameters as comma separated values", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ departures: [] }) }]);
    const client = new PtvClient({ baseUrl: "https://timetable.test", fetch });
    await client.departuresForStop(0, 1234, { platform_numbers: [1, 2], expand: ["Run", "Stop"], max_results: 5 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/departures/route_type/0/stop/1234");
    expect(url.searchParams.get("platform_numbers")).toBe("1,2");
    expect(url.searchParams.get("expand")).toBe("Run,Stop");
    expect(url.searchParams.get("max_results")).toBe("5");
  });

  test("signs the request path when a signature function is configured", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ outlets: [] }) }]);
    const seen: string[] = [];
    const client = createClient({
      baseUrl: "https://timetable.test",
      devid: "dev-1",
      signature: (requestPath) => {
        seen.push(requestPath);
        return "signed-value";
      },
      fetch,
    });
    await client.outlets(10);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("signature")).toBe("signed-value");
    expect(seen[0]).toBe("/v3/outlets?max_results=10&devid=dev-1");
  });

  test("builds geo coordinate and composite path segments", async () => {
    const { fetch, calls } = mockFetch([
      { body: JSON.stringify({ outlets: [] }) },
      { body: JSON.stringify({ stops: [] }) },
      { body: JSON.stringify({ departures: [] }) },
    ]);
    const client = createClient({ baseUrl: "https://timetable.test", fetch });
    await client.outletsNear(-37.818, 144.967, 300, 5);
    await client.stopsNear(-37.818, 144.967, { route_types: [0, 1] });
    await client.patternForRun("1234-ABC", 0, { expand: ["Disruption"] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/outlets/location/-37.818,144.967");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v3/stops/location/-37.818,144.967");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("route_types")).toBe("0,1");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v3/pattern/run/1234-ABC/route_type/0");
  });

  test("rejects traversal attempts and missing path parameters", () => {
    expect(() => buildUrl("https://timetable.test", "/v3/search/{search_term}", { search_term: "../admin" })).toThrow();
    expect(() => buildUrl("https://timetable.test", "/v3/search/{search_term}", {})).toThrow();
    expect(() => buildUrl("ftp://timetable.test", "/v3/routes")).toThrow();
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch([
      { status: 429, headers: { "retry-after": "0" }, body: "slow down" },
      { body: JSON.stringify({ route_types: [{ route_type: 1, route_type_name: "Tram" }] }) },
    ]);
    const client = createClient({ baseUrl: "https://timetable.test", fetch, baseDelayMs: 1 });
    const result = await client.routeTypes();
    expect(result.route_types?.[0]?.route_type_name).toBe("Tram");
    expect(calls.length).toBe(2);
  });

  test("throws ApiError for a non-retryable failure", async () => {
    const { fetch } = mockFetch([{ status: 403, body: JSON.stringify({ message: "Access Denied" }) }]);
    const client = createClient({ baseUrl: "https://timetable.test", fetch, baseDelayMs: 1 });
    const failure = client.routeTypes();
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    try {
      await failure;
    } catch (error) {
      expect((error as ApiError).status).toBe(403);
    }
  });

  test("rejects CRLF header injection", () => {
    expect(() => createClient({ headers: { "X-Test": "a\r\nX-Evil: 1" } })).toThrow();
  });

  test("aborts the request when the timeout elapses", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = createClient({ baseUrl: "https://timetable.test", fetch: hanging, timeoutMs: 5, maxRetries: 0 });
    await expect(client.routeTypes()).rejects.toThrow();
  });
});

describe("MCP server tools", () => {
  test("exposes a strict schema and handler for every tool", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.handler).toBe("function");
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(entry.description.length).toBeGreaterThan(0);
    }
  });

  test("invokes the SDK client through a tool handler", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ disruption: { disruption_id: 5 } }) }]);
    const context = createToolContext({ baseUrl: "https://timetable.test", fetch });
    const result = await callTool("ptv_disruption", { disruption_id: 5 }, context);
    expect(result).toEqual({ disruption: { disruption_id: 5 } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/disruptions/5");
  });

  test("rejects unknown tools and invalid input", async () => {
    const context = createToolContext({ baseUrl: "https://timetable.test", fetch: mockFetch([{ body: "{}" }]).fetch });
    await expect(callTool("ptv_missing", {}, context)).rejects.toThrow("Unknown MCP tool");
    await expect(callTool("ptv_disruption", { disruption_id: "abc" }, context)).rejects.toThrow();
    await expect(callTool("ptv_routeTypes", { extra: 1 }, context)).rejects.toThrow();
  });

  test("passes expand options through the stopping pattern tool", async () => {
    const { fetch, calls } = mockFetch([{ body: JSON.stringify({ departures: [] }) }]);
    const context = createToolContext({ baseUrl: "https://timetable.test", fetch });
    await callTool(
      "ptv_patternByRun",
      { run_ref: "run-1", route_type: 1, expand: ["Run", "Direction"], include_skipped_stops: true },
      context
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/pattern/run/run-1/route_type/1");
    expect(url.searchParams.get("expand")).toBe("Run,Direction");
    expect(url.searchParams.get("include_skipped_stops")).toBe("true");
  });
});
