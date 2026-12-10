import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HotelRatingsClient,
  SDK_ENDPOINTS,
  createClient,
  joinIds,
  type FetchLike,
  type SuccessSentiments,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer } from "../src/mcp";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

interface Mock {
  readonly fetch: FetchLike;
  readonly calls: Captured[];
}

function mockFetch(responses: readonly Response[]): Mock {
  const calls: Captured[] = [];
  const queue = [...responses];
  const fetchFn: FetchLike = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    const next = queue.shift();
    if (!next) {
      throw new Error("mock fetch ran out of queued responses");
    }
    return next;
  };
  return { fetch: fetchFn, calls };
}

const SAMPLE: SuccessSentiments = {
  data: [
    {
      hotelId: "TELONMFS",
      numberOfRatings: 2666,
      numberOfReviews: 2667,
      overallRating: 81,
      type: "hotelSentiment",
      sentiments: { service: 80, staff: 89, valueForMoney: 75 },
    },
  ],
  meta: { count: 1, links: { self: "https://test.api.amadeus.com/v2/e-reputation/hotel-sentiments" } },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("declares every operation of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(1);
    const [endpoint] = SDK_ENDPOINTS;
    expect(endpoint?.method).toBe("GET");
    expect(endpoint?.path).toBe("/e-reputation/hotel-sentiments");
    expect(endpoint?.operationId).toBe("getSentimentsByHotelIds");
    expect(endpoint?.params.map((param) => param.name)).toEqual(["hotelIds"]);
  });

  test("createClient returns a HotelRatingsClient with the documented base URL", () => {
    const client = createClient();
    expect(client).toBeInstanceOf(HotelRatingsClient);
    expect(client.baseUrl).toBe("https://test.api.amadeus.com/v2");
  });
});

describe("HotelRatingsClient.getSentimentsByHotelIds", () => {
  test("sends GET with the hotelIds query and a bearer token", async () => {
    const mock = mockFetch([jsonResponse(SAMPLE)]);
    const client = new HotelRatingsClient({ accessToken: "token-123", fetch: mock.fetch });

    const result = await client.getSentimentsByHotelIds({ hotelIds: ["TELONMFS"] });

    expect(result.data[0]?.hotelId).toBe("TELONMFS");
    expect(result.data[0]?.overallRating).toBe(81);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe(
      "https://test.api.amadeus.com/v2/e-reputation/hotel-sentiments?hotelIds=TELONMFS"
    );
    expect(call?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(call?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
  });

  test("accepts a comma-separated string and joins id lists", async () => {
    const mock = mockFetch([jsonResponse(SAMPLE), jsonResponse(SAMPLE)]);
    const client = new HotelRatingsClient({ fetch: mock.fetch });

    await client.getSentimentsByHotelIds({ hotelIds: "TELONMFS, ADNYCCTB" });
    await client.getSentimentsByHotelIds({ hotelIds: ["TELONMFS", "ADNYCCTB", "PARABC12"] });

    expect(joinIds("TELONMFS, ADNYCCTB")).toBe("TELONMFS,ADNYCCTB");
    expect(mock.calls[0]?.url).toContain("hotelIds=TELONMFS%2CADNYCCTB");
    expect(mock.calls[1]?.url).toContain("hotelIds=TELONMFS%2CADNYCCTB%2CPARABC12");
  });

  test("rejects more than three hotel ids before hitting the network", async () => {
    const mock = mockFetch([]);
    const client = new HotelRatingsClient({ fetch: mock.fetch });

    await expect(
      client.getSentimentsByHotelIds({ hotelIds: ["A1", "A2", "A3", "A4"] })
    ).rejects.toThrow("at most 3");
    expect(mock.calls).toHaveLength(0);
  });

  test("retries a 429 response honouring Retry-After", async () => {
    const mock = mockFetch([
      jsonResponse({ errors: [{ code: 28, status: 429, title: "RATE LIMIT" }] }, 429, {
        "Retry-After": "0",
      }),
      jsonResponse(SAMPLE),
    ]);
    const client = new HotelRatingsClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const result = await client.getSentimentsByHotelIds({ hotelIds: "TELONMFS" });

    expect(result.data).toHaveLength(1);
    expect(mock.calls).toHaveLength(2);
  });

  test("throws ApiError with the upstream status for a 401", async () => {
    const mock = mockFetch([
      jsonResponse(
        { errors: [{ code: 20, detail: "Query unauthorized", status: 401, title: "RESTRICTED" }] },
        401
      ),
    ]);
    const client = new HotelRatingsClient({ fetch: mock.fetch, maxRetries: 0 });

    const error = await client.getSentimentsByHotelIds({ hotelIds: "TELONMFS" }).catch((e) => e);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(401);
    expect((error as ApiError).body).toEqual({
      errors: [{ code: 20, detail: "Query unauthorized", status: 401, title: "RESTRICTED" }],
    });
  });

  test("blocks CRLF header injection", async () => {
    const mock = mockFetch([jsonResponse(SAMPLE)]);
    const client = new HotelRatingsClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "a\r\nInjected: 1" },
    });

    await expect(client.getSentimentsByHotelIds({ hotelIds: "TELONMFS" })).rejects.toThrow("CRLF");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per SDK endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
      expect(typeof tool?.handler).toBe("function");
    }
  });

  test("schema is strict: unknown keys and empty ids are rejected", () => {
    const [tool] = MCP_TOOLS;
    expect(tool?.inputSchema.safeParse({ hotelIds: "TELONMFS" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ hotelIds: "" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ hotelIds: "TELONMFS", extra: 1 }).success).toBe(false);
  });

  test("handler executes the bound SDK call and returns JSON text content", async () => {
    const mock = mockFetch([jsonResponse(SAMPLE)]);
    const server = createMcpServer(new HotelRatingsClient({ fetch: mock.fetch }));
    const tool = server.tools[0];
    if (!tool) {
      throw new Error("missing MCP tool");
    }

    const result = await server.callTool(tool.name, { hotelIds: ["TELONMFS"] });

    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.type).toBe("text");
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
    expect(mock.calls[0]?.url).toContain("hotel-sentiments?hotelIds=TELONMFS");
  });

  test("handler surfaces upstream API errors as isError content", async () => {
    const mock = mockFetch([jsonResponse({ errors: [{ code: 141, status: 500, title: "SYSTEM ERROR" }] }, 500)]);
    const server = createMcpServer(new HotelRatingsClient({ fetch: mock.fetch, maxRetries: 0 }));
    const tool = server.tools[0];
    if (!tool) {
      throw new Error("missing MCP tool");
    }

    const result = await server.callTool(tool.name, { hotelIds: "TELONMFS" });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("500");
  });

  test("handler reports validation errors as isError content", async () => {
    const [tool] = MCP_TOOLS;
    if (!tool) {
      throw new Error("missing MCP tool");
    }
    const result = await tool.handler({ hotelIds: 42 });

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.length).toBeGreaterThan(0);
  });

  test("unknown tool names return an isError result", async () => {
    const result = await MCP_SERVER.callTool("does_not_exist", {});

    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unknown tool");
  });
});
