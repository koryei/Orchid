import { describe, expect, test } from "bun:test";
import {
  API_KEY_HEADER,
  ApiError,
  PlaceKitClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ReverseInput,
  SearchInput,
  createReverseTool,
  createSearchTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

const SAMPLE = {
  query: "42 avenue Champs Elysees Paris",
  maxResults: 5,
  resultsCount: 2,
  results: [
    {
      name: "42 Avenue des Champs Élysées",
      highlight: "<mark>42 Avenue</mark> des <mark>Champs Élysées</mark>",
      administrative: "Île-de-France",
      city: "Paris 8e Arrondissement",
      country: "France",
      countrycode: "fr",
      county: "Paris",
      lat: 48.871086,
      lng: 2.3036339,
      population: 2220445,
      type: "street",
      zipcode: ["75008"],
    },
    {
      name: "Champs Élysées",
      city: "Paris",
      country: "France",
      countrycode: "fr",
      lat: 48.8698,
      lng: 2.3075,
      type: "street",
      zipcode: ["75008"],
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS both cover POST /reverse and POST /search", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("POST /reverse");
    expect(keys).toContain("POST /search");
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual(["reverse", "search"]);

    for (const [method, path] of [
      ["POST", "/reverse"],
      ["POST", "/search"],
    ]) {
      const tool = MCP_TOOLS.find((entry) => entry.method === method && entry.path === path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("reverse_geocode")?.path).toBe("/reverse");
    expect(findTool("search_addresses")?.path).toBe("/search");
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
  });
});

describe("PlaceKitClient", () => {
  test("search posts the JSON body and API key header to /search", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.search({
      query: "42 avenue Champs Elysees Paris",
      countries: ["fr"],
      language: "fr",
      types: ["street"],
      maxResults: 5,
      coordinates: "48.873662, 2.295063",
    });

    expect(result.resultsCount).toBe(2);
    expect(result.results?.[0]?.zipcode).toEqual(["75008"]);
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.placekit.co");
    expect(url.pathname).toBe("/search");
    expect(call?.headers.get(API_KEY_HEADER)).toBe("secret-key");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const body = JSON.parse(call?.body ?? "{}");
    expect(body).toEqual({
      query: "42 avenue Champs Elysees Paris",
      coordinates: "48.873662, 2.295063",
      countries: ["fr"],
      language: "fr",
      maxResults: 5,
      types: ["street"],
    });
  });

  test("reverse omits unset parameters and honors a custom base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = new PlaceKitClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const result = await client.reverse({ coordinates: "48.873662, 2.295063", countryByIP: false });

    expect(result.maxResults).toBe(5);
    const call = mock.calls[0];
    expect(call?.url).toBe("https://example.test/api/reverse");
    expect(call?.headers.get(API_KEY_HEADER)).toBeNull();
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      coordinates: "48.873662, 2.295063",
      countryByIP: false,
    });
  });

  test("retries a 429 response using Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "Too many requests" }, 429, { "Retry-After": "0", "RateLimit-Limit": "5" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.search({ query: "paris" });

    expect(result.query).toBe(SAMPLE.query);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.reverse();

    expect(result.results?.length).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with rate limit metadata on a 401 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "Access denied authentication failed" }, 401, {
        "RateLimit-Limit": "5",
        "RateLimit-Remaining": "4",
        "RateLimit-Reset": "34",
      }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.search({ query: "paris" }).catch((thrown: unknown) => thrown);
    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.rateLimit).toEqual({ limit: 5, remaining: 4, reset: 34, retryAfter: null });
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a success response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.reverse()).rejects.toBeInstanceOf(ApiError);
  });

  test("blocks header injection through the API key", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "key\r\nx-injected: 1" });

    await expect(client.search({ query: "paris" })).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-HTTP base URL", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.search({ query: "paris" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("search_addresses validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createSearchTool({ fetch: mock.fetch, apiKey: "k" });
    const parsed = tool.inputSchema.safeParse({ query: "champs elysees", countries: ["fr"], maxResults: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.results?.[0]?.countrycode).toBe("fr");
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.get(API_KEY_HEADER)).toBe("k");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").maxResults).toBe(3);
  });

  test("reverse_geocode handler posts to /reverse", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createReverseTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ coordinates: "48.873662, 2.295063" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.resultsCount).toBe(2);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/reverse");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ coordinates: "48.873662, 2.295063" });
  });

  test("schemas reject invalid input", () => {
    expect(SearchInput.safeParse({ maxResults: 0 }).success).toBe(false);
    expect(SearchInput.safeParse({ maxResults: 21 }).success).toBe(false);
    expect(SearchInput.safeParse({ coordinates: "not-coordinates" }).success).toBe(false);
    expect(SearchInput.safeParse({ language: "de" }).success).toBe(false);
    expect(SearchInput.safeParse({ types: ["planet"] }).success).toBe(false);
    expect(SearchInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(ReverseInput.safeParse({ countryByIP: "yes" }).success).toBe(false);
    expect(ReverseInput.safeParse({ countryByIP: true, countries: ["fr"] }).success).toBe(true);
  });
});
