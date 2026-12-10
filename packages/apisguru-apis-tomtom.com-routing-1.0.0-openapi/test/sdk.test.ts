import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  REACHABLE_RANGE_PATH,
  ROUTE_PATH,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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

const RANGE_PATH = { versionNumber: 1, origin: "52.50931,13.42936", contentType: "json" } as const;
const ROUTE_PATH_PARAMS = {
  versionNumber: 1,
  locations: "52.50931,13.42936:52.50274,13.43872",
  contentType: "json",
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${REACHABLE_RANGE_PATH}`,
      `POST ${REACHABLE_RANGE_PATH}`,
      `GET ${ROUTE_PATH}`,
      `POST ${ROUTE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("calculateReachableRange builds the path and forwards query params and the API key", async () => {
    const payload = { reachableRange: { boundary: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch, apiKey: "tomtom-key" });
    const result = await client.calculateReachableRange(RANGE_PATH, {
      fuelBudgetInLiters: 10,
      routeType: "eco",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.tomtom.com");
    expect(url.pathname).toBe("/routing/1/calculateReachableRange/52.50931%2C13.42936/json");
    expect(url.searchParams.get("key")).toBe("tomtom-key");
    expect(url.searchParams.get("fuelBudgetInLiters")).toBe("10");
    expect(url.searchParams.get("routeType")).toBe("eco");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBeNull();
  });

  test("calculateReachableRangePost serialises the POST body and keeps query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, apiKey: "k" });
    await client.calculateReachableRangePost(
      { ...RANGE_PATH, contentType: "xml" },
      { supportingPoints: [{ latitude: 52.5093, longitude: 13.42936 }], avoidVignette: ["AUS"] },
      { energyBudgetInkWh: 43, vehicleEngineType: "electric" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      supportingPoints: [{ latitude: 52.5093, longitude: 13.42936 }],
      avoidVignette: ["AUS"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/routing/1/calculateReachableRange/52.50931%2C13.42936/xml");
    expect(url.searchParams.get("energyBudgetInkWh")).toBe("43");
    expect(url.searchParams.get("vehicleEngineType")).toBe("electric");
  });

  test("calculateRoute returns XML payloads verbatim as text", async () => {
    const xml = "<calculateRouteResponse/>";
    const { fetch, calls } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.calculateRoute(
      { ...ROUTE_PATH_PARAMS, contentType: "xml" },
      { traffic: true, maxAlternatives: 2 }
    );
    expect(result).toBe(xml);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/routing/1/calculateRoute/52.50931%2C13.42936%3A52.50274%2C13.43872/xml"
    );
    expect(url.searchParams.get("traffic")).toBe("true");
    expect(url.searchParams.get("maxAlternatives")).toBe("2");
    expect(url.searchParams.get("key")).toBeNull();
  });

  test("calculateRoutePost sends avoidAreas in the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ routes: [] }));
    const client = new OrchidClient({ fetch });
    await client.calculateRoutePost(ROUTE_PATH_PARAMS, {
      avoidAreas: {
        rectangles: [
          {
            northEastCorner: { latitude: 48.90309, longitude: 2.41115 },
            southWestCorner: { latitude: 48.81851, longitude: 2.26593 },
          },
        ],
      },
    });
    expect(calls[0]?.method).toBe("POST");
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.avoidAreas.rectangles).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ routes: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.calculateRoute(ROUTE_PATH_PARAMS)).resolves.toEqual({ routes: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.calculateReachableRange(RANGE_PATH).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detailedError: "bad key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.calculateRoute(ROUTE_PATH_PARAMS)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.calculateReachableRange(RANGE_PATH)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.calculateReachableRange(RANGE_PATH, {}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(ROUTE_PATH, { versionNumber: 1, locations: "a,b", contentType: "json" })).toThrow(
      "Unsupported protocol"
    );
    const safeClient = new OrchidClient();
    expect(() =>
      safeClient.buildUrl(ROUTE_PATH, { versionNumber: 1, locations: "../../admin", contentType: "json" })
    ).toThrow("Unsafe path parameter");
    expect(() => safeClient.buildUrl(ROUTE_PATH, { versionNumber: 1, contentType: "json" })).toThrow(
      "Missing required path parameter: locations"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})) as unknown as FetchLike,
      headers: { "X-Bad": "value\r\nInjected: yes" },
      maxRetries: 0,
    });
    await expect(client.calculateReachableRange(RANGE_PATH)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      `GET ${REACHABLE_RANGE_PATH}`,
      `POST ${REACHABLE_RANGE_PATH}`,
      `GET ${ROUTE_PATH}`,
      `POST ${ROUTE_PATH}`,
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("calculate_route handler executes the SDK call with mapped query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ routes: [{ summary: {} }] }));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "calculate_route");
    if (!tool) {
      throw new Error("calculate_route tool missing");
    }
    const result = await tool.handler({
      versionNumber: 1,
      locations: "52.50931,13.42936:52.50274,13.43872",
      contentType: "json",
      departureAt: "2024-01-01T10:00:00Z",
      traffic: false,
      maxAlternatives: 3,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"routes":[{"summary":{}}]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("departAt")).toBe("2024-01-01T10:00:00Z");
    expect(url.searchParams.get("traffic")).toBe("false");
    expect(url.searchParams.get("maxAlternatives")).toBe("3");
    expect(url.searchParams.get("key")).toBe("k");
  });

  test("calculate_reachable_range_post validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detailedError: { message: "forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("calculate_reachable_range_post", {
      versionNumber: 2,
      origin: "52.5,13.4",
      contentType: "json",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("calculate_reachable_range_post", {
      versionNumber: 1,
      origin: "52.5,13.4",
      contentType: "json",
      postData: { allowVignette: ["AUS"] },
      fuelBudgetInLiters: 5,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("calculate_route_post forwards the postData body", async () => {
    const { fetch, calls } = mockFetch(() => json({ routes: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("calculate_route_post", {
      versionNumber: 1,
      locations: "52.5,13.4:52.6,13.5",
      contentType: "json",
      postData: { avoidVignette: ["CHE"] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ avoidVignette: ["CHE"] });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
