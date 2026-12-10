import { describe, expect, test } from "bun:test";
import { CatalogApiError, CatalogClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";
import { OPERATIONS, getOperation } from "../src/operations";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records every call and replays scripted responses. */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): CatalogClient {
  return new CatalogClient({
    baseUrl: "https://vtex.local",
    appKey: "test-key",
    appToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("CatalogClient", () => {
  test("getProduct authenticates with VTEX headers and hits the product path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Id: 42, Name: "T-Shirt" }));
    const client = makeClient(fetch);
    const product = await client.getProduct(42);
    expect(product).toEqual({ Id: 42, Name: "T-Shirt" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://vtex.local/api/catalog/pvt/product/42");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("test-key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("test-token");
  });

  test("createSku sends a JSON body and returns the created SKU", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Id: 70, Name: "Size 10" }));
    const client = makeClient(fetch);
    const body = {
      ProductId: 42,
      Name: "Size 10",
      PackagedHeight: 10,
      PackagedLength: 10,
      PackagedWidth: 10,
      PackagedWeightKg: 10,
    };
    const sku = await client.createSku(body);
    expect(sku.Id).toBe(70);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("call interpolates path parameters and forwards query values", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { ProductId: 1, StoreId: 2 }));
    const client = makeClient(fetch);
    await client.call("get_api_catalog_pvt_product_productId_salespolicy", { path: { productId: 7 } });
    await client.call("get_api_catalog_system_pvt_sku_stockkeepingunitbyid_skuId", {
      path: { skuId: 9 },
      query: { sc: 1 },
    });
    expect(calls[0]?.url).toBe("https://vtex.local/api/catalog/pvt/product/7/salespolicy");
    expect(calls[1]?.url).toBe("https://vtex.local/api/catalog_system/pvt/sku/stockkeepingunitbyid/9?sc=1");
  });

  test("call throws when a required path parameter is missing", () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    expect(() => client.call("get_api_catalog_pvt_product_productId", {})).toThrow(
      "Missing required path parameter: productId"
    );
  });

  test("call rejects unknown operation ids", () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    expect(() => client.call("does_not_exist", {})).toThrow("Unknown operation: does_not_exist");
  });

  test("call sends multipart form data for file import operations", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    const form = new FormData();
    form.set("file", "xls-content");
    await client.call("post_api_catalog_pvt_collection_collectionId_stockkeepingunit_importinsert", {
      path: { collectionId: 1 },
      formData: form,
    });
    expect(calls[0]?.url).toBe("https://vtex.local/api/catalog/pvt/collection/1/stockkeepingunit/importinsert");
    expect(calls[0]?.body instanceof FormData).toBe(true);
  });

  test("deleteBrand tolerates an empty 200 response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteBrand(123)).resolves.toBeUndefined();
    expect(calls[0]?.url).toBe("https://vtex.local/api/catalog/pvt/brand/123");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, [{ id: 1 }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const brands = await client.listBrands();
    expect(brands).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { Id: 1, Name: "Padrão", IsDefault: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const condition = await client.getCommercialCondition(1);
    expect(condition.Name).toBe("Padrão");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a CatalogApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { message: "Product not found", code: 40400, statusCode: 404 })
    );
    const client = makeClient(fetch);
    const err = await client.getProduct(999).catch((caught: unknown) => caught);
    expect(err instanceof CatalogApiError).toBe(true);
    const apiError = err as CatalogApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Product not found");
  });

  test("preserves a non-JSON error body as text", async () => {
    const { fetch } = mockTransport(
      () =>
        new Response("Seller StockKeepingUnit `10` not found", {
          status: 404,
          headers: { "Content-Type": "text/plain" },
        })
    );
    const client = makeClient(fetch);
    const err = await client
      .request("GET", "/api/catalog_system/pvt/skuseller/changenotification/{skuId}", { pathParams: { skuId: 10 } })
      .catch((caught: unknown) => caught);
    expect(err instanceof CatalogApiError).toBe(true);
    expect((err as CatalogApiError).body).toBe("Seller StockKeepingUnit `10` not found");
  });

  test("derives the account host when accountName is provided", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = new CatalogClient({
      accountName: "mystore",
      environment: "vtexcommercestable",
      fetch,
      maxRetries: 0,
    });
    await client.listBrands();
    expect(calls[0]?.url).toBe("https://mystore.vtexcommercestable.com.br/api/catalog_system/pvt/brand/list");
  });

  test("rejects header values containing CR or LF", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new CatalogClient({
      baseUrl: "https://vtex.local",
      headers: { "X-Evil": "a\r\nX-Injected: 1" },
      fetch,
      maxRetries: 0,
    });
    await expect(client.listBrands()).rejects.toThrow("CR or LF");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new CatalogClient({
      baseUrl: "https://vtex.local",
      fetch: hangingFetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.listBrands()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://vtex.local",
      "/api/catalog/pvt/collection/{collectionId}/products",
      { collectionId: 151 },
      { page: 2, pageSize: 15, Filter: undefined }
    );
    expect(url).toBe("https://vtex.local/api/catalog/pvt/collection/151/products?page=2&pageSize=15");
  });

  test("appends exploded array query values", () => {
    const url = buildUrl("https://vtex.local", "/api/catalog_system/pvt/sku/stockkeepingunitids", undefined, {
      page: 1,
      pagesize: 25,
      extra: [1, 2],
    });
    expect(url).toBe(
      "https://vtex.local/api/catalog_system/pvt/sku/stockkeepingunitids?page=1&pagesize=25&extra=1&extra=2"
    );
  });

  test("keeps an existing base path prefix", () => {
    const url = buildUrl("https://vtex.local/api/", "/catalog/pvt/attachments");
    expect(url).toBe("https://vtex.local/api/catalog/pvt/attachments");
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://vtex.local", "/api/catalog/pvt/product/{productId}", { productId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/api/catalog/pvt/attachments")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://vtex.local", "/api/catalog/pvt/product/{productId}")).toThrow(
      "Missing required path parameter: productId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://vtex.local", "/api/catalog/pvt/attachments", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS).toHaveLength(OPERATIONS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"]).toContain(ep.method);
    }
  });

  test("get_product handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Id: 42, Name: "T-Shirt" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_api_catalog_pvt_product_productId", { productId: 42 }, client);
    expect(result).toEqual({ Id: 42, Name: "T-Shirt" });
    expect(calls[0]?.url).toBe("https://vtex.local/api/catalog/pvt/product/42");
  });

  test("create_sku handler validates and forwards the JSON body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Id: 70 }));
    const client = makeClient(fetch);
    const body = {
      ProductId: 42,
      Name: "Size 10",
      PackagedHeight: 10,
      PackagedLength: 10,
      PackagedWidth: 10,
      PackagedWeightKg: 10,
    };
    const result = await callMcpTool("post_api_catalog_pvt_stockkeepingunit", { body }, client);
    expect(result).toEqual({ Id: 70 });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("query parameters are forwarded from the tool input", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { items: [], paging: {} }));
    const client = makeClient(fetch);
    await callMcpTool("get_api_catalog_system_pvt_brand_pagedlist", { query: { page: 1, pageSize: 5 } }, client);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/api/catalog_system/pvt/brand/pagedlist");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("pageSize")).toBe("5");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_api_catalog_pvt_product_productId");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ productId: 1, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ productId: 1 }).success).toBe(true);
  });

  test("rejects unknown query parameters on operations with a query schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_api_catalog_system_pvt_brand_pagedlist");
    expect(tool?.inputSchema.safeParse({ query: { page: 1, pageSize: 5 } }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ query: { page: 1, pageSize: 5, evil: "x" } }).success).toBe(false);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("getOperation resolves ids and rejects unknown ones", () => {
    const operation = getOperation("get_api_catalog_system_pvt_seller_sellerId");
    expect(operation.method).toBe("GET");
    expect(operation.path).toBe("/api/catalog_system/pvt/seller/{sellerId}");
    expect(() => getOperation("nope")).toThrow("Unknown operation: nope");
  });
});
