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
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

const sampleLocation = {
  id: "Q930402719",
  name: "Barcelona",
  subType: "CITY",
  type: "safety-rated-location",
  geoCode: { latitude: 41.385064, longitude: 2.173404 },
  safetyScores: { overall: 45, theft: 44, women: 34 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /safety/safety-rated-locations",
      "GET /safety/safety-rated-locations/by-square",
      "GET /safety/safety-rated-locations/{safety-rated-locationId}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getSafetyRanking sends coordinates, radius and pagination", async () => {
    const payload = { data: [sampleLocation], meta: { count: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getSafetyRanking({
      latitude: 41.397158,
      longitude: 2.160873,
      radius: 2,
      pageLimit: 10,
      pageOffset: 0,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/safety/safety-rated-locations");
    expect(url.searchParams.get("latitude")).toBe("41.397158");
    expect(url.searchParams.get("longitude")).toBe("2.160873");
    expect(url.searchParams.get("radius")).toBe("2");
    expect(url.searchParams.get("page[limit]")).toBe("10");
    expect(url.searchParams.get("page[offset]")).toBe("0");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("getSafetyRankBySquare forwards the bounding box", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = createClient({ fetch });
    const result = await client.getSafetyRankBySquare({ north: 41.39, west: 2.16, south: 41.3, east: 2.17 });
    expect(result).toEqual({ data: [] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/safety/safety-rated-locations/by-square");
    expect(url.searchParams.get("north")).toBe("41.39");
    expect(url.searchParams.get("west")).toBe("2.16");
    expect(url.searchParams.get("south")).toBe("41.3");
    expect(url.searchParams.get("east")).toBe("2.17");
    expect(url.searchParams.get("page[limit]")).toBeNull();
  });

  test("getLocationSafetyRanking encodes the path id and returns the resource", async () => {
    const payload = { data: sampleLocation, meta: { links: { self: "https://example.test" } } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/v1/" });
    const result = await client.getLocationSafetyRanking({ safetyRatedLocationId: "Q 930/402719" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/safety/safety-rated-locations/Q%20930%2F402719");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ status: 429 }] }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSafetyRankBySquare({ north: 1, west: 1, south: 0, east: 2 })).resolves.toEqual({
      data: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ status: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSafetyRanking({ latitude: 1, longitude: 2 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ status: 503 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ status: 400 }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLocationSafetyRanking({ safetyRatedLocationId: "X" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getSafetyRanking({ latitude: 1, longitude: 1 })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getSafetyRanking({ latitude: 1, longitude: 1 }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/safety/safety-rated-locations")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ data: [] }));
    const injected = new OrchidClient({ fetch, accessToken: "a\r\nX-Injected: 1", maxRetries: 0 });
    await expect(injected.getSafetyRanking({ latitude: 1, longitude: 1 })).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /safety/safety-rated-locations",
      "GET /safety/safety-rated-locations/by-square",
      "GET /safety/safety-rated-locations/{safety-rated-locationId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_safety_ranking handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [sampleLocation] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_safety_ranking");
    if (!tool) {
      throw new Error("get_safety_ranking tool missing");
    }
    const result = await tool.handler({ latitude: 41.39, longitude: 2.16, radius: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ data: [sampleLocation] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("radius")).toBe("1");
  });

  test("get_location_safety_ranking validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ status: 404 }] }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_location_safety_ranking", { safetyRatedLocationId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_location_safety_ranking", { safetyRatedLocationId: "Q1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("get_safety_rank_by_square rejects out-of-range radii and unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ data: [] })).fetch }));
    const outOfRange = await server.callTool("get_safety_ranking", { latitude: 1, longitude: 1, radius: 21 });
    expect(outOfRange.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
