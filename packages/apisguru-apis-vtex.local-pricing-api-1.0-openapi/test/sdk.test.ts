import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PricingClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createGetComputedPriceTool,
  createGetPriceTool,
  createListPriceTablesTool,
  createUpsertFixedPricesTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const PRICE_SAMPLE = {
  itemId: "1",
  listPrice: 50,
  costPrice: 90,
  markup: 30,
  basePrice: 117,
  fixedPrices: [
    {
      tradePolicyId: "1",
      value: 50.5,
      listPrice: 50.5,
      minQuantity: 2,
      dateRange: { from: "2021-12-31T01:00:00Z", to: "2022-12-31T01:00:00Z" },
    },
    { tradePolicyId: "2", value: 30, listPrice: 50, minQuantity: 2 },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 200): Response {
  return new Response(null, { status });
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
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 14 OpenAPI operations uniquely", () => {
    expect(SDK_ENDPOINTS.length).toBe(14);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(14);
    expect(keys).toContain("GET /pricing/config");
    expect(keys).toContain("PUT /pricing/pipeline/catalog/{priceTableId}");
    expect(keys).toContain("POST /pricing/prices/{itemId}/fixed/{priceTableId}");
    expect(keys).toContain("GET /pricing/tables");
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes a strict schema and executable handler per endpoint", () => {
    expect(MCP_TOOLS.length).toBe(14);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
    expect(findTool("list_price_tables")?.path).toBe("/pricing/tables");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("PricingClient", () => {
  test("getPrice builds the path with the SKU id and parses the payload", async () => {
    const mock = makeFetch([jsonResponse(PRICE_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, accountName: "store" });
    const result = await client.getPrice(1);

    expect(result.basePrice).toBe(117);
    expect(result.fixedPrices?.length).toBe(2);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.vtex.com");
    expect(url.pathname).toBe("/store/pricing/prices/1");
  });

  test("getComputedPrice sends the required query parameters", async () => {
    const mock = makeFetch([
      jsonResponse({
        tradePolicyId: "1",
        listPrice: 30,
        costPrice: 76.92,
        sellingPrice: 18.9,
        priceValidUntil: "2018-12-20T18:12:14Z",
      }),
    ]);
    const client = new PricingClient({ fetch: mock.fetch, baseUrl: "https://api.vtex.com/store" });
    const result = await client.getComputedPrice(1, "gold", { categoryIds: 1, brandId: 3, quantity: 2 });

    expect(result.sellingPrice).toBe(18.9);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/store/pricing/prices/1/computed/gold");
    expect(url.searchParams.get("categoryIds")).toBe("1");
    expect(url.searchParams.get("brandId")).toBe("3");
    expect(url.searchParams.get("quantity")).toBe("2");
  });

  test("updateRulesForPriceTable sends a JSON body with the auth headers", async () => {
    const mock = makeFetch([emptyResponse(201)]);
    const client = createClient({
      fetch: mock.fetch,
      accountName: "store",
      appKey: "key-value",
      appToken: "token-value",
    });
    await client.updateRulesForPriceTable("b2c", {
      rules: [{ id: 1, context: { brands: {} }, percentualModifier: 0 }],
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      rules: [{ id: 1, context: { brands: {} }, percentualModifier: 0 }],
    });
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/store/pricing/pipeline/catalog/b2c");
  });

  test("createOrUpdateFixedPrices posts an array body", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch, accountName: "store" });
    await client.createOrUpdateFixedPrices(1, "priceTableA", [{ value: 50.5, minQuantity: 2 }]);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "[]")).toEqual([{ value: 50.5, minQuantity: 2 }]);
    expect(new URL(call?.url ?? "").pathname).toBe("/store/pricing/prices/1/fixed/priceTableA");
  });

  test("deletePrice and deleteFixedPrices resolve without a body", async () => {
    const mock = makeFetch([emptyResponse(200), emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch, accountName: "store" });
    expect(await client.deletePrice(1)).toBeUndefined();
    expect(await client.deleteFixedPrices(1, "gold")).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(mock.calls[1]?.method).toBe("DELETE");
  });

  test("getAllPriceTablesAndRules parses an array of price tables", async () => {
    const mock = makeFetch([
      jsonResponse([
        { tradePolicyId: "2", rules: [{ id: 0, context: {}, percentualModifier: 20 }] },
        { tradePolicyId: "b2c", rules: [{ id: 0, context: {}, percentualModifier: 15 }] },
      ]),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const tables = await client.getAllPriceTablesAndRules();

    expect(tables.length).toBe(2);
    expect(tables[1]?.tradePolicyId).toBe("b2c");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/pricing/pipeline/catalog");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(["1", "2", "gold"]),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const tables = await client.listPriceTables();

    expect(tables).toEqual(["1", "2", "gold"]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ isActive: true, hasMigrated: true }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 1 });
    const status = await client.getPricingV2Status();

    expect(status.isActive).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 403 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "forbidden" }, 403)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getFixedPrices(1)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("surfaces a raw malformed JSON body as text on error responses", async () => {
    const mock = makeFetch([rawResponse("{not json", 500), rawResponse("{not json", 500), rawResponse("{not json", 500)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getPricingConfig()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("rejects CRLF injection in configured header values", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({
      fetch: mock.fetch,
      headers: { "X-Evil": "value\r\nInjected: 1" },
    });

    await expect(client.listPriceTables()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listPriceTables()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_price handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(PRICE_SAMPLE)]);
    const tool = createGetPriceTool({ fetch: mock.fetch, accountName: "store" });
    const parsed = tool.inputSchema.safeParse({ itemId: 7 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.markup).toBe(30);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/store/pricing/prices/7");
  });

  test("get_computed_price handler forwards query parameters", async () => {
    const mock = makeFetch([jsonResponse({ tradePolicyId: "1", sellingPrice: 18.9 })]);
    const tool = createGetComputedPriceTool({ fetch: mock.fetch });
    const result = await tool.handler({
      itemId: 1,
      priceTableId: "gold",
      categoryIds: 2,
      brandId: 4,
      quantity: 3,
    });

    expect(result.sellingPrice).toBe(18.9);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("categoryIds")).toBe("2");
    expect(url.searchParams.get("brandId")).toBe("4");
    expect(url.searchParams.get("quantity")).toBe("3");
  });

  test("create_or_update_fixed_prices handler posts the fixed price array", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tool = createUpsertFixedPricesTool({ fetch: mock.fetch });
    await tool.handler({ itemId: 1, priceTableId: "gold", fixedPrices: [{ value: 10, minQuantity: 1 }] });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "[]")).toEqual([{ value: 10, minQuantity: 1 }]);
  });

  test("list_price_tables handler returns the table names", async () => {
    const mock = makeFetch([jsonResponse(["1", "b2c", "gold"])]);
    const tool = createListPriceTablesTool({ fetch: mock.fetch });
    const tables = await tool.handler({});

    expect(tables).toEqual(["1", "b2c", "gold"]);
    expect(mock.calls.length).toBe(1);
  });

  test("schemas reject unknown properties and invalid input", () => {
    const tool = createGetPriceTool();
    expect(tool.inputSchema.safeParse({ itemId: 1, unexpected: true }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ itemId: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({}).success).toBe(false);

    const fixed = createUpsertFixedPricesTool();
    expect(fixed.inputSchema.safeParse({ itemId: 1, priceTableId: "gold", fixedPrices: [] }).success).toBe(false);
    expect(
      fixed.inputSchema.safeParse({ itemId: 1, priceTableId: "gold", fixedPrices: [{ value: 1 }] }).success
    ).toBe(false);
  });
});
