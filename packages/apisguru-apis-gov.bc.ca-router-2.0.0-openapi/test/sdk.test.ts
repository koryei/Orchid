import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    expect(keys).toContain("GET /directions.{outputFormat}");
    expect(keys).toContain("POST /truck/distance/betweenPairs.{outputFormat}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRoute expands the outputFormat path parameter and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ route: [], distance: 0 }));
    const client = new OrchidClient({ fetch, apiKey: "key-123" });
    const result = await client.getRoute("json", {
      points: "-123.36962,48.40892,-123.355745,48.426206",
      criteria: "fastest",
      distanceUnit: "km",
      outputSRS: 4326,
    });
    expect(result).toEqual({ route: [], distance: 0 });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/route.json");
    expect(url.searchParams.get("points")).toBe("-123.36962,48.40892,-123.355745,48.426206");
    expect(url.searchParams.get("criteria")).toBe("fastest");
    expect(url.searchParams.get("outputSRS")).toBe("4326");
    expect(calls[0]?.headers.get("apikey")).toBe("key-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("postDistanceBetweenPairs sends a JSON body and the pairs query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ pairs: [] }));
    const client = createClient({ fetch });
    await client.postDistanceBetweenPairs("json", {
      fromPoints: "-123.70794,48.77869",
      toPoints: "-124.972951,49.715181",
      maxPairs: 2,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/distance/betweenPairs.json");
    expect(url.searchParams.get("maxPairs")).toBe("2");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      fromPoints: "-123.70794,48.77869",
      toPoints: "-124.972951,49.715181",
      maxPairs: 2,
    });
  });

  test("getTruckDistance uses the truck path and truck parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ distance: 12.5 }));
    const client = new OrchidClient({ fetch, baseUrl: "https://routertst.api.gov.bc.ca/" });
    await client.getTruckDistance("json", {
      points: "-123.36962,48.40892,-123.355745,48.426206",
      truckRouteMultiplier: 9,
      partition: "isTruckRoute,locality",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://routertst.api.gov.bc.ca");
    expect(url.pathname).toBe("/truck/distance.json");
    expect(url.searchParams.get("truckRouteMultiplier")).toBe("9");
    expect(url.searchParams.get("partition")).toBe("isTruckRoute,locality");
  });

  test("returns raw text for kml output", async () => {
    const { fetch } = mockFetch(
      () => new Response("<kml><Placemark/></kml>", { status: 200, headers: { "Content-Type": "application/vnd.google-earth.kml+xml" } })
    );
    const client = new OrchidClient({ fetch });
    await expect(client.getDirections("kml", { points: "1,2,3,4" })).resolves.toBe("<kml><Placemark/></kml>");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ distance: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDistance("json", { points: "1,2,3,4" })).resolves.toEqual({ distance: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOptimalRoute("json", { points: "1,2,3,4" }).catch((err: unknown) => err);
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
    await expect(client.getTruckRoute("json", { points: "1,2,3,4" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDirections("json", { points: "1,2,3,4" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRoute("json", { points: "1,2,3,4" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/route.json")).toThrow("Unsupported protocol");
    const ok = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(ok.call("getRoute", { points: "1,2" })).rejects.toThrow("Missing path parameter: outputFormat");
    await expect(ok.call("unknownOperation", {})).rejects.toThrow("Unknown operation");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(24);
    expect(new Set(keys).size).toBe(24);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("route tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ distance: 8.2, time: 900 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_route");
    if (!tool) {
      throw new Error("get_route tool missing");
    }
    const result = await tool.handler({ outputFormat: "json", points: "-123.36962,48.40892,-123.355745,48.426206" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"distance":8.2,"time":900}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/route.json");
  });

  test("between-pairs tool handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_distance_between_pairs", { outputFormat: "json" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_distance_between_pairs", {
      outputFormat: "json",
      fromPoints: "-123.70794,48.77869",
      toPoints: "-124.972951,49.715181",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(24);
  });
});
