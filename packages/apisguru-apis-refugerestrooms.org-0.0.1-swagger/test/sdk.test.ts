import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike, type Restroom } from "../src/client";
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

const SAMPLE: Restroom = {
  id: 1,
  name: "Refuge Restroom",
  street: "123 Main St",
  city: "Oakland",
  state: "CA",
  accessible: true,
  unisex: true,
  directions: "Second floor",
  comment: "Clean",
  latitude: 37.8044,
  longitude: -122.2712,
  updated_at: "2024-01-01T00:00:00.000Z",
  created_at: "2023-01-01T00:00:00.000Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/restrooms",
      "GET /v1/restrooms/by_date",
      "GET /v1/restrooms/by_location",
      "GET /v1/restrooms/search",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getRestrooms hits /v1/restrooms with pagination and filters", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE]));
    const client = new OrchidClient({ fetch });
    const result = await client.getRestrooms({ page: 2, perPage: 5, offset: 1, ada: true, unisex: true });
    expect(result).toEqual([SAMPLE]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.refugerestrooms.org");
    expect(url.pathname).toBe("/api/v1/restrooms");
    expect(url.searchParams.get("page")).toBe("2");
    expect(url.searchParams.get("per_page")).toBe("5");
    expect(url.searchParams.get("offset")).toBe("1");
    expect(url.searchParams.get("ada")).toBe("true");
    expect(url.searchParams.get("unisex")).toBe("true");
  });

  test("getRestroomsByDate forwards day, month, year and updated", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = createClient({ fetch });
    await client.getRestroomsByDate({ day: 4, month: 7, year: 2024, updated: true, perPage: 20 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/restrooms/by_date");
    expect(url.searchParams.get("day")).toBe("4");
    expect(url.searchParams.get("month")).toBe("7");
    expect(url.searchParams.get("year")).toBe("2024");
    expect(url.searchParams.get("updated")).toBe("true");
    expect(url.searchParams.get("per_page")).toBe("20");
    expect(url.searchParams.has("page")).toBe(false);
  });

  test("getRestroomsByLocation sends lat and lng", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.getRestroomsByLocation({ lat: 37.5, lng: -122.25 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/restrooms/by_location");
    expect(url.searchParams.get("lat")).toBe("37.5");
    expect(url.searchParams.get("lng")).toBe("-122.25");
  });

  test("searchRestrooms encodes the query string", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE]));
    const client = new OrchidClient({ fetch });
    const result = await client.searchRestrooms({ query: "cafe & bakery" });
    expect(result).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/restrooms/search");
    expect(url.searchParams.get("query")).toBe("cafe & bakery");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([SAMPLE])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRestrooms()).resolves.toEqual([SAMPLE]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getRestrooms().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRestroomsByDate({ day: 1, month: 1, year: 2024 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRestrooms()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRestrooms({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/restrooms")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injectable = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" } });
    await expect(injectable.getRestrooms()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1/restrooms",
      "GET /v1/restrooms/by_date",
      "GET /v1/restrooms/by_location",
      "GET /v1/restrooms/search",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_restrooms handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_restrooms");
    if (!tool) {
      throw new Error("get_restrooms tool missing");
    }
    const result = await tool.handler({ per_page: 3, unisex: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([SAMPLE]));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("per_page")).toBe("3");
    expect(url.searchParams.get("unisex")).toBe("true");
  });

  test("search_restrooms requires a non-empty query", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_restrooms", { query: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("search_restrooms", { query: "oakland" });
    expect(valid.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("query")).toBe("oakland");
  });

  test("by_date and by_location handlers validate required inputs", async () => {
    const { fetch } = mockFetch(() => json([SAMPLE]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missingDate = await server.callTool("get_restrooms_by_date", { day: 1 });
    expect(missingDate.isError).toBe(true);
    const okDate = await server.callTool("get_restrooms_by_date", { day: 1, month: 2, year: 2024 });
    expect(okDate.isError).toBeUndefined();
    const badLat = await server.callTool("get_restrooms_by_location", { lat: 200, lng: 0 });
    expect(badLat.isError).toBe(true);
    const okLoc = await server.callTool("get_restrooms_by_location", { lat: 10, lng: 20 });
    expect(okLoc.isError).toBeUndefined();
  });

  test("HTTP failures are reported as tool errors and unknown tools are rejected", async () => {
    const { fetch } = mockFetch(() => json({ message: "server error" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_restrooms", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
