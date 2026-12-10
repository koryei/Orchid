import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TrafficLoopCount,
  type TrafficLoopsResponse,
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

const COUNTS: TrafficLoopCount[] = [
  { LOOP_ID: 1001, DATETIME: "2016-03-24T13:00:00-08", COUNT: 42 },
  { LOOP_ID: 1001, DATETIME: "2016-03-24T13:15:00-08", COUNT: 37 },
];

const LOOPS: TrafficLoopsResponse = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      properties: { LOOP_ID: 1001, LANE_DIRECTION: "NB", INTERSECTION_ID: 7, ROAD_FACILITYID: "R-1" },
      geometry: { type: "Point", coordinates: [-122.8, 49.1] },
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /TrafficLoopCounts.fmw",
      "GET /TrafficLoops.fmw",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTrafficLoops hits /TrafficLoops.fmw and decodes GeoJSON", async () => {
    const { fetch, calls } = mockFetch(() => json(LOOPS));
    const client = new OrchidClient({ fetch });
    const result = await client.getTrafficLoops();
    expect(result.type).toBe("FeatureCollection");
    expect(result.features?.[0]?.properties.LANE_DIRECTION).toBe("NB");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("http://gis.surrey.ca:8080/fmedatastreaming/TrafficLoopCount/TrafficLoops.fmw");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTrafficLoops forwards proj_epsg as a query param", async () => {
    const { fetch, calls } = mockFetch(() => json(LOOPS));
    const client = createClient({ fetch });
    await client.getTrafficLoops({ proj_epsg: 26910 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/fmedatastreaming/TrafficLoopCount/TrafficLoops.fmw");
    expect(url.searchParams.get("proj_epsg")).toBe("26910");
  });

  test("getTrafficLoopCounts forwards the datetime range", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNTS));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const rows = await client.getTrafficLoopCounts({
      startdatetime: "2016-03-24T13:00:00-08",
      enddatetime: "2016-03-24T14:00:00-08",
    });
    expect(rows).toHaveLength(2);
    expect(rows[0]?.COUNT).toBe(42);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/TrafficLoopCounts.fmw");
    expect(url.searchParams.get("startdatetime")).toBe("2016-03-24T13:00:00-08");
    expect(url.searchParams.get("enddatetime")).toBe("2016-03-24T14:00:00-08");
  });

  test("omits empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json(COUNTS));
    const client = new OrchidClient({ fetch });
    await client.getTrafficLoopCounts({ startdatetime: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.search).toBe("");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COUNTS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTrafficLoopCounts()).resolves.toEqual(COUNTS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTrafficLoops().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTrafficLoops()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTrafficLoops()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTrafficLoops({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/TrafficLoops.fmw")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(LOOPS));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getTrafficLoops()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /TrafficLoopCounts.fmw", "GET /TrafficLoops.fmw"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_traffic_loops handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LOOPS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_traffic_loops");
    if (!tool) {
      throw new Error("get_traffic_loops tool missing");
    }
    const result = await tool.handler({ proj_epsg: 4326 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LOOPS));
  });

  test("get_traffic_loop_counts accepts numeric datetimes and returns rows", async () => {
    const { fetch } = mockFetch(() => json(COUNTS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_traffic_loop_counts", {
      startdatetime: 1458838800,
      enddatetime: 1458842400,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual(COUNTS);
  });

  test("get_traffic_loop_counts rejects unknown fields and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "server error" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const rejected = await server.callTool("get_traffic_loop_counts", { unknown: "x" });
    expect(rejected.isError).toBe(true);
    const failure = await server.callTool("get_traffic_loop_counts", { startdatetime: "2016-03-24T13:00:00-08" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LOOPS)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
