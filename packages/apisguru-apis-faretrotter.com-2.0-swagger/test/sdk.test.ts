import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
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

const PLACE = {
  id: "berlin",
  name: "Berlin",
  name_long: "Berlin, Germany",
  city: "Berlin",
  region: "Berlin",
  country: "Germany",
  type: "city",
  slug: "berlin",
  lat: 52.52,
  lng: 13.405,
  geoname_id: "2950159",
};

const REQUEST_ECHO = {
  environment: "production",
  version: "2.0",
  endpoint: "/routes",
  distance_miles: 312.4,
  fields: { origin_lat: 52.52, origin_lng: 13.405, destination_lat: 48.137, destination_lng: 11.575 },
};

const PLACES_PAYLOAD = {
  status: { code: 200, message: "ok" },
  request: REQUEST_ECHO,
  places: [PLACE],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(2);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(2);
    expect(keys).toContain("GET /places");
    expect(keys).toContain("GET /routes");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("fillPath substitutes placeholders keeping slash separators", () => {
    expect(fillPath("/places")).toBe("/places");
    expect(fillPath("/routes/{id}", { id: "a b/c" })).toBe("/routes/a%20b/c");
    expect(() => fillPath("/routes/{id}", {})).toThrow("Missing path parameter: id");
  });
});

describe("OrchidClient", () => {
  test("getPlaces calls GET /places and decodes the places envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(PLACES_PAYLOAD));
    const client = new OrchidClient({ fetch });
    const result = await client.getPlaces();
    expect(result.places[0]?.id).toBe("berlin");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.faretrotter.com/v2.0/places");
  });

  test("getPlaces forwards the free-text filter and extra params", async () => {
    const { fetch, calls } = mockFetch(() => json(PLACES_PAYLOAD));
    const client = createClient({ fetch });
    await client.getPlaces({ q: "munich", params: { limit: 5 } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2.0/places");
    expect(url.searchParams.get("q")).toBe("munich");
    expect(url.searchParams.get("limit")).toBe("5");
  });

  test("getRoutes sends all four required coordinates as query parameters", async () => {
    const payload = {
      status: { code: 200, message: "ok" },
      request: REQUEST_ECHO,
      data: {
        routes: [
          {
            origin_id: "berlin",
            destination_id: "munich",
            mode: "train",
            fare: 59.9,
            duration: 235,
            co2: 8.2,
          },
        ],
        places: [PLACE],
        operators: [
          {
            id: "db",
            name: "Deutsche Bahn",
            logo_img: "db.png",
            mode: "train",
            code: "DB",
            attributes: ["rail"],
          },
        ],
      },
      response: { url: "https://api.faretrotter.com/v2.0/routes", time: 0.42 },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getRoutes({
      origin_lat: 52.52,
      origin_lng: 13.405,
      destination_lat: 48.137,
      destination_lng: 11.575,
    });
    expect(result.data.operators[0]?.code).toBe("DB");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2.0/routes");
    expect(url.searchParams.get("origin_lat")).toBe("52.52");
    expect(url.searchParams.get("origin_lng")).toBe("13.405");
    expect(url.searchParams.get("destination_lat")).toBe("48.137");
    expect(url.searchParams.get("destination_lng")).toBe("11.575");
  });

  test("sends the API key header and materialises the {apikey} server variable", async () => {
    const keyed = mockFetch(() => json(PLACES_PAYLOAD));
    const client = new OrchidClient({ fetch: keyed.fetch, apiKey: "k-123" });
    await client.getPlaces();
    expect(keyed.calls[0]?.headers.get("ApiKeyAuth")).toBe("k-123");
    expect(keyed.calls[0]?.headers.get("Accept")).toBe("application/json");

    const templated = mockFetch(() => json(PLACES_PAYLOAD));
    const templatedClient = new OrchidClient({
      fetch: templated.fetch,
      apiKey: "k-123",
      baseUrl: "https://api.faretrotter.com/v2.0/{apikey}",
    });
    await templatedClient.getPlaces();
    expect(new URL(templated.calls[0]?.url ?? "").pathname).toBe("/v2.0/k-123/places");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(PLACES_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPlaces();
    expect(result.places).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 responses and then surfaces the failure", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getPlaces().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
    }
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable failures without retrying", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.getPlaces().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual({ message: "unauthorized" });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON and unsafe base URLs", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getPlaces()).rejects.toThrow("Malformed JSON response");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/places")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getPlaces({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(PLACES_PAYLOAD));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" }, maxRetries: 0 });
    await expect(client.getPlaces()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(2);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(2);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("tool names are unique and every endpoint is represented", () => {
    expect(new Set(MCP_TOOLS.map((t) => t.name)).size).toBe(2);
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("GET_places");
    expect(MCP_TOOLS.map((t) => t.operationId)).toContain("GET_routes");
  });

  test("get_places handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(PLACES_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_places");
    if (!tool) {
      throw new Error("get_places tool missing");
    }
    const result = await tool.handler({ q: "berlin" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain('"id":"berlin"');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("q")).toBe("berlin");
  });

  test("get_routes validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_routes", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_routes", {
      origin_lat: 1,
      origin_lng: 2,
      destination_lat: 3,
      destination_lng: 4,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-faretrotter.com-2.0-swagger");
  });
});
