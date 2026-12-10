import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const sampleResponse = {
  flightEmissions: [
    {
      emissionsGramsPerPax: { business: 200000, economy: 100000, first: 300000, premiumEconomy: 150000 },
      flight: {
        departureDate: { year: 2025, month: 6, day: 1 },
        destination: "JFK",
        flightNumber: 324,
        operatingCarrierCode: "AA",
        origin: "LHR",
      },
    },
  ],
  modelVersion: { major: 1, minor: 2, patch: 3, dated: "2025-01-01" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/flights:computeFlightEmissions",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("travelimpactmodel.flights.computeFlightEmissions");
  });
});

describe("OrchidClient", () => {
  test("computeFlightEmissions posts JSON to the documented path and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.computeFlightEmissions({
      flights: [{ origin: "LHR", destination: "JFK", flightNumber: 324, operatingCarrierCode: "AA" }],
    });
    expect(result).toEqual(sampleResponse);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe("https://travelimpactmodel.googleapis.com/v1/flights:computeFlightEmissions");
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      flights: [{ origin: "LHR", destination: "JFK", flightNumber: 324, operatingCarrierCode: "AA" }],
    });
  });

  test("forwards Google API query parameters and the configured credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    await client.computeFlightEmissions(
      { flights: [] },
      { alt: "json", prettyPrint: true, quotaUser: "user-1", fields: "flightEmissions" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("access_token")).toBe("client-token");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("fields")).toBe("flightEmissions");
  });

  test("per-call credentials override constructor credentials and custom base URLs are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiKey: "client-key" });
    await client.computeFlightEmissions({}, { key: "call-key", xgafv: "2" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/flights:computeFlightEmissions");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json(sampleResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.computeFlightEmissions({})).resolves.toEqual(sampleResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { status: "UNAVAILABLE" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.computeFlightEmissions({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { status: "UNAVAILABLE" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 INVALID_ARGUMENT responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { status: "INVALID_ARGUMENT" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.computeFlightEmissions({})).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.computeFlightEmissions({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.computeFlightEmissions({}, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-HTTP base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/flights:computeFlightEmissions")).toThrow("Unsupported protocol");
    const evil = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => evil.buildUrl("//attacker.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v1/flights:computeFlightEmissions"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("compute_flight_emissions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "compute_flight_emissions");
    if (!tool) {
      throw new Error("compute_flight_emissions tool missing");
    }
    const result = await tool.handler({ flights: [{ origin: "LHR", destination: "JFK" }] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleResponse));
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ flights: [{ origin: "LHR", destination: "JFK" }] });
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { status: "PERMISSION_DENIED" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("compute_flight_emissions", { flights: "not-an-array" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("compute_flight_emissions", { flights: [] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
