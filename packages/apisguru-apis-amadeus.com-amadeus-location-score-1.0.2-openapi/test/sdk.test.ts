import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LocationScoreClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  GetCategoryRatedAreasInput,
  MCP_TOOLS,
  createGetCategoryRatedAreasTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
}

const SAMPLE_AREAS = {
  data: [
    {
      categoryScores: {
        nightLife: { overall: 93 },
        restaurant: { overall: 99, vegetarian: 82 },
        shopping: { luxury: 97, overall: 99 },
        sight: { beachAndPark: 0, historical: 86, overall: 90 },
      },
      geoCode: { latitude: 41.397158, longitude: 2.160873 },
      radius: 200,
      type: "category-rated-area",
    },
    {
      categoryScores: {
        nightLife: { overall: 96 },
        restaurant: { overall: 99, vegetarian: 92 },
        shopping: { luxury: 99, overall: 99 },
        sight: { beachAndPark: 0, historical: 89, overall: 99 },
      },
      geoCode: { latitude: 41.397158, longitude: 2.160873 },
      radius: 500,
      type: "category-rated-area",
    },
  ],
  meta: {
    count: 2,
    links: { self: "https://test.api.amadeus.com/v1/location/analytics/category-rated-areas?latitude=41.397158&longitude=2.160873" },
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/vnd.amadeus+json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/vnd.amadeus+json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    new Headers(init?.headers).forEach((value, key) => {
      headers[key] = value;
    });
    calls.push({ url: String(input), method: init?.method ?? "GET", headers });
    return queue.shift() ?? jsonResponse({ errors: [{ status: 500 }] }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/location/analytics/category-rated-areas");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("get-category-rated-areas");
  });

  test("MCP_TOOLS covers the OpenAPI operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("GET");
    expect(tool?.path).toBe("/location/analytics/category-rated-areas");
    expect(tool?.operationId).toBe("get-category-rated-areas");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description.length ?? 0) > 0).toBe(true);
    expect(findTool("get_category_rated_areas")?.operationId).toBe("get-category-rated-areas");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("LocationScoreClient", () => {
  test("getCategoryRatedAreas sends coordinates and auth headers", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AREAS)]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    const result = await client.getCategoryRatedAreas({ latitude: 41.397158, longitude: 2.160873 });

    expect(result.meta?.count).toBe(2);
    expect(result.data?.[0]?.radius).toBe(200);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://test.api.amadeus.com");
    expect(url.pathname).toBe("/v1/location/analytics/category-rated-areas");
    expect(url.searchParams.get("latitude")).toBe("41.397158");
    expect(url.searchParams.get("longitude")).toBe("2.160873");
    expect(call?.headers.accept).toBe("application/vnd.amadeus+json");
    expect(call?.headers.authorization).toBe("Bearer token-123");
  });

  test("getCategoryRatedAreas honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AREAS)]);
    const client = new LocationScoreClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    await client.getCategoryRatedAreas({ latitude: -33.86, longitude: 151.2 });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/location/analytics/category-rated-areas");
    expect(url.searchParams.get("latitude")).toBe("-33.86");
    expect(url.searchParams.get("longitude")).toBe("151.2");
  });

  test("getCategoryRatedAreas rejects out-of-range or non-finite coordinates", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AREAS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getCategoryRatedAreas({ latitude: 91, longitude: 0 })).rejects.toThrow(
      "latitude must be between -90 and 90"
    );
    await expect(client.getCategoryRatedAreas({ latitude: 0, longitude: -181 })).rejects.toThrow(
      "longitude must be between -180 and 180"
    );
    await expect(client.getCategoryRatedAreas({ latitude: Number.NaN, longitude: 0 })).rejects.toThrow(
      "latitude must be a finite number"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 429, title: "TOO MANY REQUESTS" }] }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_AREAS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCategoryRatedAreas({ latitude: 1, longitude: 2 });

    expect(result.data?.length).toBe(2);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 502 and 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ status: 502 }] }, 502),
      jsonResponse({ errors: [{ status: 503 }] }, 503),
      jsonResponse(SAMPLE_AREAS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCategoryRatedAreas({ latitude: 1, longitude: 2 });

    expect(result.meta?.count).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError with the parsed body on a 400 without retrying", async () => {
    const mock = makeFetch([
      jsonResponse({ errors: [{ code: 477, status: 400, title: "INVALID FORMAT" }] }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    try {
      await client.getCategoryRatedAreas({ latitude: 1, longitude: 2 });
      throw new Error("expected ApiError");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const apiError = error as ApiError;
      expect(apiError.status).toBe(400);
    }
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCategoryRatedAreas({ latitude: 1, longitude: 2 })).rejects.toBeInstanceOf(ApiError);
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    }) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getCategoryRatedAreas({ latitude: 1, longitude: 2 })).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AREAS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.getCategoryRatedAreas({ latitude: 1, longitude: 2 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an unsupported base URL protocol", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AREAS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.getCategoryRatedAreas({ latitude: 1, longitude: 2 })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_category_rated_areas handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_AREAS)]);
    const tool = createGetCategoryRatedAreasTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ latitude: 41.397158, longitude: 2.160873 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.[1]?.radius).toBe(500);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("longitude")).toBe("2.160873");
  });

  test("schema rejects invalid and unknown input", () => {
    expect(GetCategoryRatedAreasInput.safeParse({ latitude: 120, longitude: 0 }).success).toBe(false);
    expect(GetCategoryRatedAreasInput.safeParse({ latitude: 0 }).success).toBe(false);
    expect(GetCategoryRatedAreasInput.safeParse({ latitude: 0, longitude: 0, unexpected: true }).success).toBe(
      false
    );
    expect(GetCategoryRatedAreasInput.safeParse({ latitude: 0, longitude: 0 }).success).toBe(true);
  });
});
