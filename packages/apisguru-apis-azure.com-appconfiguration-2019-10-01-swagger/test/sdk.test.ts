import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ConfigurationStore,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "myResourceGroup";
const STORE_NAME = "contoso";
const STORE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AppConfiguration/configurationStores/${STORE_NAME}`;
const STORE: ConfigurationStore = {
  id: STORE_PATH,
  location: "westus",
  name: STORE_NAME,
  properties: { endpoint: "https://contoso.azconfig.io", provisioningState: "Succeeded" },
  sku: { name: "Free" },
  type: "Microsoft.AppConfiguration/configurationStores",
};
const STORE_LIST = { value: [STORE] };
const API_KEY = {
  connectionString: "Endpoint=https://contoso.azconfig.io;Id=439AD01B4BE67DB1",
  id: "439AD01B4BE67DB1",
  name: "Primary",
  readOnly: false,
  value: "secret-in-mock",
};
const API_KEY_LIST = { value: [API_KEY] };
const KEY_VALUE = { key: "MaxRequests", label: "dev", value: "100" };
const OPERATIONS = {
  value: [
    {
      display: { provider: "Microsoft App Configuration", resource: "operations" },
      name: "Microsoft.AppConfiguration/operations/read",
    },
  ],
};

interface Recorded {
  url: URL;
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
      url,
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

const STORE_PARAMS = { resourceGroupName: RESOURCE_GROUP, configStoreName: STORE_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(11);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("ConfigurationStores_ListKeyValue");
  });
});

describe("OrchidClient", () => {
  test("listOperations requests the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.AppConfiguration/operations/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.AppConfiguration/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listConfigurationStores and listByResourceGroup pass skipToken through", async () => {
    const { fetch, calls } = mockFetch(() => json(STORE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listConfigurationStores("page-2");
    await client.listByResourceGroup(RESOURCE_GROUP);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.AppConfiguration/configurationStores`
    );
    expect(calls[0]?.url.searchParams.get("$skipToken")).toBe("page-2");
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AppConfiguration/configurationStores`
    );
    expect(calls[1]?.url.searchParams.get("$skipToken")).toBeNull();
  });

  test("getStore interpolates path params and createStore sends the PUT body", async () => {
    const { fetch, calls } = mockFetch((_url, init) => json(STORE, init?.method === "PUT" ? 201 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getStore(STORE_PARAMS);
    expect(fetched.name).toBe(STORE_NAME);
    const created = await client.createStore(STORE_PARAMS, { location: "westus", sku: { name: "Free" } });
    expect(created.sku.name).toBe("Free");
    expect(calls[0]?.url.pathname).toBe(STORE_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "westus", sku: { name: "Free" } });
  });

  test("updateStore uses PATCH and deleteStore tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(STORE, 202)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateStore(STORE_PARAMS, { tags: { Category: "Marketing" } });
    expect(updated.location).toBe("westus");
    const deleted = await client.deleteStore(STORE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("key tools hit ListKeys, RegenerateKey and listKeyValue with their bodies", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/ListKeys")) return json(API_KEY_LIST);
      if (url.pathname.endsWith("/RegenerateKey")) return json(API_KEY);
      return json(KEY_VALUE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.listKeys(STORE_PARAMS, "token-a");
    expect(keys.value?.[0]?.id).toBe("439AD01B4BE67DB1");
    const regenerated = await client.regenerateKey(STORE_PARAMS, { id: "439AD01B4BE67DB1" });
    expect(regenerated.name).toBe("Primary");
    const keyValue = await client.listKeyValue(STORE_PARAMS, { key: "MaxRequests", label: "dev" });
    expect(keyValue.value).toBe("100");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${STORE_PATH}/ListKeys`,
      `${STORE_PATH}/RegenerateKey`,
      `${STORE_PATH}/listKeyValue`,
    ]);
    expect(calls[0]?.url.searchParams.get("$skipToken")).toBe("token-a");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ id: "439AD01B4BE67DB1" });
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ key: "MaxRequests", label: "dev" });
  });

  test("checkNameAvailability posts to the subscription path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ nameAvailable: false, message: "already in use", reason: "AlreadyExists" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability({
      name: STORE_NAME,
      type: "Microsoft.AppConfiguration/configurationStores",
    });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.AppConfiguration/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: STORE_NAME,
      type: "Microsoft.AppConfiguration/configurationStores",
    });
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(STORE)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getStore(STORE_PARAMS)).resolves.toEqual(STORE);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getStore(STORE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(STORE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getStore(STORE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("configuration_stores_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(STORE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "configuration_stores_get");
    if (!tool) {
      throw new Error("configuration_stores_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: STORE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(STORE));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("configuration_stores_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("configuration_stores_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: STORE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(STORE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, configStoreName: STORE_NAME };
    const created = await server.callTool("configuration_stores_create", {
      ...base,
      store: { location: "westus", sku: { name: "Free" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(STORE_NAME);
    const updated = await server.callTool("configuration_stores_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("configuration_stores_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("key and listing tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/ListKeys")) return json(API_KEY_LIST);
      if (url.pathname.endsWith("/RegenerateKey")) return json(API_KEY);
      if (url.pathname.endsWith("/listKeyValue")) return json(KEY_VALUE);
      return json(STORE_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, configStoreName: STORE_NAME };
    await server.callTool("configuration_stores_list_keys", base);
    await server.callTool("configuration_stores_regenerate_key", {
      ...base,
      parameters: { id: "439AD01B4BE67DB1" },
    });
    await server.callTool("configuration_stores_list_key_value", { ...base, parameters: { key: "MaxRequests" } });
    await server.callTool("configuration_stores_list", { subscriptionId: SUB_ID });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${STORE_PATH}/ListKeys`,
      `${STORE_PATH}/RegenerateKey`,
      `${STORE_PATH}/listKeyValue`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.AppConfiguration/configurationStores`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
