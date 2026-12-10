import { describe, expect, test } from "bun:test";
import {
  AppConfigurationClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
  type ConfigurationStore,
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "myResourceGroup";
const STORE = "contoso";
const CONNECTION = "myConnection";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.AppConfiguration/operations",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.AppConfiguration/configurationStores",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/ListKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/RegenerateKey",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/listKeyValue",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateEndpointConnections/{privateEndpointConnectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateLinkResources",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.AppConfiguration/configurationStores/{configStoreName}/privateLinkResources/{groupName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AppConfigurationClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.AppConfiguration/configurationStores/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AppConfigurationClient({ fetch, token: "secret-token" });
    const result = await client.listOperations({ skipToken: "tok" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.AppConfiguration/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01-preview");
    expect(url.searchParams.get("$skipToken")).toBe("tok");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("checkNameAvailability posts the body to the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, message: "ok" }));
    const client = createClient({ fetch });
    const result = await client.checkNameAvailability(SUBSCRIPTION, {
      name: STORE,
      type: "Microsoft.AppConfiguration/configurationStores",
    });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.AppConfiguration/checkNameAvailability`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: STORE,
      type: "Microsoft.AppConfiguration/configurationStores",
    });
  });

  test("configuration store CRUD uses the right verbs and paths", async () => {
    const store: ConfigurationStore = { location: "westus", sku: { name: "Free" }, name: STORE };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? new Response(null, { status: 204 }) : json(store)
    );
    const client = new AppConfigurationClient({ fetch });

    await client.getConfigurationStore(SUBSCRIPTION, RESOURCE_GROUP, STORE);
    await client.createConfigurationStore(SUBSCRIPTION, RESOURCE_GROUP, STORE, store);
    await client.updateConfigurationStore(SUBSCRIPTION, RESOURCE_GROUP, STORE, { tags: { env: "dev" } });
    await expect(
      client.deleteConfigurationStore(SUBSCRIPTION, RESOURCE_GROUP, STORE)
    ).resolves.toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(
        `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AppConfiguration/configurationStores/${STORE}`
      );
      expect(new URL(call.url).searchParams.get("api-version")).toBe("2019-11-01-preview");
    }
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(store);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { env: "dev" } });
  });

  test("listKeys and listKeyValue hit their dedicated operation paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [{ name: "Primary" }] }) : json({ key: "MaxRequests", value: "100" })
    );
    const client = new AppConfigurationClient({ fetch });
    const keys = await client.listKeys(SUBSCRIPTION, RESOURCE_GROUP, STORE, { skipToken: "page2" });
    expect(keys.value?.[0]?.name).toBe("Primary");
    const keyValue = await client.listKeyValue(SUBSCRIPTION, RESOURCE_GROUP, STORE, { key: "MaxRequests", label: "dev" });
    expect(keyValue.value).toBe("100");

    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/ListKeys")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skipToken")).toBe("page2");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/listKeyValue")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ key: "MaxRequests", label: "dev" });
  });

  test("private endpoint connections and link resources resolve their paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [] }) : call === 2 ? json({ name: CONNECTION }) : json({ name: "configurationStores" })
    );
    const client = new AppConfigurationClient({ fetch });
    await client.listPrivateEndpointConnections(SUBSCRIPTION, RESOURCE_GROUP, STORE);
    await client.getPrivateEndpointConnection(SUBSCRIPTION, RESOURCE_GROUP, STORE, CONNECTION);
    await client.getPrivateLinkResource(SUBSCRIPTION, RESOURCE_GROUP, STORE, "configurationStores");

    const base = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.AppConfiguration/configurationStores/${STORE}`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/privateEndpointConnections`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${base}/privateEndpointConnections/${CONNECTION}`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${base}/privateLinkResources/configurationStores`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const stores = { value: [{ name: STORE, location: "westus", sku: { name: "Free" } }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(stores)
    );
    const client = new AppConfigurationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listConfigurationStores(SUBSCRIPTION)).resolves.toEqual(stores);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const failing = new AppConfigurationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listConfigurationStores(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, missing params and cross-origin base URLs", async () => {
    const traversal = new AppConfigurationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getConfigurationStore(SUBSCRIPTION, "..", STORE)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const missing = new AppConfigurationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.getConfigurationStore(SUBSCRIPTION, "", STORE)).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );

    const malformed = new AppConfigurationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new AppConfigurationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new AppConfigurationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("configuration_stores_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new AppConfigurationClient({ fetch }));
    const invalid = await server.callTool("configuration_stores_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("configuration_stores_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: STORE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("configuration_stores_create forwards the parsed body and unknown tools fail", async () => {
    const store: ConfigurationStore = { location: "westus", sku: { name: "Free" } };
    const { fetch, calls } = mockFetch(() => json(store));
    const server = createMcpServer(new AppConfigurationClient({ fetch }));
    const result = await server.callTool("configuration_stores_create", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      configStoreName: STORE,
      body: store,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(store);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(17);
  });
});
