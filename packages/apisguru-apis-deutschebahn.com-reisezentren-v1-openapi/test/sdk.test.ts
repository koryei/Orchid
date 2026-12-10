import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type TravelCenter,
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

const berlinCenter: TravelCenter = {
  id: 1049,
  name: "Berlin Hbf",
  address: "Europaplatz 1",
  city: "Berlin",
  postCode: "10557",
  lat: 52.5251,
  lon: 13.3694,
  type: "Reisezentrum",
  openingTimes: { mon: ["08:00 - 19:00"], sun: ["10:00 - 18:00"] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /reisezentren",
      "GET /reisezentren/loc/{lat}/{lon}",
      "GET /reisezentren/loc/{lat}/{lon}/{dist}",
      "GET /reisezentren/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTravelCenters decodes a list and forwards the name filter", async () => {
    const { fetch, calls } = mockFetch(() => json([berlinCenter]));
    const client = new OrchidClient({ fetch });
    const centers = await client.getTravelCenters({ name: "Berlin" });
    expect(centers).toHaveLength(1);
    expect(centers[0]?.name).toBe("Berlin Hbf");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.deutschebahn.com");
    expect(url.pathname).toBe("/reisezentren/v1/reisezentren");
    expect(url.searchParams.get("name")).toBe("Berlin");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getTravelCenters omits an empty name filter", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.getTravelCenters();
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("getTravelCenterByLocation encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(berlinCenter));
    const client = new OrchidClient({ fetch });
    const center = await client.getTravelCenterByLocation(52.5251, 13.3694);
    expect(center.id).toBe(1049);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/reisezentren/v1/reisezentren/loc/52.5251/13.3694"
    );
  });

  test("getTravelCentersInRadius appends the distance segment", async () => {
    const { fetch, calls } = mockFetch(() => json(berlinCenter));
    const client = new OrchidClient({ fetch });
    await client.getTravelCentersInRadius(52.5251, 13.3694, 25);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/reisezentren/v1/reisezentren/loc/52.5251/13.3694/25"
    );
  });

  test("getTravelCenterById sends an Authorization header when an API key is configured", async () => {
    const { fetch, calls } = mockFetch(() => json(berlinCenter));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const center = await client.getTravelCenterById("1049");
    expect(center.city).toBe("Berlin");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/reisezentren/v1/reisezentren/1049");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([berlinCenter])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTravelCenters()).resolves.toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTravelCenterById("1049").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTravelCenterById("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTravelCenters()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTravelCenters({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/reisezentren")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nHost: evil" } });
    await expect(client.getTravelCenters()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /reisezentren",
      "GET /reisezentren/loc/{lat}/{lon}",
      "GET /reisezentren/loc/{lat}/{lon}/{dist}",
      "GET /reisezentren/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_travel_centers handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([berlinCenter]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_travel_centers");
    if (!tool) {
      throw new Error("list_travel_centers tool missing");
    }
    const result = await tool.handler({ name: "Berlin" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([berlinCenter]));
  });

  test("get_travel_center_by_id handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_travel_center_by_id", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_travel_center_by_id", { id: "1049" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("radius tool validates numeric path parameters", async () => {
    const { fetch } = mockFetch(() => json(berlinCenter));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_travel_centers_in_radius", {
      lat: 200,
      lon: 13.3694,
      dist: 10,
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_travel_centers_in_radius", {
      lat: 52.5251,
      lon: 13.3694,
      dist: 10,
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").name).toBe("Berlin Hbf");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
