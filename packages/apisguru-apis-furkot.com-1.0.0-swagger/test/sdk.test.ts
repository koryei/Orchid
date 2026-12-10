import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Step,
  type Trip,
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

const TRIPS: Trip[] = [
  { id: "trip-1", name: "Iceland", begin: "2024-06-01T09:00", end: "2024-06-14T18:00" },
  { id: "trip-2", name: "Patagonia", description: "Chile and Argentina" },
];

const STOPS: Step[] = [
  { name: "Reykjavik", coordinates: { lat: 64.1466, lon: -21.9426 }, nights: 1 },
  {
    name: "Vik",
    passthru: false,
    route: { distance: 186000, duration: 9000, mode: "car", polyline: "_p~iF~ps|U" },
  },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /trip",
      "GET /trip/{trip_id}/stop",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listTrips decodes a JSON array and hits /trip on the default server", async () => {
    const { fetch, calls } = mockFetch(() => json(TRIPS));
    const client = new OrchidClient({ fetch });
    const trips: Trip[] = await client.listTrips();
    expect(trips).toEqual(TRIPS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://trips.furkot.com/pub/api/trip");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listTrips sends the OAuth2 bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch, accessToken: "client-token" });
    await client.listTrips();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer client-token");
  });

  test("listTripStops encodes the trip id into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(STOPS));
    const client = new OrchidClient({ fetch });
    const stops = await client.listTripStops("trip 1/2");
    expect(stops).toEqual(STOPS);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/pub/api/trip/trip%201%2F2/stop");
  });

  test("listTripStops rejects an empty trip id without touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch });
    await expect(client.listTripStops("")).rejects.toThrow("trip_id is required");
    expect(calls).toHaveLength(0);
  });

  test("honours a custom base URL when building request URLs", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listTrips();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/trip");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(TRIPS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTrips()).resolves.toEqual(TRIPS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listTrips().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listTripStops("trip-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTrips()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listTrips({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/trip")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /trip", "GET /trip/{trip_id}/stop"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_trips handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TRIPS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_trips");
    if (!tool) {
      throw new Error("list_trips tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(TRIPS));
  });

  test("list_trip_stops handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_trip_stops", { trip_id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("list_trip_stops", { trip_id: "trip-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
