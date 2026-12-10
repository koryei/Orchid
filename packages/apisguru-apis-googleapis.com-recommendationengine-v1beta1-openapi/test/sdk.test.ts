import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  createCollectUserEventTool,
  createGetOperationTool,
  createListCatalogItemsTool,
  createListCatalogsTool,
  createPatchCatalogItemTool,
  createPredictTool,
  createPurgeUserEventsTool,
  createWriteUserEventTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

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
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const PARENT = "projects/1234/locations/global/catalogs/default_catalog";
const EVENT_PARENT = `${PARENT}/eventStores/default_event_store`;

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 17 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(17);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("DELETE /v1beta1/{name}")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}")).toBe(true);
    expect(keys.has("PATCH /v1beta1/{name}")).toBe(true);
    expect(keys.has("GET /v1beta1/{name}/operations")).toBe(true);
    expect(keys.has("POST /v1beta1/{name}:predict")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/catalogItems")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/catalogItems")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/catalogItems:import")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/catalogs")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/predictionApiKeyRegistrations")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/predictionApiKeyRegistrations")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/userEvents")).toBe(true);
    expect(keys.has("GET /v1beta1/{parent}/userEvents:collect")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/userEvents:import")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/userEvents:purge")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/userEvents:rejoin")).toBe(true);
    expect(keys.has("POST /v1beta1/{parent}/userEvents:write")).toBe(true);
  });

  test("MCP_TOOLS mirror SDK_ENDPOINTS with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(17);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("predict")?.path).toBe("/v1beta1/{name}:predict");
  });
});

describe("RecommendationEngineClient", () => {
  test("getOperation issues GET on the expanded resource path", async () => {
    const mock = makeFetch([jsonResponse({ name: "operations/abc", done: true })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getOperation(
      "projects/1/locations/global/catalogs/default_catalog/operations/abc",
      { alt: "json" }
    );

    expect(result.done).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://recommendationengine.googleapis.com");
    expect(url.pathname).toBe("/v1beta1/projects/1/locations/global/catalogs/default_catalog/operations/abc");
    expect(url.searchParams.get("alt")).toBe("json");
  });

  test("writeUserEvent posts a JSON body with content type and api key", async () => {
    const mock = makeFetch([jsonResponse({ eventType: "detail-page-view" })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "api-key" });
    const result = await client.writeUserEvent(
      EVENT_PARENT,
      { eventType: "detail-page-view" },
      { quotaUser: "tester" }
    );

    expect(result.eventType).toBe("detail-page-view");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify({ eventType: "detail-page-view" }));
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${EVENT_PARENT}/userEvents:write`);
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("quotaUser")).toBe("tester");
  });

  test("listCatalogItems forwards paging and filter parameters", async () => {
    const mock = makeFetch([jsonResponse({ catalogItems: [], nextPageToken: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listCatalogItems(PARENT, { pageSize: 25, pageToken: "tok", filter: "id=x" });

    expect(result.nextPageToken).toBe("next");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/catalogItems`);
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("filter")).toBe("id=x");
  });

  test("patchCatalogItem sends PATCH with updateMask query", async () => {
    const mock = makeFetch([jsonResponse({ id: "sku-1" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.patchCatalogItem(
      `${PARENT}/catalogItems/sku-1`,
      { id: "sku-1", title: "T" },
      { updateMask: "title" }
    );

    expect(result.id).toBe("sku-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PATCH");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/catalogItems/sku-1`);
    expect(url.searchParams.get("updateMask")).toBe("title");
    expect(call?.body).toBe(JSON.stringify({ id: "sku-1", title: "T" }));
  });

  test("collectUserEvent sends userEvent as a query parameter", async () => {
    const mock = makeFetch([jsonResponse({ contentType: "application/json" })]);
    const client = createClient({ fetch: mock.fetch });
    await client.collectUserEvent(EVENT_PARENT, "eventType=search", { ets: "1700000000000" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${EVENT_PARENT}/userEvents:collect`);
    expect(url.searchParams.get("userEvent")).toBe("eventType=search");
    expect(url.searchParams.get("ets")).toBe("1700000000000");
  });

  test("retries a 429 response honoring Retry-After then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ results: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.predict(`${EVENT_PARENT}/placements/home_page`, { dryRun: true });

    expect(result.results).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ purgedEventsCount: "3" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.purgeUserEvents(EVENT_PARENT, { filter: "eventType=search", force: true });

    expect(result.purgedEventsCount).toBe("3");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { message: "not found" } }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listCatalogs(PARENT)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listUserEvents(EVENT_PARENT)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nInjected: 1" } });

    await expect(client.listOperations("projects/1/operations")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects dot-segment path traversal attempts", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getOperation("../../etc/passwd")).rejects.toThrow("Invalid path segment");
    expect(mock.calls.length).toBe(0);
  });

  test("encodes unsafe characters inside a resource name segment", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await client.getOperation("projects/1/catalogItems/a b?c#d");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta1/projects/1/catalogItems/a%20b%3Fc%23d");
    expect(url.search).toBe("");
  });
});

