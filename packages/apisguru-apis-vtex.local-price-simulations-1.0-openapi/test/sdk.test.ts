import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  PriceSimulationsClient,
  createClient,
  type CustomPricesSchema,
  type PriceAssociation,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createPriceAssociationInput,
  createTools,
  customPricesSchemaInput,
  emptyInput,
  findTool,
  priceAssociationIdInput,
  updateOrderConfigurationInput,
  updatePriceAssociationInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  accept: string | null;
  body: string | null;
}

const ASSOCIATION: PriceAssociation = {
  id: 1,
  pricetable: "pricetable1",
  orderType: "orderType",
  state: "RR",
  email: "user@example.com",
};

const SCHEMA: CustomPricesSchema = {
  fields: [
    { name: "orderType", type: "string" },
    { name: "state", type: "string" },
  ],
  useEmail: true,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      accept: headers.get("Accept"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all seven OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("POST /_v/custom-prices/rules");
    expect(keys).toContain("DELETE /_v/custom-prices/rules/{priceAssociationId}");
    expect(keys).toContain("GET /_v/custom-prices/rules/{priceAssociationId}");
    expect(keys).toContain("PUT /_v/custom-prices/rules/{priceAssociationId}");
    expect(keys).toContain("GET /_v/custom-prices/session/schema");
    expect(keys).toContain("POST /_v/custom-prices/session/schema");
    expect(keys).toContain("POST /sessions/");
  });

  test("MCP_TOOLS covers the same operations with strict schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(7);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("get_price_association")?.path).toBe("/_v/custom-prices/rules/{priceAssociationId}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("PriceSimulationsClient", () => {
  test("createPriceAssociation posts the body to the rules collection", async () => {
    const mock = makeFetch([jsonResponse(ASSOCIATION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.createPriceAssociation({ pricetable: "pricetable1", state: "RR" });

    expect(result.id).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(call?.accept).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ pricetable: "pricetable1", state: "RR" });
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/_v/custom-prices/rules");
  });

  test("getPriceAssociation interpolates the path parameter", async () => {
    const mock = makeFetch([jsonResponse(ASSOCIATION)]);
    const client = new PriceSimulationsClient({ fetch: mock.fetch });
    const result = await client.getPriceAssociation(42);

    expect(result.pricetable).toBe("pricetable1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://vtex.local");
    expect(url.pathname).toBe("/_v/custom-prices/rules/42");
  });

  test("updatePriceAssociation puts the body on the item resource", async () => {
    const mock = makeFetch([jsonResponse(ASSOCIATION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.updatePriceAssociation(7, { orderType: "orderType", pricetable: "pricetable1", state: "RR" });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(new URL(call?.url ?? "").pathname).toBe("/_v/custom-prices/rules/7");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ orderType: "orderType", pricetable: "pricetable1", state: "RR" });
  });

  test("deletePriceAssociation returns the plain-text confirmation", async () => {
    const mock = makeFetch([
      new Response("Rule deleted with success: custom_prices-5dc4f3d6", {
        status: 200,
        headers: { "Content-Type": "text/plain" },
      }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.deletePriceAssociation(5);

    expect(result).toBe("Rule deleted with success: custom_prices-5dc4f3d6");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/_v/custom-prices/rules/5");
  });

  test("getCustomPricesSchema and upsertCustomPricesSchema share the schema resource", async () => {
    const mock = makeFetch([jsonResponse(SCHEMA), jsonResponse(SCHEMA)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const fetched = await client.getCustomPricesSchema();
    const written = await client.upsertCustomPricesSchema({
      fields: [{ name: "orderType", type: "string" }],
      useEmail: false,
    });

    expect(fetched.fields.length).toBe(2);
    expect(written.useEmail).toBe(true);
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "POST"]);
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/_v/custom-prices/session/schema");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({
      fields: [{ name: "orderType", type: "string" }],
      useEmail: false,
    });
  });

  test("updateOrderConfiguration posts the session keys to the trailing-slash path", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.updateOrderConfiguration({
      public: { customSessionKeys: { value: '{"state":"ES","orderType":"res"}' } },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/sessions/");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      public: { customSessionKeys: { value: '{"state":"ES","orderType":"res"}' } },
    });
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(ASSOCIATION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1 });
    const result = await client.getPriceAssociation(1);

    expect(result.id).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 and 502 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "bad gateway" }, 502),
      jsonResponse(SCHEMA),
    ]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getCustomPricesSchema();

    expect(result.useEmail).toBe(true);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "bad request" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1 });

    await expect(client.getPriceAssociation(1)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test", baseDelayMs: 1 });

    await expect(client.getCustomPricesSchema()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(ASSOCIATION)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.getPriceAssociation(1)).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(ASSOCIATION)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.getPriceAssociation(1)).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK method", async () => {
    const mock = makeFetch([
      jsonResponse(ASSOCIATION),
      jsonResponse("deleted"),
      jsonResponse(ASSOCIATION),
      jsonResponse(ASSOCIATION),
      jsonResponse(SCHEMA),
      jsonResponse(SCHEMA),
      jsonResponse({}),
    ]);
    const server = createMcpServer({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const argsByTool: Record<string, unknown> = {
      create_price_association: { pricetable: "pricetable1" },
      delete_price_association: { priceAssociationId: 1 },
      get_price_association: { priceAssociationId: 1 },
      update_price_association: { priceAssociationId: 1, orderType: "res", pricetable: "pricetable1", state: "ES" },
      get_custom_prices_schema: {},
      upsert_custom_prices_schema: { fields: [{ name: "state", type: "string" }] },
      update_order_configuration: { public: { customSessionKeys: { value: "{}" } } },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(calledKeys).toContain("GET /_v/custom-prices/rules/1");
    expect(calledKeys).toContain("DELETE /_v/custom-prices/rules/1");
    expect(calledKeys).toContain("PUT /_v/custom-prices/rules/1");
    expect(calledKeys).toContain("POST /_v/custom-prices/rules");
    expect(calledKeys).toContain("GET /_v/custom-prices/session/schema");
    expect(calledKeys).toContain("POST /_v/custom-prices/session/schema");
    expect(calledKeys).toContain("POST /sessions/");
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(ASSOCIATION)]);
    const tools = createTools(new PriceSimulationsClient({ fetch: mock.fetch }));
    const create = tools.find((tool) => tool.name === "create_price_association");
    expect(create).toBeDefined();

    await expect(create?.handler({})).rejects.toThrow();
    await expect(create?.handler({ pricetable: "x", unknownField: 1 })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(ASSOCIATION)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("id schemas require an integer identifier and no extra fields", () => {
    expect(priceAssociationIdInput.safeParse({}).success).toBe(false);
    expect(priceAssociationIdInput.safeParse({ priceAssociationId: "1" }).success).toBe(false);
    expect(priceAssociationIdInput.safeParse({ priceAssociationId: 1.5 }).success).toBe(false);
    expect(priceAssociationIdInput.safeParse({ priceAssociationId: 1, extra: true }).success).toBe(false);
    expect(priceAssociationIdInput.safeParse({ priceAssociationId: 1 }).success).toBe(true);
  });

  test("create schema requires pricetable and rejects unknown properties", () => {
    expect(createPriceAssociationInput.safeParse({}).success).toBe(false);
    expect(createPriceAssociationInput.safeParse({ pricetable: "" }).success).toBe(false);
    expect(createPriceAssociationInput.safeParse({ pricetable: "p1", orderType: "res" }).success).toBe(true);
    expect(updatePriceAssociationInput.safeParse({ priceAssociationId: 1, pricetable: "p1" }).success).toBe(false);
    expect(
      updatePriceAssociationInput.safeParse({ priceAssociationId: 1, orderType: "res", pricetable: "p1", state: "ES" })
        .success
    ).toBe(true);
  });

  test("schema and session inputs enforce their documented shapes", () => {
    expect(customPricesSchemaInput.safeParse({}).success).toBe(false);
    expect(customPricesSchemaInput.safeParse({ fields: [{ name: "state" }] }).success).toBe(false);
    expect(customPricesSchemaInput.safeParse({ fields: [{ name: "state", type: "string" }] }).success).toBe(true);
    expect(updateOrderConfigurationInput.safeParse({}).success).toBe(false);
    expect(updateOrderConfigurationInput.safeParse({ public: { customSessionKeys: { value: "" } } }).success).toBe(false);
    expect(
      updateOrderConfigurationInput.safeParse({ public: { customSessionKeys: { value: '{"state":"ES"}' } } }).success
    ).toBe(true);
    expect(emptyInput.safeParse({}).success).toBe(true);
    expect(emptyInput.safeParse({ unexpected: 1 }).success).toBe(false);
  });
});
