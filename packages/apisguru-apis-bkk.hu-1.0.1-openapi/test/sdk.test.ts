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

const envelope = { code: 200, status: "OK", text: "OK", version: 3, data: { class: "entryWithReferences" } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(23);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain("GET /{dialect}/api/where/statistics");
    expect(keys).toContain("POST /{dialect}/api/where/onboard-depart-search");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getStatistics resolves the dialect path segment and API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "OK" }));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.getStatistics({ dialect: "otp", appVersion: "1.1.abc", version: "3" });
    expect(JSON.stringify(result)).toBe("{\"result\":\"OK\"}");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/query/v1/ws/otp/api/where/statistics");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("appVersion")).toBe("1.1.abc");
    expect(url.searchParams.get("version")).toBe("3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVehiclesForStop sends the stop id and the If-Modified-Since header", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope));
    const client = createClient({ fetch });
    await client.getVehiclesForStop({
      dialect: "mobile",
      stopId: "BKK_F01081",
      ifModifiedSinceHeader: "Fri, 21 Jan 2022 09:48:43 GMT+01:00",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/query/v1/ws/mobile/api/where/vehicles-for-stop");
    expect(url.searchParams.get("stopId")).toBe("BKK_F01081");
    expect(calls[0]?.headers.get("If-Modified-Since")).toBe(
      "Fri, 21 Jan 2022 09:48:43 GMT+01:00"
    );
  });

  test("getVehiclesForRoute repeats array query values", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope));
    const client = new OrchidClient({ fetch });
    await client.getVehiclesForRoute({ dialect: "otp", routeId: ["BKK_3040", "BKK_3060"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("routeId")).toEqual(["BKK_3040", "BKK_3060"]);
  });

  test("searchForOnboardDepartVehicles posts a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope));
    const client = new OrchidClient({ fetch });
    await client.searchForOnboardDepartVehicles({
      dialect: "otp",
      positions: [{ lat: 47.497313, lon: 19.064683, timestamp: 1644829176, accuracy: 100 }],
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([
      { lat: 47.497313, lon: 19.064683, timestamp: 1644829176, accuracy: 100 },
    ]);
  });

  test("planTrip serialises mode arrays and planner options", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope));
    const client = new OrchidClient({ fetch });
    await client.planTrip({
      dialect: "otp",
      fromPlace: "Home::47.4985,19.0551",
      toPlace: "Work::BKK:CSF00195",
      mode: ["TRANSIT", "WALK"],
      optimize: "BEST",
      walkProfile: "MID",
      arriveBy: true,
      numItineraries: 5,
      includeReferences: ["routes", "stops"],
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("mode")).toEqual(["TRANSIT", "WALK"]);
    expect(url.searchParams.getAll("includeReferences")).toEqual(["routes", "stops"]);
    expect(url.searchParams.get("fromPlace")).toBe("Home::47.4985,19.0551");
    expect(url.searchParams.get("arriveBy")).toBe("true");
    expect(url.searchParams.get("numItineraries")).toBe("5");
  });

  test("bookingRedirect exposes the redirect target", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 302, headers: { Location: "https://bkk.hu/booking" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.bookingRedirect({ dialect: "otp", tripId: "BKK_ADF5443" });
    expect(result.status).toBe(302);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("tripId")).toBe("BKK_ADF5443");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(envelope)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getMetadata({ dialect: "otp" });
    expect(result.status).toBe("OK");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStatistics({ dialect: "otp" }).catch((err: unknown) => err);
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
    await expect(client.getReferences({ dialect: "otp" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBicycleRentalStations({ dialect: "otp" })).rejects.toThrow(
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
    await expect(
      client.getStatistics({ dialect: "otp" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/{dialect}/api/where/statistics", { dialect: "otp" })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/{dialect}/api/where/statistics", { dialect: "../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => safe.buildUrl("/{dialect}/api/where/statistics")).toThrow(
      "Missing required path parameter"
    );
  });

  test("keeps a custom base path when building URLs", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/root/" });
    const url = client.buildUrl("/{dialect}/api/where/statistics", { dialect: "mobile" });
    expect(url.toString()).toBe("https://example.test/root/mobile/api/where/statistics");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_statistics handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "OK" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_statistics");
    if (!tool) {
      throw new Error("get_statistics tool missing");
    }
    const result = await tool.handler({ dialect: "otp" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"result\":\"OK\"}");
    expect(calls).toHaveLength(1);
  });

  test("plan_trip handler validates input and forwards planner params", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("plan_trip", { dialect: "otp", mode: ["WALK"] });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("plan_trip", {
      dialect: "otp",
      fromPlace: "A::47.5,19.05",
      toPlace: "B::47.51,19.06",
      mode: ["TRANSIT", "WALK"],
      optimize: "TRANSFERS",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/query/v1/ws/otp/api/where/plan-trip");
    expect(url.searchParams.getAll("mode")).toEqual(["TRANSIT", "WALK"]);
    expect(url.searchParams.get("optimize")).toBe("TRANSFERS");
  });

  test("HTTP failures are reported as tool errors with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("get_references", { dialect: "otp" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
