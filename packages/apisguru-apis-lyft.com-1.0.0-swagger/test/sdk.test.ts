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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SPEC_KEYS = [
  "GET /cost",
  "GET /drivers",
  "GET /eta",
  "GET /profile",
  "GET /rides",
  "POST /rides",
  "GET /rides/{id}",
  "POST /rides/{id}/cancel",
  "PUT /rides/{id}/destination",
  "PUT /rides/{id}/rating",
  "GET /rides/{id}/receipt",
  "GET /ridetypes",
  "PUT /sandbox/primetime",
  "PUT /sandbox/rides/{id}",
  "PUT /sandbox/ridetypes",
  "PUT /sandbox/ridetypes/{ride_type}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(SPEC_KEYS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SPEC_KEYS.length);
  });
});

describe("OrchidClient", () => {
  test("getEta sends required query params to /eta", async () => {
    const payload = { eta_estimates: [{ ride_type: "lyft", eta_seconds: 120 }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getEta({ lat: 37.78, lng: -122.42 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.lyft.com");
    expect(url.pathname).toBe("/v1/eta");
    expect(url.searchParams.get("lat")).toBe("37.78");
    expect(url.searchParams.get("lng")).toBe("-122.42");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCost forwards optional destination and ride type", async () => {
    const { fetch, calls } = mockFetch(() => json({ cost_estimates: [] }));
    const client = createClient({ fetch, accessToken: "secret-token" });
    await client.getCost({
      startLat: 1.5,
      startLng: 2.5,
      endLat: 3.5,
      endLng: 4.5,
      rideType: "lyft_plus",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/cost");
    expect(url.searchParams.get("start_lat")).toBe("1.5");
    expect(url.searchParams.get("start_lng")).toBe("2.5");
    expect(url.searchParams.get("end_lat")).toBe("3.5");
    expect(url.searchParams.get("end_lng")).toBe("4.5");
    expect(url.searchParams.get("ride_type")).toBe("lyft_plus");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getRide encodes path params and getProfile sends no query", async () => {
    const { fetch, calls } = mockFetch(() => json({ ride_id: "abc" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getRide("ab c/1");
    await client.getProfile();
    expect(calls[0]?.url).toBe("https://example.test/api/rides/ab%20c%2F1");
    expect(calls[1]?.url).toBe("https://example.test/api/profile");
  });

  test("newRide posts a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ ride_id: "r1", status: "pending" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.newRide({
      ride_type: "lyft",
      origin: { lat: 1, lng: 2 },
      destination: { lat: 3, lng: 4, address: "Main St" },
    });
    expect(result).toEqual({ ride_id: "r1", status: "pending" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      ride_type: "lyft",
      origin: { lat: 1, lng: 2 },
      destination: { lat: 3, lng: 4, address: "Main St" },
    });
  });

  test("cancelRide returns undefined for an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.cancelRide("ride-1", { cancel_confirmation_token: "tok" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/rides/ride-1/cancel");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "u1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getProfile()).resolves.toEqual({ id: "u1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRideTypes({ lat: 1, lng: 2 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad_parameter" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDrivers({ lat: 1, lng: 2 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRideReceipt("r1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRide("r1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://api.lyft.com/v1" });
    expect(() => client.buildUrl("/eta")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_KEYS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_eta handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ eta_estimates: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_eta");
    if (!tool) {
      throw new Error("get_eta tool missing");
    }
    const result = await tool.handler({ lat: 1, lng: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"eta_estimates\":[]}");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad_parameter" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_rides", { startTime: 42 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_rides", { startTime: "2015-01-01T00:00:00+00:00" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("path parameters are forwarded by the sandbox tools", async () => {
    const { fetch, calls } = mockFetch(() => json({ ride_id: "r9", status: "accepted" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("set_ride_status", { id: "r9", status: "accepted" });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/sandbox/rides/r9");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools and empty listings are handled", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_KEYS.length);
    expect(server.name).toBe("apisguru-apis-lyft.com-1.0.0-swagger");
  });
});
