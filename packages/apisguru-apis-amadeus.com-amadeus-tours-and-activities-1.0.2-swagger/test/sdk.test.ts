import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ActivitiesSearchResponse,
  type ActivityResponse,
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

const prado = {
  bookingLink: "https://b2c.mla.cloud/c/QCejqyor?c=2WxbgL36",
  geoCode: { latitude: 40.414, longitude: -3.691 },
  id: "23642",
  name: "Skip-the-line tickets to the Prado Museum",
  pictures: ["https://images.musement.com/cover/0001/07/prado-museum-tickets_header-6456.jpeg?w=500"],
  price: { amount: "16.00", currencyCode: "EUR" },
  rating: "4.500000",
  self: { href: "https://test.api.amadeus.com/v1/shopping/activities/23642", methods: ["GET" as const] },
  shortDescription: "Book your tickets for the Prado Museum in Madrid.",
  type: "activity",
};

const searchResponse: ActivitiesSearchResponse = {
  data: [prado],
  meta: {
    count: 1,
    links: {
      self: "https://test.api.amadeus.com/v1/shopping/activities?longitude=-3.69170868&latitude=40.41436995&radius=1",
    },
  },
};

const activityResponse: ActivityResponse = {
  data: prado,
  meta: { self: "https://test.api.amadeus.com/v1/shopping/activities/23642" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /shopping/activities",
      "GET /shopping/activities/by-square",
      "GET /shopping/activities/{activityId}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listActivities hits /shopping/activities with latitude, longitude and radius", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listActivities({ latitude: 41.397158, longitude: 2.160873, radius: 2 });
    expect(result).toEqual(searchResponse);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/shopping/activities");
    expect(url.searchParams.get("latitude")).toBe("41.397158");
    expect(url.searchParams.get("longitude")).toBe("2.160873");
    expect(url.searchParams.get("radius")).toBe("2");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/vnd.amadeus+json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listActivities omits radius when absent and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = createClient({ fetch, baseUrl: "https://example.test/v1/" });
    await client.listActivities({ latitude: 0, longitude: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/shopping/activities");
    expect(url.searchParams.has("radius")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("listActivitiesBySquare forwards the four bounding box coordinates", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.listActivitiesBySquare({
      north: 41.397158,
      west: 2.160873,
      south: 41.394582,
      east: 2.177181,
    });
    expect(result).toEqual(searchResponse);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/shopping/activities/by-square");
    expect(url.searchParams.get("north")).toBe("41.397158");
    expect(url.searchParams.get("west")).toBe("2.160873");
    expect(url.searchParams.get("south")).toBe("41.394582");
    expect(url.searchParams.get("east")).toBe("2.177181");
  });

  test("getActivity interpolates and encodes the activityId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(activityResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.getActivity({ activityId: "23642" });
    expect(result).toEqual(activityResponse);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/shopping/activities/23642");
    expect(calls[0]?.method).toBe("GET");
  });

  test("rejects invalid coordinates, radius and hostile path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const client = new OrchidClient({ fetch });
    await expect(client.listActivities({ latitude: 120, longitude: 0 })).rejects.toThrow("Invalid latitude");
    await expect(client.listActivities({ latitude: 0, longitude: -400 })).rejects.toThrow("Invalid longitude");
    await expect(client.listActivities({ latitude: 0, longitude: 0, radius: 50 })).rejects.toThrow(
      "Invalid radius"
    );
    await expect(
      client.listActivitiesBySquare({ north: 1, west: 0, south: 10, east: 1 })
    ).rejects.toThrow("Invalid bounding box");
    await expect(client.getActivity({ activityId: "../../admin" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getActivity({ activityId: "" })).rejects.toThrow("Missing required path parameter");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ code: 429 }] }, 429, { "Retry-After": "0" }) : json(searchResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listActivities({ latitude: 1, longitude: 2 })).resolves.toEqual(searchResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 141, status: 503 }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getActivity({ activityId: "23642" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: 141, status: 503 }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: 1797, status: 404 }] }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getActivity({ activityId: "0000" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listActivities({ latitude: 1, longitude: 1 })).rejects.toThrow(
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
      client.listActivities({ latitude: 1, longitude: 1 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/shopping/activities")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(searchResponse));
    const hostile = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(hostile.listActivities({ latitude: 1, longitude: 1 })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /shopping/activities",
      "GET /shopping/activities/by-square",
      "GET /shopping/activities/{activityId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const [list, square, get] = MCP_TOOLS;
    expect(list?.inputSchema.safeParse({ latitude: 1, longitude: 2 }).success).toBe(true);
    expect(list?.inputSchema.safeParse({ latitude: 200, longitude: 2 }).success).toBe(false);
    expect(square?.inputSchema.safeParse({ north: 2, west: 0, south: 1, east: 1 }).success).toBe(true);
    expect(square?.inputSchema.safeParse({ north: 1, west: 0, south: 2, east: 1 }).success).toBe(false);
    expect(get?.inputSchema.safeParse({ activityId: "23642" }).success).toBe(true);
    expect(get?.inputSchema.safeParse({ activityId: "../etc" }).success).toBe(false);
  });

  test("list_activities handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(searchResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_activities");
    if (!tool) {
      throw new Error("list_activities tool missing");
    }
    const result = await tool.handler({ latitude: 41.397158, longitude: 2.160873, radius: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(searchResponse);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("radius")).toBe("1");
  });

  test("list_activities_by_square and get_activity handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/by-square") ? json(searchResponse) : json(activityResponse)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const square = await server.callTool("list_activities_by_square", {
      north: 41.4,
      west: 2.1,
      south: 41.3,
      east: 2.2,
    });
    expect(square.isError).toBeUndefined();
    const single = await server.callTool("get_activity", { activityId: "23642" });
    expect(single.isError).toBeUndefined();
    expect(JSON.parse(single.content[0]?.text ?? "{}")).toEqual(activityResponse);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/shopping/activities/by-square",
      "/v1/shopping/activities/23642",
    ]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: 477, status: 400 }] }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("list_activities", { latitude: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_activity", { activityId: "23642" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json(searchResponse));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    expect(server.name).toBe("apisguru-apis-amadeus.com-amadeus-tours-and-activities-1.0.2-swagger");
    expect(server.version).toBe("0.0.1");
    expect(server.tools).toHaveLength(MCP_TOOLS.length);
  });
});
