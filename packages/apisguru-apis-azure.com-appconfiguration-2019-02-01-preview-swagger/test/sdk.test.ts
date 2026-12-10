import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApiKeyListResult,
  type ConfigurationStore,
  type ConfigurationStoreListResult,
  type FetchLike,
  type KeyValue,
  type NameAvailabilityStatus,
  type OperationDefinitionListResult,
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

const SUB = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RG = "myResourceGroup";
const STORE = "fayeh";

const STORE_BODY: ConfigurationStore = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AppConfiguration/configurationStores/${STORE}`,
  location: "westus",
  name: STORE,
  properties: {
    creationDate: "2018-04-24T16:30:55+00:00",
    endpoint: "https://fayeh.azconfig.io",
    provisioningState: "Succeeded",
  },
  tags: {},
  type: "Microsoft.AppConfiguration/configurationStores",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
    ]);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version and skip token", async () => {
    const payload: OperationDefinitionListResult = {
      value: [
        { name: "Microsoft.AppConfiguration/operations/read", display: { provider: "Microsoft AppConfiguration" } },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList({ skipToken: "abc" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.AppConfiguration/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01-preview");
    expect(url.searchParams.get("$skipToken")).toBe("abc");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("operationsCheckNameAvailability POSTs the JSON body", async () => {
    const status: NameAvailabilityStatus = {
      message: "The specified name is available.",
      nameAvailable: true,
    };
    const { fetch, calls } = mockFetch(() => json(status));
    const client = createClient({ fetch });
    const result = await client.operationsCheckNameAvailability({
      subscriptionId: SUB,
      body: { name: "fayeh", type: "Microsoft.AppConfiguration/configurationStores" },
    });
    expect(result).toEqual(status);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "fayeh",
      type: "Microsoft.AppConfiguration/configurationStores",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.AppConfiguration/checkNameAvailability`
    );
  });

  test("configurationStoresList and listByResourceGroup build the right paths", async () => {
    const payload: ConfigurationStoreListResult = { value: [STORE_BODY] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await client.configurationStoresList({ subscriptionId: SUB });
    await client.configurationStoresListByResourceGroup({ subscriptionId: SUB, resourceGroupName: RG });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.AppConfiguration/configurationStores`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AppConfiguration/configurationStores`
    );
  });

  test("configurationStoresGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(STORE_BODY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.configurationStoresGet({
      subscriptionId: SUB,
      resourceGroupName: "my group",
      configStoreName: STORE,
    });
    expect(result).toEqual(STORE_BODY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20group/providers/Microsoft.AppConfiguration/configurationStores/${STORE}`
    );
  });

  test("configurationStoresCreate issues PUT and configurationStoresUpdate issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(STORE_BODY));
    const client = new OrchidClient({ fetch });
    await client.configurationStoresCreate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      configStoreName: STORE,
      body: { location: "westus", tags: { myTag: "myTagValue" } },
    });
    await client.configurationStoresUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      configStoreName: STORE,
      body: { tags: { Category: "Marketing" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { myTag: "myTagValue" } });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { Category: "Marketing" } });
  });

  test("configurationStoresDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.configurationStoresDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      configStoreName: STORE,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("ListKeys, RegenerateKey and listKeyValue hit their sub-paths", async () => {
    const keys: ApiKeyListResult = { value: [{ id: "439AD01B4BE67DB1", name: "Primary", readOnly: false }] };
    const kv: KeyValue = { key: "MaxRequests", label: "dev", value: "100" };
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/ListKeys")) return json(keys);
      if (url.pathname.endsWith("/RegenerateKey")) return json(keys.value?.[0] ?? {});
      return json(kv);
    });
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: SUB, resourceGroupName: RG, configStoreName: STORE };
    await client.configurationStoresListKeys(base);
    await client.configurationStoresRegenerateKey({ ...base, body: { id: "439AD01B4BE67DB1" } });
    await client.configurationStoresListKeyValue({ ...base, body: { key: "MaxRequests", label: "dev" } });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AppConfiguration/configurationStores/${STORE}/ListKeys`,
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AppConfiguration/configurationStores/${STORE}/RegenerateKey`,
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.AppConfiguration/configurationStores/${STORE}/listKeyValue`,
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(STORE_BODY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.configurationStoresGet({ subscriptionId: SUB, resourceGroupName: RG, configStoreName: STORE })
    ).resolves.toEqual(STORE_BODY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "bad" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsafe segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.AppConfiguration/operations")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() =>
      safe.configurationStoresGet({ subscriptionId: "", resourceGroupName: RG, configStoreName: STORE })
    ).toThrow("Missing required path parameter");
    expect(() =>
      safe.configurationStoresGet({ subscriptionId: SUB, resourceGroupName: "../etc", configStoreName: STORE })
    ).toThrow("Unsafe path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload: OperationDefinitionListResult = {
      value: [{ name: "Microsoft.AppConfiguration/register/action" }],
    };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("configuration_stores_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("configuration_stores_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("configuration_stores_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      configStoreName: STORE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("configuration_stores_create returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(STORE_BODY)).fetch }));
    const ok = await server.callTool("configuration_stores_create", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      configStoreName: STORE,
      body: { location: "westus", tags: { myTag: "myTagValue" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(STORE_BODY));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("configuration_stores_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "configuration_stores_delete");
    if (!tool) {
      throw new Error("configuration_stores_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      configStoreName: STORE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("operations_check_name_availability rejects an invalid resource type", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "operations_check_name_availability");
    if (!tool) {
      throw new Error("operations_check_name_availability tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      body: { name: "fayeh", type: "Microsoft.Something/else" },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
