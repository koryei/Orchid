import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, TaxamoClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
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

const EXPECTED_ENDPOINTS: readonly string[] = [
  "GET /api/v1/dictionaries/countries",
  "GET /api/v1/dictionaries/currencies",
  "GET /api/v1/dictionaries/product_types",
  "GET /api/v1/geoip",
  "GET /api/v1/geoip/{ip}",
  "GET /api/v1/reports/domestic/summary",
  "GET /api/v1/reports/eu/vies",
  "GET /api/v1/settlement/detailed_refunds",
  "GET /api/v1/settlement/refunds",
  "GET /api/v1/settlement/summary/{quarter}",
  "GET /api/v1/settlement/{quarter}",
  "GET /api/v1/stats/settlement/by_country",
  "GET /api/v1/stats/settlement/by_taxation_type",
  "GET /api/v1/stats/settlement/daily",
  "GET /api/v1/stats/transactions",
  "GET /api/v1/stats/transactions/by_country",
  "GET /api/v1/tax/calculate",
  "POST /api/v1/tax/calculate",
  "GET /api/v1/tax/location/calculate",
  "GET /api/v1/tax/vat_numbers/{tax_number}/validate",
  "GET /api/v1/transactions",
  "POST /api/v1/transactions",
  "DELETE /api/v1/transactions/{key}",
  "GET /api/v1/transactions/{key}",
  "PUT /api/v1/transactions/{key}",
  "POST /api/v1/transactions/{key}/confirm",
  "POST /api/v1/transactions/{key}/invoice/refunds/{refund_note_number}/send_email",
  "POST /api/v1/transactions/{key}/invoice/send_email",
  "GET /api/v1/transactions/{key}/payments",
  "POST /api/v1/transactions/{key}/payments",
  "POST /api/v1/transactions/{key}/payments/capture",
  "GET /api/v1/transactions/{key}/refunds",
  "POST /api/v1/transactions/{key}/refunds",
  "POST /api/v1/transactions/{key}/unconfirm",
  "POST /api/v1/verification/sms",
  "GET /api/v1/verification/sms/{token}",
];

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const actual = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(actual).toEqual([...EXPECTED_ENDPOINTS]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    const operationIds = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(operationIds.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("TaxamoClient", () => {
  test("getCountriesDict sends query params and the Token header", async () => {
    const payload = { dictionary: [{ code: "PL", tax_supported: true }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new TaxamoClient({ fetch, token: "private-token" });
    const result = await client.getCountriesDict({ tax_supported: true });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("Token")).toBe("private-token");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.taxamo.com");
    expect(url.pathname).toBe("/api/v1/dictionaries/countries");
    expect(url.searchParams.get("tax_supported")).toBe("true");
  });

  test("locateGivenIP encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json({ country_code: "PL", remote_addr: "8.8.8.8" }));
    const client = createClient({ fetch });
    await client.locateGivenIP("8.8.8.8");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/geoip/8.8.8.8");
  });

  test("createTransaction posts a JSON body", async () => {
    const body = { transaction: { currency_code: "EUR", transaction_lines: [] } };
    const { fetch, calls } = mockFetch(() => json({ transaction: { key: "tx-1" } }));
    const client = new TaxamoClient({ fetch });
    const result = await client.createTransaction(body);
    expect(result).toEqual({ transaction: { key: "tx-1" } });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("updateTransaction uses PUT with key path and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ transaction: { key: "tx 1" } }));
    const client = new TaxamoClient({ fetch });
    await client.updateTransaction("tx 1", { transaction: { note: "n" } });
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(new URL(call?.url ?? "").pathname).toBe("/api/v1/transactions/tx%201");
  });

  test("cancelTransaction uses DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = new TaxamoClient({ fetch });
    await expect(client.cancelTransaction("tx-1")).resolves.toEqual({ success: true });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ country_code: "PL" })
    );
    const client = new TaxamoClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.locateMyIP()).resolves.toEqual({ country_code: "PL" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TaxamoClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCurrenciesDict().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Incorrect token" }, 401));
    const client = new TaxamoClient({ fetch, maxRetries: 3 });
    await expect(client.getProductTypesDict()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TaxamoClient({ fetch, maxRetries: 0 });
    await expect(client.locateMyIP()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TaxamoClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.locateMyIP(controller.signal)).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unknown operation ids", async () => {
    const client = new TaxamoClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/geoip")).toThrow("Unsupported protocol");
    await expect(client.call("does_not_exist")).rejects.toThrow("Unknown operationId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new TaxamoClient({ fetch, token: "bad\r\nInjected: 1" });
    await expect(client.locateMyIP()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([...EXPECTED_ENDPOINTS]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("path parameters are required by the schema", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "getTransaction");
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ key: "tx-1" }).success).toBe(true);
  });

  test("handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ country_code: "PL" }));
    const tools = createMcpTools(new TaxamoClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "locateGivenIP");
    if (!tool) {
      throw new Error("locateGivenIP tool missing");
    }
    const result = await tool.handler({ ip: "8.8.8.8" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ country_code: "PL" }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/geoip/8.8.8.8");
  });

  test("handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Incorrect token" }, 401));
    const server = createMcpServer(new TaxamoClient({ fetch }));
    const invalid = await server.callTool("get_transaction", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_transaction", { key: "tx-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new TaxamoClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
