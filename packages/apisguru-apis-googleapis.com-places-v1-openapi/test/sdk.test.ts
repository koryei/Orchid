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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/places:autocomplete",
      "POST /v1/places:searchNearby",
      "POST /v1/places:searchText",
      "GET /v1/{name}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchText posts JSON to /v1/places:searchText with the API key", async () => {
    const payload = { places: [{ id: "abc", displayName: { text: "Cafe" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "k-123" });
    const result = await client.searchText({ textQuery: "coffee", maxResultCount: 3 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://places.googleapis.com");
    expect(url.pathname).toBe("/v1/places:searchText");
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ textQuery: "coffee", maxResultCount: 3 });
  });

  test("autocomplete forwards common query params and OAuth bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ suggestions: [] }));
    const client = createClient({ fetch, accessToken: "tok-1" });
    await client.autocompletePlaces(
      { input: "pizza" },
      { prettyPrint: false, quotaUser: "user-1", alt: "json" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(url.searchParams.get("quotaUser")).toBe("user-1");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-1");
  });

  test("searchNearby escapes and encodes the location restriction body", async () => {
    const { fetch, calls } = mockFetch(() => json({ places: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchNearby({
      locationRestriction: { circle: { center: { latitude: -33.8, longitude: 151.2 }, radius: 500 } },
      includedTypes: ["cafe"],
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.locationRestriction.circle.radius).toBe(500);
    expect(sent.includedTypes).toEqual(["cafe"]);
  });

  test("getPhotoMedia encodes the resource name path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "places/p1/photos/x/media", photoUri: "u" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    const media = await client.getPhotoMedia("places/p1/photos/x/media", {
      maxHeightPx: 400,
      skipHttpRedirect: true,
    });
    expect(media.photoUri).toBe("u");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/places/p1/photos/x/media");
    expect(url.searchParams.get("maxHeightPx")).toBe("400");
    expect(url.searchParams.get("skipHttpRedirect")).toBe("true");
  });

  test("rejects traversal segments in resource names", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => client.getPhotoMedia("places/../secrets")).toThrow("Invalid resource name segment");
    expect(() => client.getPhotoMedia("")).toThrow("Resource name must not be empty");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ places: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.searchText({ textQuery: "x" })).resolves.toEqual({ places: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchText({ textQuery: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.autocompletePlaces({ input: "a" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchNearby({ locationRestriction: {} })).rejects.toThrow(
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
      client.searchText({ textQuery: "x" }, undefined, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/places:searchText")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      baseUrl: "https://example.test",
      headers: { "X-Bad": "a\r\nInjected: 1" },
    });
    return expect(injected.searchText({ textQuery: "x" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1/places:autocomplete",
      "POST /v1/places:searchNearby",
      "POST /v1/places:searchText",
      "GET /v1/{name}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_text handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ places: [{ id: "p1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "places_search_text");
    if (!tool) {
      throw new Error("places_search_text tool missing");
    }
    const result = await tool.handler({ textQuery: "ramen" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"places\":[{\"id\":\"p1\"}]}");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/places:searchText");
  });

  test("photo media handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: "denied" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("places_photos_get_media", { name: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("places_photos_get_media", {
      name: "places/p1/photos/x/media",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("nearby handler enforces required locationRestriction", async () => {
    const { fetch } = mockFetch(() => json({ places: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("places_search_nearby", {});
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("places_search_nearby", {
      locationRestriction: { circle: { center: { latitude: 0, longitude: 0 }, radius: 10 } },
    });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result and listTools lists all", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
