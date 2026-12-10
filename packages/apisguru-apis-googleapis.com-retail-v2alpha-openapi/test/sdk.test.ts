import { describe, expect, test } from "bun:test";
import { RetailApiError, RetailClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
): RetailClient {
  return new RetailClient({
    baseUrl: "https://retail.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const CATALOG = "projects/123/locations/global/catalogs/default_catalog";

describe("RetailClient", () => {
  test("listProducts issues a bearer-authenticated GET on the branch products path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { products: [{ id: "sku-1" }] }));
    const client = makeClient(fetch);
    const res = await client.listProducts(`${CATALOG}/branches/default_branch`, { pageSize: 5 });
    expect(res).toEqual({ products: [{ id: "sku-1" }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://retail.googleapis.com/v2alpha/${CATALOG}/branches/default_branch/products?pageSize=5`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("createProduct sends a JSON body and forwards the productId", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "sku-2", title: "Shoe" }));
    const client = makeClient(fetch);
    const product = await client.createProduct(`${CATALOG}/branches/0`, { title: "Shoe" }, { productId: "sku-2" });
    expect(product.id).toBe("sku-2");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ title: "Shoe" });
    expect(calls[0]?.url).toContain("productId=sku-2");
  });

  test("patchServingConfig uses PATCH with an update mask on the templated name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "cfg-1" }));
    const client = makeClient(fetch);
    const name = `${CATALOG}/servingConfigs/default_serving_config`;
    await client.patchServingConfig(name, { displayName: "Default" }, { updateMask: "displayName" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toBe(`https://retail.googleapis.com/v2alpha/${name}?updateMask=displayName`);
  });

  test("completeQuery repeats array query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { completionResults: [] }));
    const client = makeClient(fetch);
    await client.completeQuery(CATALOG, { query: "ru", languageCodes: ["en-US", "sr-Latn"], maxSuggestions: 3 });
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe(`/v2alpha/${CATALOG}:completeQuery`);
    expect(url.searchParams.getAll("languageCodes")).toEqual(["en-US", "sr-Latn"]);
    expect(url.searchParams.get("maxSuggestions")).toBe("3");
  });

  test("deleteServingConfig accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteServingConfig(`${CATALOG}/servingConfigs/cfg`)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("collectUserEvent sends its arguments as query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { contentType: "application/json" }));
    const client = makeClient(fetch);
    const res = await client.collectUserEvent(CATALOG, { userEvent: "url-encoded", ets: "1234" });
    expect(res.contentType).toBe("application/json");
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("userEvent")).toBe("url-encoded");
    expect(url.searchParams.get("ets")).toBe("1234");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { catalogs: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const res = await client.listCatalogs("projects/123/locations/global");
    expect(res).toEqual({ catalogs: [] });
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { done: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const op = await client.getOperation("projects/123/operations/op-1");
    expect(op.done).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a RetailApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(404, { error: { code: 404, message: "Catalog not found" } }));
    const client = makeClient(fetch);
    const err = await client.listModels(CATALOG).catch((caught: unknown) => caught);
    expect(err instanceof RetailApiError).toBe(true);
    const apiError = err as RetailApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Catalog not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new RetailClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getDefaultBranch(CATALOG);
    await client.getDefaultBranch(CATALOG);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("merges client-level query parameters into every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = new RetailClient({ fetch, maxRetries: 0, query: { key: "api-key" } });
    await client.search(`${CATALOG}/servingConfigs/default_serving_config`, { query: "shoes" });
    const url = new URL(String(calls[0]?.url));
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ query: "shoes" });
  });
});

describe("buildUrl", () => {
  test("encodes path segments while keeping resource separators", () => {
    const url = buildUrl("https://retail.googleapis.com", "/v2alpha/{parent}/products", {
      parent: "projects/1/locations/global catalogs/x",
    });
    expect(url).toBe("https://retail.googleapis.com/v2alpha/projects/1/locations/global%20catalogs/x/products");
  });

  test("appends query strings and skips undefined values", () => {
    const url = buildUrl("https://retail.googleapis.com", "/v2alpha/{catalog}:getDefaultBranch", { catalog: "c" }, {
      pageSize: 10,
      pageToken: undefined,
    });
    expect(url).toBe("https://retail.googleapis.com/v2alpha/c:getDefaultBranch?pageSize=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://retail.googleapis.com", "/v2alpha/{name}", { name: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v2alpha/me")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://retail.googleapis.com", "/v2alpha/{catalog}:completeQuery")).toThrow(
      "Missing required path parameter: catalog"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://retail.googleapis.com", "/v2alpha/x", undefined, { q: "a\r\nX-Injected: 1" });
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

  test("list_products handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { products: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_products", { parent: `${CATALOG}/branches/0`, pageSize: 2 }, client);
    expect(result).toEqual({ products: [] });
    expect(calls[0]?.url).toContain(`/v2alpha/${CATALOG}/branches/0/products?pageSize=2`);
  });

  test("create_control handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "control-1" }));
    const client = makeClient(fetch);
    const payload = { displayName: "Boost shoes", solutionTypes: ["SOLUTION_TYPE_SEARCH"] };
    const result = await callMcpTool(
      "create_control",
      { parent: CATALOG, controlId: "boost", body: payload },
      client
    );
    expect(result).toEqual({ name: "control-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(payload);
    expect(calls[0]?.url).toContain("controlId=boost");
  });

  test("search handler interpolates the placement path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: [] }));
    const client = makeClient(fetch);
    const placement = `${CATALOG}/servingConfigs/default_search`;
    const result = await callMcpTool("search", { placement, body: { query: "red shoes" } }, client);
    expect(result).toEqual({ results: [] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`https://retail.googleapis.com/v2alpha/${placement}:search`);
  });

  test("predict handler forwards the recommendation request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { results: [{ id: "sku-1" }] }));
    const client = makeClient(fetch);
    const placement = `${CATALOG}/servingConfigs/default_config`;
    const body = { userEvent: { eventType: "detail-page-view", visitorId: "v-1" }, pageSize: 5 };
    const result = await callMcpTool("predict", { placement, body }, client);
    expect(result).toEqual({ results: [{ id: "sku-1" }] });
    expect(calls[0]?.url).toBe(`https://retail.googleapis.com/v2alpha/${placement}:predict`);
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_models");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: CATALOG, unexpected: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ parent: CATALOG }).success).toBe(true);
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });
});
