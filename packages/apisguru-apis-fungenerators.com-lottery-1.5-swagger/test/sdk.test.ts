import { describe, expect, test } from "bun:test";
import {
  API_SECRET_HEADER,
  ApiError,
  LotteryClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CountriesInput,
  DrawInput,
  MCP_TOOLS,
  SupportedGamesInput,
  createDrawTool,
  createSupportedGamesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  secret: string | null;
}

const COUNTRIES = {
  success: { total: 76 },
  contents: { countries: ["Anguilla", "Antigua and Barbuda", "Australia", "Austria"] },
};

const DRAW = {
  success: { total: 1 },
  contents: { numbers: [{ draw: [[21, 10, 6, 44, 17, 5]] }] },
};

const SUPPORTED = {
  success: { total: 4 },
  contents: {
    country: "India",
    games: [
      "india-playwin-easy-lotto",
      "india-playwin-fast-digit-lottery",
      "india-playwin-super-lotto",
      "india-playwin-thunderball",
    ],
  },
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      secret: headers.get(API_SECRET_HEADER),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all three OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["GET /lottery/countries", "GET /lottery/draw", "GET /lottery/supported"]);
    for (const entry of SDK_ENDPOINTS) {
      expect(typeof entry.operationId).toBe("string");
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS covers all three OpenAPI operations with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(3);
    for (const required of ["GET /lottery/countries", "GET /lottery/draw", "GET /lottery/supported"]) {
      const tool = MCP_TOOLS.find((entry) => `${entry.method} ${entry.path}` === required);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("generate_lottery_draw")?.path).toBe("/lottery/draw");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("LotteryClient", () => {
  test("lists countries and sends the API secret header", async () => {
    const mock = makeFetch([jsonResponse(COUNTRIES)]);
    const client = createClient({ fetch: mock.fetch, apiSecret: "secret-key" });
    const result = await client.getCountries();

    expect(result.success?.total).toBe(76);
    expect(result.contents?.countries?.[0]).toBe("Anguilla");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.secret).toBe("secret-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/lottery/countries");
  });

  test("generates a draw with game and count query parameters", async () => {
    const mock = makeFetch([jsonResponse(DRAW)]);
    const client = new LotteryClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getDraw({ game: "india-playwin-super-lotto", count: 2 });

    expect(result.contents?.numbers?.[0]?.draw?.[0]?.[0]).toBe(21);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/lottery/draw");
    expect(url.searchParams.get("game")).toBe("india-playwin-super-lotto");
    expect(url.searchParams.get("count")).toBe("2");
    expect(mock.calls[0]?.secret).toBeNull();
  });

  test("lists supported games for a country", async () => {
    const mock = makeFetch([jsonResponse(SUPPORTED)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSupportedGames({ country: "India" });

    expect(result.contents?.country).toBe("India");
    expect(result.contents?.games?.length).toBe(4);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/lottery/supported");
    expect(url.searchParams.get("country")).toBe("India");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { code: 429, message: "slow down" } }, 429, { "Retry-After": "0" }),
      jsonResponse(DRAW),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getDraw({ game: "powerball" });

    expect(result.success?.total).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(COUNTRIES),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCountries();

    expect(result.contents?.countries?.length).toBe(4);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: 401, message: "Unauthorized" } }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCountries()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getCountries()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects invalid parameters before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(DRAW)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getDraw({ game: "" })).rejects.toThrow("game is required");
    await expect(client.getDraw({ game: "powerball", count: 9 })).rejects.toThrow(
      "count must be between 1 and 5"
    );
    await expect(client.getSupportedGames({ country: "" })).rejects.toThrow("country is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(COUNTRIES)]);
    const client = createClient({ fetch: mock.fetch, apiSecret: "bad\r\nvalue" });

    await expect(client.getCountries()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("generate_lottery_draw validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(DRAW)]);
    const tool = createDrawTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ game: "india-playwin-thunderball", count: 1 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contents?.numbers?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("game")).toBe("india-playwin-thunderball");
    expect(url.searchParams.get("count")).toBe("1");
  });

  test("list_supported_lottery_games handler returns the country payload", async () => {
    const mock = makeFetch([jsonResponse(SUPPORTED)]);
    const tool = createSupportedGamesTool({ fetch: mock.fetch });
    const result = await tool.handler({ country: "India" });

    expect(result.contents?.country).toBe("India");
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject empty and unknown inputs", () => {
    expect(DrawInput.safeParse({ game: "" }).success).toBe(false);
    expect(DrawInput.safeParse({ game: "powerball", unexpected: true }).success).toBe(false);
    expect(DrawInput.safeParse({ game: "powerball", count: 6 }).success).toBe(false);
    expect(SupportedGamesInput.safeParse({}).success).toBe(false);
    expect(SupportedGamesInput.safeParse({ country: "India" }).success).toBe(true);
    expect(CountriesInput.safeParse({}).success).toBe(true);
    expect(CountriesInput.safeParse({ extra: 1 }).success).toBe(false);
  });
});
