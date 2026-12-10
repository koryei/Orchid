import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PointInfo,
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

const pointInfo: PointInfo = {
  location: { lat: 51.5, lon: -0.12, withinLondonCCZ: true },
  lsoa: { name: "E01000001" },
  parks: [{ distanceMeters: 120, areaSqm: 4200, centroid: { lat: 51.501, lon: -0.121 }, name: "Square" }],
  schools: [],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /@{lat},{lon}",
      "GET /postcodes/{postcode}",
      "GET /usage",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("byPoint interpolates coordinates into the path and sends radius filters", async () => {
    const { fetch, calls } = mockFetch(() => json(pointInfo));
    const client = new OrchidClient({ fetch, userKey: "client-key" });
    const result = await client.byPoint({ lat: 51.5, lon: -0.12, schoolSearchRadius: 800, parkSearchRadius: 300 });
    expect(result).toEqual(pointInfo);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(url.origin).toBe("http://api.citycontext.com");
    expect(url.pathname).toBe("/v1/@51.5,-0.12");
    expect(url.searchParams.get("school_search_radius")).toBe("800");
    expect(url.searchParams.get("park_search_radius")).toBe("300");
    expect(url.searchParams.get("user_key")).toBe("client-key");
  });

  test("byPostcode encodes the postcode and honours a per-call key override", async () => {
    const { fetch, calls } = mockFetch(() => json(pointInfo));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.byPostcode({ postcode: "SW1A 2AA", userKey: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/postcodes/SW1A%202AA");
    expect(url.searchParams.get("user_key")).toBe("call-key");
    expect(url.searchParams.get("school_search_radius")).toBeNull();
  });

  test("usage returns the quota payload", async () => {
    const usage = {
      usage: 12,
      period: "2024-05",
      plan: "free",
      periodStart: "2024-05-01T00:00:00Z",
      periodEnd: "2024-06-01T00:00:00Z",
      allowance: 100,
    };
    const { fetch, calls } = mockFetch(() => json(usage));
    const client = new OrchidClient({ fetch });
    await expect(client.usage()).resolves.toEqual(usage);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/usage");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(pointInfo)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.byPostcode({ postcode: "AB1 2CD" })).resolves.toEqual(pointInfo);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usage().catch((err: unknown) => err);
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
    await expect(client.byPoint({ lat: 0, lon: 0 })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.usage()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.usage({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/usage")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /@{lat},{lon}",
      "GET /postcodes/{postcode}",
      "GET /usage",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("by_postcode handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(pointInfo));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "by_postcode");
    if (!tool) {
      throw new Error("by_postcode tool missing");
    }
    const result = await tool.handler({ postcode: "SW1A 2AA" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(pointInfo);
  });

  test("by_point handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("by_point", { lat: 200, lon: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("by_point", { lat: 51.5, lon: -0.12 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("usage tool is reachable and unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() =>
      json({
        usage: 1,
        period: "2024-05",
        plan: "free",
        periodStart: "2024-05-01T00:00:00Z",
        periodEnd: "2024-06-01T00:00:00Z",
      })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect(server.listTools()).toHaveLength(3);
    const ok = await server.callTool("usage", {});
    expect(ok.isError).toBeUndefined();
    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
  });
});
