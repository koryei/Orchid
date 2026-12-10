import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SearchResponse,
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

const searchPayload: SearchResponse = {
  _type: "SearchResponse",
  queryContext: { originalQuery: "tom cruise" },
  entities: {
    _type: "Entities",
    queryScenario: "DominantEntity",
    value: [{ _type: "Thing", name: "Tom Cruise", bingId: "fdc9ba0e" }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /entities"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("searchEntities hits /entities and decodes the JSON response", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPayload));
    const client = new OrchidClient({ fetch });
    const response = await client.searchEntities({ query: "tom cruise" });
    expect(response.entities?.value[0]?.name).toBe("Tom Cruise");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/entities");
    expect(url.searchParams.get("q")).toBe("tom cruise");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-BingApis-SDK")).toBe("true");
  });

  test("forwards query parameters, list filters and headers", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPayload));
    const client = createClient({ fetch, apiKey: "subscription-key" });
    await client.searchEntities({
      query: "restaurants near me",
      countryCode: "us",
      market: "en-us",
      responseFilter: ["Entities", "Places"],
      responseFormat: ["Json"],
      safeSearch: "Strict",
      setLang: "en",
      acceptLanguage: "en-US,en",
      pragma: "no-cache",
      userAgent: "orchid-sdk/1.0",
      clientId: "client-id",
      clientIp: "203.0.113.7",
      location: "lat:47.6;long:-122.3;re:22",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("cc")).toBe("us");
    expect(url.searchParams.get("mkt")).toBe("en-us");
    expect(url.searchParams.get("ResponseFilter")).toBe("Entities,Places");
    expect(url.searchParams.get("ResponseFormat")).toBe("Json");
    expect(url.searchParams.get("SafeSearch")).toBe("Strict");
    expect(url.searchParams.get("SetLang")).toBe("en");
    const headers = calls[0]?.headers;
    expect(headers?.get("Ocp-Apim-Subscription-Key")).toBe("subscription-key");
    expect(headers?.get("Accept-Language")).toBe("en-US,en");
    expect(headers?.get("Pragma")).toBe("no-cache");
    expect(headers?.get("User-Agent")).toBe("orchid-sdk/1.0");
    expect(headers?.get("X-MSEdge-ClientID")).toBe("client-id");
    expect(headers?.get("X-MSEdge-ClientIP")).toBe("203.0.113.7");
    expect(headers?.get("X-Search-Location")).toBe("lat:47.6;long:-122.3;re:22");
  });

  test("accepts a custom base URL and JSON-LD accept header", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPayload));
    const client = new OrchidClient({ fetch, baseUrl: "https://westus.api.cognitive.microsoft.com/bing/v7.0/" });
    await client.searchEntities({ query: "seattle", accept: "application/ld+json" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://westus.api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/bing/v7.0/entities");
    expect(calls[0]?.headers.get("Accept")).toBe("application/ld+json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(searchPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const response = await client.searchEntities({ query: "tom cruise" });
    expect(response._type).toBe("SearchResponse");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "ServerError" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchEntities({ query: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "ServerError" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "InvalidAuthorization" }] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.searchEntities({ query: "x" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.searchEntities({ query: "x" })).rejects.toThrow("Malformed JSON response");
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
      client.searchEntities({ query: "x" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test/bing/v7.0" });
    expect(() => client.buildUrl("/entities")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /entities"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("entities_search handler executes the SDK call with filters", async () => {
    const { fetch, calls } = mockFetch(() => json(searchPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "entities_search");
    if (!tool) {
      throw new Error("entities_search tool missing");
    }
    const result = await tool.handler({ query: "tom cruise", safeSearch: "Moderate" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").entities.value[0].name).toBe("Tom Cruise");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("SafeSearch")).toBe("Moderate");
  });

  test("entities_search validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "InvalidAuthorization" }] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("entities_search", { query: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("entities_search", { query: "tom cruise" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(searchPayload)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("entities_search");
  });
});
