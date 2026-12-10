import { describe, expect, test } from "bun:test";
import { ApiError, OpenFigiClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  GetMappingValuesInput,
  MCP_TOOLS,
  MapIdentifiersInput,
  createGetMappingValuesTool,
  createMapIdentifiersTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  apiKey: string | null;
}

const SAMPLE_RESULT = [
  {
    data: [
      {
        figi: "BBG000BLNNH6",
        name: "IBM",
        ticker: "IBM",
        exchCode: "US",
        compositeFIGI: "BBG000BLNNH6",
        securityType: "Common Stock",
        marketSector: "Equity",
      },
    ],
  },
  { warning: "No identifier found." },
];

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
      body: typeof init?.body === "string" ? init.body : undefined,
      apiKey: headers.get("X-OPENFIGI-APIKEY"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover every OpenFIGI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual(["GET /mapping/values/{key}", "POST /mapping"]);

    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(keys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("map_identifiers")?.method).toBe("POST");
    expect(findTool("get_mapping_values")?.path).toBe("/mapping/values/{key}");
  });
});

describe("OpenFigiClient", () => {
  test("posts mapping jobs as JSON to /mapping with the API key header", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RESULT)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.mapIdentifiers([{ idType: "ID_ISIN", idValue: "US4592001014" }]);

    expect(result.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.apiKey).toBe("secret-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.openfigi.com");
    expect(url.pathname).toBe("/v1/mapping");
    expect(JSON.parse(call?.body ?? "[]")).toEqual([{ idType: "ID_ISIN", idValue: "US4592001014" }]);
  });

  test("parses both FIGI list and not-found mapping results", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RESULT)]);
    const client = new OpenFigiClient({ fetch: mock.fetch, baseUrl: "https://example.test/v1" });
    const [found, missing] = await client.mapIdentifiers([
      { idType: "TICKER", idValue: "IBM", exchCode: "US" },
      { idType: "TICKER", idValue: "UNKNOWN" },
    ]);

    expect(found && "data" in found ? found.data?.[0]?.figi : undefined).toBe("BBG000BLNNH6");
    expect(missing && "warning" in missing ? missing.warning : undefined).toBe("No identifier found.");
    expect(mock.calls[0]?.url).toBe("https://example.test/v1/mapping");
  });

  test("encodes the key path segment when listing mapping values", async () => {
    const mock = makeFetch([jsonResponse({ values: ["ID_ISIN", "TICKER"] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getMappingValues("idType");

    expect(result.values).toEqual(["ID_ISIN", "TICKER"]);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(new URL(call?.url ?? "").pathname).toBe("/v1/mapping/values/idType");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ values: ["USD"] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getMappingValues("currency");

    expect(result.values).toEqual(["USD"]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_RESULT),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.mapIdentifiers([{ idType: "ID_CUSIP", idValue: "459200101" }]);

    expect(result.length).toBe(2);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse("API Key is invalid.", 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getMappingValues("micCode")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getMappingValues("exchCode")).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty job list before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RESULT)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.mapIdentifiers([])).rejects.toThrow("jobs must be a non-empty array");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("map_identifiers handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_RESULT)]);
    const tool = createMapIdentifiersTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ jobs: [{ idType: "TICKER", idValue: "IBM" }] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.length).toBe(2);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("get_mapping_values handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ values: ["UN", "UW"] })]);
    const tool = createGetMappingValuesTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ key: "exchCode" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.values).toEqual(["UN", "UW"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1/mapping/values/exchCode");
  });

  test("schemas reject invalid and unknown input", () => {
    expect(MapIdentifiersInput.safeParse({ jobs: [] }).success).toBe(false);
    expect(MapIdentifiersInput.safeParse({ jobs: [{ idType: "NOPE", idValue: "x" }] }).success).toBe(false);
    expect(MapIdentifiersInput.safeParse({ jobs: [], unexpected: true }).success).toBe(false);
    expect(GetMappingValuesInput.safeParse({ key: "notAKey" }).success).toBe(false);
    expect(GetMappingValuesInput.safeParse({ key: "idType", extra: 1 }).success).toBe(false);
  });
});
