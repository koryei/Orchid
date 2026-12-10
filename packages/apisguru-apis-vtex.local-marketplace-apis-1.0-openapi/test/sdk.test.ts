import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const empty = (): Response => new Response(null, { status: 202 });
const noCalls = (): Response => json({});

const leadBody = {
  sellerEmail: "seller@email.com",
  sellerName: "Seller Name",
  sellerAccountName: "seller123",
  salesChannel: "1",
  email: "admin@email.com",
  sellerType: 1,
  accountId: "5fb38ace-d95e-45ad-970d-ee97cce9fbcd",
  document: "12345671000",
  hasAcceptedLegalTerms: true,
  address: {
    postalcode: "12345678",
    complement: "Appartment 1234",
    street: "VTEX street",
    number: "25",
    neighborhood: "VTEX quarter",
    state: "RJ",
    city: "Rio de Janeiro",
  },
  accountable: { name: "Jane Smith", email: "email@email.com", phone: "1234567890" },
};

const commission = {
  categoryId: "6",
  categoryFullPath: null,
  productCommissionPercentage: 9.85,
  freightCommissionPercentage: 2.43,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    expect(keys).toContain("PATCH /seller-register/pvt/sellers/{sellerId}");
    expect(keys).toContain("PUT /seller-register/pvt/sellers/{sellerId}/commissions/categories");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("builds the VTEX URL with account, environment and encoded path params", () => {
    const client = new OrchidClient({ accountName: "mystore", environment: "vtexcommercestable" });
    const url = client.buildUrl(
      "/seller-register/pvt/sellers/{sellerId}",
      { sellerId: "seller/123" },
      { sc: "1", empty: undefined }
    );
    expect(url.origin).toBe("https://mystore.vtexcommercestable.com.br");
    expect(url.pathname).toBe("/api/seller-register/pvt/sellers/seller%2F123");
    expect(url.searchParams.get("sc")).toBe("1");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("rejects unsupported protocols and missing path params", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sellers")).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.buildUrl("/sellers/{sellerId}")).toThrow("Missing path parameter");
  });

  test("sends app key and token headers and forwards query filters", async () => {
    const { fetch, calls } = mockFetch(noCalls);
    const client = createClient({ fetch, appKey: "key-1", appToken: "token-1", accountName: "acme" });
    await client.listSellers({ isActive: true, sc: "2", sellerType: 2, sort: "id:asc" });
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(call?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/api/seller-register/pvt/sellers");
    expect(url.searchParams.get("accountName")).toBe("acme");
    expect(url.searchParams.get("isActive")).toBe("true");
    expect(url.searchParams.get("sc")).toBe("2");
    expect(url.searchParams.get("sellerType")).toBe("2");
  });

  test("notifications post to the seller/sku path and return void", async () => {
    const { fetch, calls } = mockFetch(empty);
    const client = new OrchidClient({ fetch });
    await expect(
      client.notifyInventoryChange({ sellerId: "seller123", skuId: "1234" })
    ).resolves.toBeUndefined();
    await client.notifyPriceChange({ sellerId: "seller123", skuId: "1234" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/notificator/seller123/changenotification/1234/inventory");
    expect(calls[1]?.url).toContain("/notificator/seller123/changenotification/1234/price");
  });

  test("serializes JSON bodies for seller lead creation and acceptance", async () => {
    const { fetch, calls } = mockFetch(noCalls);
    const client = new OrchidClient({ fetch });
    await client.createSellerLead(leadBody);
    await client.acceptSellerLead({ sellerLeadId: "lead-1" }, leadBody);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ sellerName: "Seller Name" });
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.url).toContain("/seller-leads/lead-1");
  });

  test("createSellerFromSellerLead sends the isActive query param", async () => {
    const { fetch, calls } = mockFetch(noCalls);
    const client = new OrchidClient({ fetch });
    await client.createSellerFromSellerLead({ sellerLeadId: "lead-1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/seller-register/pvt/seller-leads/lead-1/seller");
    expect(url.searchParams.get("isActive")).toBe("false");
  });

  test("commission and mapping endpoints hit their exact paths", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, accountName: "acme" });
    await client.listSellerCommissions({ sellerId: "s1" });
    await client.bulkUpsertSellerCommissions({ sellerId: "s1" }, [commission]);
    await client.getSellerCommission({ sellerId: "s1", categoryId: "6" });
    await client.upsertSellerCommission({ sellerId: "s1", categoryId: "6" }, commission);
    await client.removeSellerCommission({ sellerId: "s1", categoryId: "6" });
    await client.getSalesChannelMapping({ sellerId: "s1" });
    await client.upsertSalesChannelMapping({ sellerId: "s1" }, [
      { marketplaceSalesChannel: 1, sellerChannel: "GCB" },
    ]);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      "GET /api/seller-register/pvt/sellers/s1/commissions",
      "PUT /api/seller-register/pvt/sellers/s1/commissions/categories",
      "GET /api/seller-register/pvt/sellers/s1/commissions/6",
      "PUT /api/seller-register/pvt/sellers/s1/commissions/6",
      "DELETE /api/seller-register/pvt/sellers/s1/commissions/6",
      "GET /api/seller-register/pvt/sellers/s1/sales-channel/mapping",
      "PUT /api/seller-register/pvt/sellers/s1/sales-channel/mapping",
    ]);
    const mappingUrl = new URL(calls[5]?.url ?? "");
    expect(mappingUrl.searchParams.get("an")).toBe("acme");
  });

  test("updateSeller patches a seller with an array body", async () => {
    const { fetch, calls } = mockFetch(noCalls);
    const client = new OrchidClient({ fetch });
    await client.updateSeller({ sellerId: "s1" }, [
      { operation: "replace", path: "/name", value: "New name" },
    ]);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([
      { operation: "replace", path: "/name", value: "New name" },
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listMatchedOffers()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSeller({ sellerId: "s1" }).catch((err: unknown) => err);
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
    await expect(client.listSellerLeads({})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getProductOffers({ productId: "1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getSkuOffers({ productId: "1", skuId: "2" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(noCalls);
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listSellers({})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(23);
    expect(new Set(keys).size).toBe(23);
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect([...keys].sort()).toEqual([...sdkKeys].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("strict schemas reject unknown fields", () => {
    const strict = MCP_TOOLS.filter((tool) => tool.name !== "upsert_seller");
    expect(strict).toHaveLength(22);
    for (const tool of strict) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_matched_offers handler executes the SDK call", async () => {
    const offers = [
      {
        ProductId: "1",
        ProductName: "Product",
        CategoryId: 2,
        BrandId: 3,
        LastModified: "2021-05-06T21:37:24",
        Skus: [],
      },
    ];
    const { fetch } = mockFetch(() => json(offers));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_matched_offers");
    if (!tool) {
      throw new Error("get_matched_offers tool missing");
    }
    const result = await tool.handler({ rows: 5, start: 0 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
  });

  test("inventory_notification returns ok for an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(empty);
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("inventory_notification", {
      sellerId: "seller123",
      skuId: "1234",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_seller", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_seller", { sellerId: "s1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(noCalls).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(23);
  });
});