describe("MCP tool handlers", () => {
  test("predict tool validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ results: [{ id: "sku-9" }] })]);
    const tool = createPredictTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      name: `${EVENT_PARENT}/placements/product_detail`,
      prediction: { dryRun: true, pageSize: 5 },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.results).toEqual([{ id: "sku-9" }]);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe(`/v1beta1/${EVENT_PARENT}/placements/product_detail:predict`);
  });

  test("predict schema rejects unknown properties", () => {
    const tool = createPredictTool();
    const parsed = tool.inputSchema.safeParse({ name: "placements/x", prediction: {}, unexpected: true });
    expect(parsed.success).toBe(false);
  });

  test("write_user_event handler forwards the parsed payload", async () => {
    const mock = makeFetch([jsonResponse({ eventType: "search" })]);
    const tool = createWriteUserEventTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      parent: EVENT_PARENT,
      event: { eventType: "search", userInfo: { visitorId: "v-1" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.eventType).toBe("search");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ eventType: "search", userInfo: { visitorId: "v-1" } }));
  });

  test("get_operation handler hits the resource path", async () => {
    const mock = makeFetch([jsonResponse({ name: "operations/1" })]);
    const tool = createGetOperationTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ name: "projects/1/operations/1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.name).toBe("operations/1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/v1beta1/projects/1/operations/1");
  });

  test("list_catalog_items handler passes paging options", async () => {
    const mock = makeFetch([jsonResponse({ catalogItems: [] })]);
    const tool = createListCatalogItemsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ parent: PARENT, pageSize: 10 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v1beta1/${PARENT}/catalogItems`);
    expect(url.searchParams.get("pageSize")).toBe("10");
  });

  test("list_catalogs handler rejects an empty parent", () => {
    const tool = createListCatalogsTool();
    expect(tool.inputSchema.safeParse({ parent: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ parent: PARENT }).success).toBe(true);
  });

  test("patch_catalog_item handler sends the update mask", async () => {
    const mock = makeFetch([jsonResponse({ id: "sku-2" })]);
    const tool = createPatchCatalogItemTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      name: `${PARENT}/catalogItems/sku-2`,
      updateMask: "title",
      item: { id: "sku-2", title: "New title" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("title");
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("purge_user_events handler posts the purge request body", async () => {
    const mock = makeFetch([jsonResponse({ purgedEventsCount: "1" })]);
    const tool = createPurgeUserEventsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      parent: EVENT_PARENT,
      request: { filter: 'visitorId = "v1"', force: true },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ filter: 'visitorId = "v1"', force: true }));
  });

  test("collect_user_event handler requires a user event payload", () => {
    const tool = createCollectUserEventTool();
    expect(tool.inputSchema.safeParse({ parent: EVENT_PARENT }).success).toBe(false);
    const ok = tool.inputSchema.safeParse({ parent: EVENT_PARENT, userEvent: "eventType=search" });
    expect(ok.success).toBe(true);
  });
});
