import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, SkuBindingsApiError, SkuBindingsClient, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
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
): SkuBindingsClient {
  return new SkuBindingsClient({
    baseUrl: "https://vtex.local/api",
    appKey: "test-key",
    appToken: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("SkuBindingsClient", () => {
  test("getBySkuId issues an authenticated GET on the skusellers path", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, [{ Id: 48, SellerId: "cosmetics1", StockKeepingUnitId: 1, SellerSkuId: "42", IsActive: true }])
    );
    const client = makeClient(fetch);
    const bindings = await client.getBySkuId("1");
    expect(bindings).toHaveLength(1);
    expect(bindings[0]?.SellerId).toBe("cosmetics1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://vtex.local/api/catalog/pvt/skusellers/1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("test-key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("test-token");
  });

  test("activateSkuBinding interpolates both path parameters and sends no body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.activateSkuBinding("vtxkfj7352", "71")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/activate/vtxkfj7352/71");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("getPagedAdmin forwards filters as query parameters and omits undefined ones", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ SkuSellerId: 102, IsActive: true }]));
    const client = makeClient(fetch);
    const rows = await client.getPagedAdmin({ sellerId: "vtxkfj7352", isActive: true, size: "1" });
    expect(rows).toHaveLength(1);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/api/sku-binding/pvt/skuseller/admin");
    expect(url.searchParams.get("sellerId")).toBe("vtxkfj7352");
    expect(url.searchParams.get("isActive")).toBe("true");
    expect(url.searchParams.get("size")).toBe("1");
    expect(url.searchParams.has("skuId")).toBe(false);
    expect(url.searchParams.has("sellerSkuId")).toBe(false);
  });

  test("changeNotification and changeNotificationWithSellerSku hit distinct paths", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.changeNotification("10");
    await client.changeNotificationWithSellerSku("101", "1");
    expect(calls[0]?.url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/changenotification/10");
    expect(calls[1]?.url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/changenotification/101/1");
  });

  test("insertSkuBinding serialises the JSON request body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.insertSkuBinding({
      IsActive: true,
      SellerId: "vtxkfj7352",
      SellerStockKeepingUnitId: "71",
      StockKeepingUnitId: 1,
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      IsActive: true,
      SellerId: "vtxkfj7352",
      SellerStockKeepingUnitId: "71",
      StockKeepingUnitId: 1,
    });
  });

  test("getPagedBySellerId sends page and size as required query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ StockKeepingUnitId: 121 }]));
    const client = makeClient(fetch);
    await client.getPagedBySellerId("vtxkfj7352", { page: "1", size: "2" });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/api/sku-binding/pvt/skuseller/paged/sellerid/vtxkfj7352");
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("size")).toBe("2");
  });

  test("getSkuSeller and bindToAnotherSku share a path but differ by method", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(200, { SkuSellerId: 799, SellerId: "myseller", IsActive: true })
        : new Response(null, { status: 204 })
    );
    const client = makeClient(fetch);
    const seller = await client.getSkuSeller("101", "1");
    expect(seller.SkuSellerId).toBe(799);
    await client.bindToAnotherSku("101", "1", { StockKeepingUnitId: 1 });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe(calls[1]?.url);
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ StockKeepingUnitId: 1 });
  });

  test("deleteSkuSellerAssociation and deactivateSkuBinding reach their own paths", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.deleteSkuSellerAssociation("vtxkfj7352", "71");
    await client.deactivateSkuBinding("vtxkfj7352", "71");
    expect(calls[0]?.url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/remove/vtxkfj7352/71");
    expect(calls[1]?.url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/inactivate/vtxkfj7352/71");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, [{ Id: 1 }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const bindings = await client.getBySkuId("1");
    expect(bindings).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "too many requests" }, { "Retry-After": "0" })
        : jsonResponse(200, [{ SellerId: "vtxkfj7352" }])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const rows = await client.getAllBySellerId("vtxkfj7352");
    expect(rows).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a SkuBindingsApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { message: "Seller StockKeepingUnit not found" }));
    const client = makeClient(fetch);
    const err = await client.getBySkuId("1").catch((caught: unknown) => caught);
    expect(err instanceof SkuBindingsApiError).toBe(true);
    const apiError = err as SkuBindingsApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { message: string }).message).toBe("Seller StockKeepingUnit not found");
  });

  test("refreshes credentials through getCredentials for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new SkuBindingsClient({
      fetch,
      maxRetries: 0,
      getCredentials: () => {
        counter += 1;
        return { appKey: `key-${counter}`, appToken: `token-${counter}` };
      },
    });
    await client.getBySkuId("1");
    await client.getBySkuId("2");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[1]?.headers.get("X-VTEX-API-AppToken")).toBe("token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://vtex.local/api",
      "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}",
      { sellerId: "seller 1", sellerSkuId: "71" },
      { size: 2, page: undefined }
    );
    expect(url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/seller%201/71?size=2");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://vtex.local/api", "/catalog/pvt/skusellers/{skuId}", { skuId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/catalog/pvt/skusellers/1")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://vtex.local/api", "/sku-binding/pvt/skuseller/{sellerId}/{sellerSkuId}")).toThrow(
      "Missing required path parameter: sellerId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://vtex.local/api", "/sku-binding/pvt/skuseller/admin", undefined, {
      sellerId: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_sku_bindings_by_sku_id handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ Id: 48, SellerId: "cosmetics1" }]));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_sku_bindings_by_sku_id", { skuId: "1" }, client);
    expect(result).toEqual([{ Id: 48, SellerId: "cosmetics1" }]);
    expect(calls[0]?.url).toBe("https://vtex.local/api/catalog/pvt/skusellers/1");
  });

  test("insert_sku_binding handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const body = { IsActive: true, SellerId: "vtxkfj7352", SellerStockKeepingUnitId: "71", StockKeepingUnitId: 1 };
    await callMcpTool("insert_sku_binding", { body }, client);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/insertion");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("get_paged_sku_bindings_by_seller_id forwards page and size", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ StockKeepingUnitId: 121 }]));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_paged_sku_bindings_by_seller_id",
      { sellerId: "vtxkfj7352", page: "1", size: "2" },
      client
    );
    expect(result).toEqual([{ StockKeepingUnitId: 121 }]);
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("page")).toBe("1");
    expect(url.searchParams.get("size")).toBe("2");
  });

  test("bind_seller_sku_to_another_sku issues a PUT with the JSON body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await callMcpTool("bind_seller_sku_to_another_sku", { sellerId: "101", sellerSkuId: "1", body: { StockKeepingUnitId: 1 } }, client);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://vtex.local/api/sku-binding/pvt/skuseller/101/1");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ StockKeepingUnitId: 1 });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_sku_bindings_by_sku_id");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ skuId: "1", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ skuId: "1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-vtex.local-sku-bindings-api-1.0-openapi", "test"))).toBe(
      true
    );
  });
});
