import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
  test("covers all 31 OpenAPI operations exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("POST /api/rnb/pvt/coupon/");
    expect(keys).toContain("DELETE /price-sheet/{skuId}");
    expect(keys).toContain("PUT /api/rnb/pvt/import/calculatorConfiguration/{promotionId}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("MCP tools mirror the SDK manifest one-to-one", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
  });
});

describe("OrchidClient", () => {
  test("getAllBenefits performs a GET with negotiated headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], limitConfiguration: { activesCount: 0, limit: 100 } }));
    const client = new OrchidClient({ fetch, appKey: "key", appToken: "token" });
    const result = await client.getAllBenefits();
    expect(result).toEqual({ items: [], limitConfiguration: { activesCount: 0, limit: 100 } });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://vtex.local/api/rnb/pvt/benefits/calculatorconfiguration");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token");
  });

  test("path parameters are encoded and query parameters forwarded", async () => {
    const { fetch, calls } = mockFetch(() => json({ couponCode: "promo 10" }));
    const client = createClient({ fetch, baseUrl: "https://account.vtexcommercestable.com.br/" });
    await client.getCouponByCode("promo 10", { query: { an: "account" } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://account.vtexcommercestable.com.br");
    expect(url.pathname).toBe("/api/rnb/pvt/coupon/promo%2010");
    expect(url.searchParams.get("an")).toBe("account");
  });

  test("createCoupon serializes the JSON body and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() => json({ couponCode: "summersale10" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createCoupon({ couponCode: "summersale10", maxItemsPerClient: 10 });
    expect(result).toEqual({ couponCode: "summersale10" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vtex.local/api/rnb/pvt/coupon/");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ couponCode: "summersale10", maxItemsPerClient: 10 });
  });

  test("massiveGeneration passes the quantity query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(["ctest-AAA", "ctest-BBB"]));
    const client = new OrchidClient({ fetch });
    const generated = await client.massiveGeneration(2, { couponCode: "ctest" });
    expect(generated).toEqual(["ctest-AAA", "ctest-BBB"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("quantity")).toBe("2");
  });

  test("CSV import uses text/csv content type and VTEX headers", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.createMultipleSkuPromotion("sku,effect\r\n1,10.5", {
      "X-VTEX-calculator-name": "Test",
      "X-VTEX-start-date": "2020-08-18T16:00:00+3:00",
      "X-VTEX-end-date": "2020-08-18T16:30:00+3:00",
      "X-VTEX-accumulate-with-manual-prices": "false",
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("text/csv");
    expect(calls[0]?.headers.get("X-VTEX-calculator-name")).toBe("Test");
    expect(calls[0]?.body).toBe("sku,effect\r\n1,10.5");
  });

  test("DELETE price-sheet operation forwards the sku path and an query", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteBySkuId("2390148", "account");
    expect(calls[0]?.method).toBe("DELETE");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/price-sheet/2390148");
    expect(url.searchParams.get("an")).toBe("account");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ items: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAllCoupons()).resolves.toEqual({ items: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getAllTaxes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getAllCoupons()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAllCoupons()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAllCoupons({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal segments", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/price-sheet")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.resolvePath("/price-sheet/{skuId}", { skuId: ".." })).toThrow(
      "Path traversal segment rejected"
    );
    expect(() => safe.resolvePath("/price-sheet/{skuId}", {})).toThrow("Missing path parameter: skuId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getAllCoupons({ headers: { "X-Test": "value\r\nInjected: 1" } })
    ).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes strict Zod schemas and executable handlers for every tool", () => {
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_all_coupons handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ couponCode: "test" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_all_coupons");
    if (!tool) {
      throw new Error("get_all_coupons tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"couponCode\":\"test\"}]");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_coupon_by_code", { couponCode: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_coupon_by_code", { couponCode: "promo10" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_multiple_coupons validates the nested payload", async () => {
    const { fetch, calls } = mockFetch(() => json(["promobf"]));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const rejected = await server.callTool("create_multiple_coupons", {
      entries: [{ couponConfiguration: { couponCode: "x" }, quantity: 1 }],
    });
    expect(rejected.isError).toBe(true);
    const accepted = await server.callTool("create_multiple_coupons", {
      entries: [
        {
          couponConfiguration: {
            couponCode: "promobf4",
            expirationIntervalPerUse: "00:00:00",
            maxItemsPerClient: 10,
            utmCampaign: "bf",
            utmSource: "fb",
          },
          quantity: 1,
        },
      ],
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls[0]?.url).toBe("https://vtex.local/api/rnb/pvt/multiple-coupons");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([
      {
        couponConfiguration: {
          couponCode: "promobf4",
          expirationIntervalPerUse: "00:00:00",
          maxItemsPerClient: 10,
          utmCampaign: "bf",
          utmSource: "fb",
        },
        quantity: 1,
      },
    ]);
  });

  test("per-call auth headers override the client credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch, appKey: "client-key" }));
    await server.callTool("get_all_taxes", { appKey: "call-key", appToken: "call-token" });
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("call-key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("call-token");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
