import { describe, expect, test } from "bun:test";
import {
  ApiError,
  FootballPredictionClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  ListPredictionsByMatchInput,
  ListPredictionsInput,
  MCP_TOOLS,
  createListPredictionsByMatchTool,
  createListPredictionsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

const FEDERATIONS = { data: ["UEFA", "OFC", "CAF", "CONCACAF", "CONMEBOL", "AFC"] };
const MARKETS = {
  data: {
    all: ["over_25", "classic", "btts", "over_35"],
    allowed_for_your_subscription: ["classic", "btts"],
  },
};
const STATS = {
  data: {
    market: "classic",
    accuracy: { yesterday: 0.62, last_7_days: 0.58, last_14_days: 0.55, last_30_days: 0.54 },
    details: {
      last_7_days: { won: 58, lost: 40, pending: 2, postponed: 1, total: 101 },
    },
  },
};
const PREDICTIONS = {
  data: [
    { id: 1, match_id: 9001, federation: "UEFA", market: "classic", prediction: "1" },
    { id: 2, match_id: 9002, federation: "UEFA", market: "btts", prediction: "yes" },
  ],
};
const PREDICTIONS_BY_ID = { data: [{ id: 1, market: "classic", prediction: "1" }] };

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
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all five OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /api/v2/list-federations",
      "GET /api/v2/list-markets",
      "GET /api/v2/performance-stats",
      "GET /api/v2/predictions",
      "GET /api/v2/predictions/{id}",
    ]);
  });

  test("MCP_TOOLS exposes a schema and handler for every endpoint", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      const match = SDK_ENDPOINTS.find(
        (entry) => entry.method === tool.method && entry.path === tool.path
      );
      expect(match).toBeDefined();
      expect(match?.operationId).toBe(tool.operationId);
    }
    expect(findTool("list_predictions")?.path).toBe("/api/v2/predictions");
  });
});

describe("FootballPredictionClient", () => {
  test("listFederations sends the RapidAPI key header", async () => {
    const mock = makeFetch([jsonResponse(FEDERATIONS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listFederations("key-123");

    expect(result.data).toContain("UEFA");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("X-RapidApi-Key")).toBe("key-123");
    expect(call?.url).toBe("https://football-prediction-api.p.rapidapi.com/api/v2/list-federations");
  });

  test("listMarkets parses the allowed subscription markets", async () => {
    const mock = makeFetch([jsonResponse(MARKETS)]);
    const client = new FootballPredictionClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listMarkets("k");

    expect(result.data?.all?.length).toBe(4);
    expect(result.data?.allowed_for_your_subscription).toEqual(["classic", "btts"]);
    expect(mock.calls[0]?.url).toBe("https://example.test/api/v2/list-markets");
  });

  test("performanceStats returns accuracy windows", async () => {
    const mock = makeFetch([jsonResponse(STATS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.performanceStats("k");

    expect(result.data?.accuracy?.last_7_days).toBe(0.58);
    expect(result.data?.details?.last_7_days?.won).toBe(58);
  });

  test("listPredictions forwards filters as query parameters", async () => {
    const mock = makeFetch([jsonResponse(PREDICTIONS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listPredictions("k", {
      federation: "UEFA",
      market: "classic",
      iso_date: "2024-05-01",
      page: 2,
    });

    expect(result.data?.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/predictions");
    expect(url.searchParams.get("federation")).toBe("UEFA");
    expect(url.searchParams.get("market")).toBe("classic");
    expect(url.searchParams.get("iso_date")).toBe("2024-05-01");
    expect(url.searchParams.get("page")).toBe("2");
  });

  test("listPredictions omits undefined filters", async () => {
    const mock = makeFetch([jsonResponse(PREDICTIONS)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listPredictions("k");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("listPredictionsByMatch interpolates the id into the path", async () => {
    const mock = makeFetch([jsonResponse(PREDICTIONS_BY_ID)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listPredictionsByMatch(9001, "k");

    expect(result.data?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v2/predictions/9001");
  });

  test("listPredictionsByMatch rejects path traversal ids", () => {
    const mock = makeFetch([jsonResponse(PREDICTIONS_BY_ID)]);
    const client = createClient({ fetch: mock.fetch });

    expect(() => client.listPredictionsByMatch("../admin", "k")).toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(FEDERATIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listFederations("k");

    expect(result.data?.length).toBe(6);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(MARKETS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listMarkets("k");

    expect(result.data?.all?.length).toBe(4);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ errors: [{ "column-with-errors": "id" }] }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listPredictionsByMatch(1, "k")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listFederations("k")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF injection in the API key header", async () => {
    const mock = makeFetch([jsonResponse(FEDERATIONS)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listFederations("key\r\nX-Evil: 1")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_predictions handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PREDICTIONS)]);
    const tool = createListPredictionsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", federation: "UEFA", page: 3 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.length).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("federation")).toBe("UEFA");
    expect(url.searchParams.get("page")).toBe("3");
  });

  test("list_predictions_by_match handler resolves the id path", async () => {
    const mock = makeFetch([jsonResponse(PREDICTIONS_BY_ID)]);
    const tool = createListPredictionsByMatchTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ id: 42 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.data?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/v2/predictions/42");
  });

  test("schemas reject unknown properties and invalid pages", () => {
    expect(ListPredictionsInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(ListPredictionsInput.safeParse({ page: 0 }).success).toBe(false);
    expect(ListPredictionsByMatchInput.safeParse({ id: "" }).success).toBe(false);
    expect(ListPredictionsByMatchInput.safeParse({ id: 7 }).success).toBe(true);
  });
});
