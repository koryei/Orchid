import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceHealthMetadataClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ResourceHealthMetadataListBySiteInput,
  ResourceHealthMetadataListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SUBSCRIPTION = "4adb32ad-8327-4cbb-b775-b84b4465bb38";
const RESOURCE_GROUP = "Default-Web-NorthCentralUS";
const SITE = "newsiteinnewASE-NCUS";

const METADATA = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/resourceHealthMetadata/default`,
  name: "default",
  type: "Microsoft.Web/sites/resourceHealthMetadata",
  properties: { category: "Shared", signalAvailability: true },
};

const COLLECTION = { nextLink: "", value: [METADATA] };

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

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 6 ResourceHealthMetadata operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(6);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Web/resourceHealthMetadata")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/resourceHealthMetadata/default"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{name}/slots/{slot}/resourceHealthMetadata/default"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("resource_health_metadata_get_by_site_slot")?.operationId).toBe(
      "ResourceHealthMetadata_GetBySiteSlot"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/resourceHealthMetadata",
        { subscriptionId: "sub-1", resourceGroupName: "rg-1" }
      )
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Web/resourceHealthMetadata");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and control characters", () => {
    expect(sanitizePathParam(RESOURCE_GROUP)).toBe(RESOURCE_GROUP);
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ResourceHealthMetadataClient", () => {
  test("list calls the subscription-wide endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: SUBSCRIPTION });

    expect(result.value[0]?.properties?.category).toBe("Shared");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Web/resourceHealthMetadata`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("listByResourceGroup targets the resource group path", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByResourceGroup({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });

    expect(result.nextLink).toBe("");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/resourceHealthMetadata`
    );
  });

  test("listBySite returns the site collection", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const client = new ResourceHealthMetadataClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listBySite({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: SITE,
    });

    expect(result.value.length).toBe(1);
    expect(mock.calls[0]?.url).toStartWith(
      `https://example.test/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/resourceHealthMetadata`
    );
  });

  test("getBySite returns the default metadata document", async () => {
    const mock = makeFetch([jsonResponse(METADATA)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBySite({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: SITE,
    });

    expect(result.properties?.signalAvailability).toBe(true);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/resourceHealthMetadata/default`
    );
  });

  test("listBySiteSlot includes the slot segment", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listBySiteSlot({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: SITE,
      slot: "Production",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/slots/Production/resourceHealthMetadata`
    );
  });

  test("getBySiteSlot requests the slot default document", async () => {
    const mock = makeFetch([jsonResponse(METADATA)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getBySiteSlot({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: SITE,
      slot: "Production",
    });

    expect(result.name).toBe("default");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Web/sites/${SITE}/slots/Production/resourceHealthMetadata/default`
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(COLLECTION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.list({ subscriptionId: SUBSCRIPTION });

    expect(result.value.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.list({ subscriptionId: SUBSCRIPTION })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    let caught: unknown = undefined;
    try {
      await client.list({ subscriptionId: SUBSCRIPTION });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(ApiError);
    expect(caught instanceof ApiError ? caught.status : 0).toBe(404);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.list({ subscriptionId: SUBSCRIPTION })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.list({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.list({ subscriptionId: SUBSCRIPTION })).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("resource_health_metadata_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resource_health_metadata_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(COLLECTION);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-08-01");
  });

  test("resource_health_metadata_list_by_resource_group handler forwards the resource group", async () => {
    const mock = makeFetch([jsonResponse(COLLECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resource_health_metadata_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain(`/resourceGroups/${RESOURCE_GROUP}/`);
  });

  test("resource_health_metadata_get_by_site handler returns the metadata document", async () => {
    const mock = makeFetch([jsonResponse(METADATA)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resource_health_metadata_get_by_site");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: SITE,
    });
    expect(result).toEqual(METADATA);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("resource_health_metadata_get_by_site_slot handler requests the slot path", async () => {
    const mock = makeFetch([jsonResponse(METADATA)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resource_health_metadata_get_by_site_slot");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: SITE,
      slot: "Production",
    });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain(
      "/slots/Production/resourceHealthMetadata/default"
    );
  });

  test("resource_health_metadata_list_by_site_slot handler omits nextLink when absent", async () => {
    const mock = makeFetch([jsonResponse({ value: [METADATA] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "resource_health_metadata_list_by_site_slot");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      name: SITE,
      slot: "staging",
    });
    expect(result).toEqual({ value: [METADATA] });
  });
});

describe("Zod schemas", () => {
  test("ResourceHealthMetadataListInput rejects unknown properties", () => {
    expect(ResourceHealthMetadataListInput.safeParse({ subscriptionId: "s", extra: true }).success).toBe(false);
  });

  test("ResourceHealthMetadataListInput rejects an empty subscription id", () => {
    expect(ResourceHealthMetadataListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ResourceHealthMetadataListBySiteInput requires the site name", () => {
    expect(
      ResourceHealthMetadataListBySiteInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
      }).success
    ).toBe(false);
    expect(
      ResourceHealthMetadataListBySiteInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        name: "site",
      }).success
    ).toBe(true);
  });
});
