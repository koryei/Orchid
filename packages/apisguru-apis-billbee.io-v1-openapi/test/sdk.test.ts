import { describe, expect, test } from "bun:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BillbeeApiError, BillbeeClient, ROUTES, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport recording calls and replaying scripted responses. */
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
): BillbeeClient {
  return new BillbeeClient({
    baseUrl: "https://api.billbee.io",
    apiKey: "test-api-key",
    username: "user@example.com",
    password: "test-password",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("BillbeeClient transport", () => {
  test("sends API key and basic auth headers on a GET", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Data: [{ Id: 1 }], ErrorCode: 0 }));
    const client = makeClient(fetch);
    const result = await client.articleGetStocks();
    expect(result).toEqual({ Data: [{ Id: 1 }], ErrorCode: 0 });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.billbee.io/api/v1/products/stocks");
    expect(calls[0]?.headers.get("X-Billbee-Api-Key")).toBe("test-api-key");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("user@example.com:test-password")}`);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serializes a JSON body and interpolates numeric path parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Data: { Id: 42 } }));
    const client = makeClient(fetch);
    const result = await client.orderApiUpdateState({ pathParams: { id: 42 }, body: { NewStateId: 3 } });
    expect(result).toEqual({ Data: { Id: 42 } });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.billbee.io/api/v1/orders/42/orderstate");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ NewStateId: 3 });
  });

  test("repeats array query parameters once per element", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Data: [] }));
    const client = makeClient(fetch);
    await client.orderApiGetList({
      query: { page: 2, pageSize: 50, tag: ["a", "b"], excludeTags: true },
    });
    const url = calls[0]?.url ?? "";
    expect(url).toContain("page=2");
    expect(url).toContain("pageSize=50");
    expect(url).toContain("tag=a");
    expect(url).toContain("tag=b");
    expect(url).toContain("excludeTags=true");
    expect(url).not.toContain("shopId");
  });

  test("returns an empty object for a 204 No Content response", async () => {
    const { fetch } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.articleDeleteImage({ pathParams: { imageId: 7 } })).resolves.toEqual({});
  });

  test("wraps an array payload through the list helper", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, [{ Id: "hook-1" }]));
    const client = makeClient(fetch);
    await expect(client.webHookManagementGet()).resolves.toEqual([{ Id: "hook-1" }]);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { Message: "too many requests" }, { "Retry-After": "0" })
        : jsonResponse(200, { Data: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2 });
    await expect(client.articleGetStocks()).resolves.toEqual({ Data: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries an idempotent GET on 503 and gives up after maxRetries", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(503, { Message: "unavailable" }));
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const err = await client.articleGetStocks().catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).status).toBe(503);
    expect(calls).toHaveLength(2);
  });

  test("does not retry a POST on 500", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(500, { Message: "boom" }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    const err = await client.searchSearch({ body: { Term: "x" } }).catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).status).toBe(500);
    expect(calls).toHaveLength(1);
  });

  test("exposes the parsed error body on failure", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { Message: "Order not found", ErrorCode: 4 }));
    const client = makeClient(fetch);
    const err = await client.orderApiGet({ pathParams: { id: 1 } }).catch((e: unknown) => e);
    expect(err instanceof BillbeeApiError).toBe(true);
    expect((err as BillbeeApiError).status).toBe(404);
    expect((err as BillbeeApiError).body).toEqual({ Message: "Order not found", ErrorCode: 4 });
  });

  test("coerces a non-JSON object response into an empty object", async () => {
    const { fetch } = mockTransport(() => new Response("plain text", { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.shipmentGetPing()).resolves.toEqual({});
  });

  test("aborts a request when the timeout elapses", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new BillbeeClient({ fetch: hangingFetch as typeof globalThis.fetch, timeoutMs: 5, maxRetries: 0 });
    await expect(client.shipmentGetPing()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and skips undefined query values", () => {
    const url = buildUrl(
      "https://api.billbee.io",
      "/api/v1/orders/find/{id}/{partner}",
      { id: "A 1", partner: "shop/x" },
      { page: 1, tag: undefined }
    );
    expect(url).toBe("https://api.billbee.io/api/v1/orders/find/A%201/shop%2Fx?page=1");
  });

  test("keeps traversal attempts inside a single encoded segment", () => {
    const url = buildUrl("https://api.billbee.io", "/api/v1/products/{id}", { id: "../admin" });
    expect(url).toBe("https://api.billbee.io/api/v1/products/..%2Fadmin");
  });

  test("rejects non-http protocols and missing path parameters", () => {
    expect(() => buildUrl("file:///etc/passwd", "/api/v1/products")).toThrow();
    expect(() => buildUrl("https://api.billbee.io", "/api/v1/products/{id}", {})).toThrow();
  });

  test("never emits CR or LF into the query string", () => {
    const url = buildUrl("https://api.billbee.io", "/api/v1/events", undefined, { minDate: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("preserves a base path prefix from the configured base URL", () => {
    expect(buildUrl("https://proxy.test/billbee", "/api/v1/products/stocks")).toBe(
      "https://proxy.test/billbee/api/v1/products/stocks"
    );
  });
});

describe("route table", () => {
  test("every route row is a method, a path template and a payload shape", () => {
    for (const [name, [method, routePath, list]] of Object.entries(ROUTES)) {
      expect(name.length).toBeGreaterThan(0);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(method);
      expect(routePath.startsWith("/api/v1/")).toBe(true);
      expect(typeof list).toBe("boolean");
    }
  });

  test("generates one callable method per route row", () => {
    const client = new BillbeeClient({ fetch: globalThis.fetch });
    const methods = client as unknown as Record<string, unknown>;
    for (const name of Object.keys(ROUTES)) {
      expect(typeof methods[name]).toBe("function");
    }
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.path.startsWith("/")).toBe(true);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("order_api_get_list handler forwards query filters to the SDK", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Data: [], Paging: { Page: 1 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool("order_api_get_list", { page: 1, orderStateId: [3, 4] }, client);
    expect(result).toEqual({ Data: [], Paging: { Page: 1 } });
    expect(calls[0]?.url).toContain("/api/v1/orders?");
    expect(calls[0]?.url).toContain("orderStateId=3");
    expect(calls[0]?.url).toContain("orderStateId=4");
  });

  test("article_update_stock handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Data: { CurrentStock: 5 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "article_update_stock",
      { body: { Sku: "SKU-1", NewQuantity: 5, Reason: "count" } },
      client
    );
    expect(result).toEqual({ Data: { CurrentStock: 5 } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.billbee.io/api/v1/products/updatestock");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ Sku: "SKU-1", NewQuantity: 5, Reason: "count" });
  });

  test("web_hook_management_lookup interpolates a string id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { Id: "hook-1", WebHookUri: "https://x.test" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("web_hook_management_lookup", { id: "hook-1" }, client);
    expect(result).toEqual({ Id: "hook-1", WebHookUri: "https://x.test" });
    expect(calls[0]?.url).toBe("https://api.billbee.io/api/v1/webhooks/hook-1");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("customer_addresses_get_one");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: 1, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: 1 }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("parameterless tools accept an empty object only", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await callMcpTool("shipment_get_shippingproviders", {}, client);
    expect(calls[0]?.url).toBe("https://api.billbee.io/api/v1/shipment/shippingproviders");
    await expect(callMcpTool("shipment_get_shippingproviders", { extra: 1 }, client)).rejects.toThrow();
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/api/v1/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("MCP tool names are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(new Set(names).size).toBe(names.length);
    expect(MCP_TOOLS_BY_NAME.size).toBe(names.length);
  });

  test("package lives under the expected directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-billbee.io-v1-openapi", "test"))).toBe(true);
  });
});
