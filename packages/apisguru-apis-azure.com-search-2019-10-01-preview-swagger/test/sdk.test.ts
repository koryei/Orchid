import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckNameAvailabilityOutput,
  type FetchLike,
  type PrivateEndpointConnection,
  type SearchService,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SERVICE: SearchService = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch",
  location: "westus",
  name: "mysearch",
  properties: {
    hostingMode: "default",
    networkRuleSet: { endpointAccess: "Public", ipRules: [] },
    partitionCount: 1,
    privateEndpointConnections: [],
    provisioningState: "succeeded",
    replicaCount: 3,
    status: "running",
    statusDetails: "",
  },
  sku: { name: "standard" },
  tags: { "app-name": "My e-commerce app" },
  type: "Microsoft.Search/searchServices",
};

const SERVICE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg1",
  searchServiceName: "mysearch",
};

const CONNECTION: PrivateEndpointConnection = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch/privateEndpointConnections/ep.1",
  name: "ep.1",
  properties: {
    privateEndpoint: {
      id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateEndpoints/ep",
    },
    privateLinkServiceConnectionState: { actionsRequired: "None", description: "", status: "Approved" },
  },
  type: "Microsoft.Search/searchServices/privateEndpointConnections",
};

const NAME_CHECK: CheckNameAvailabilityOutput = {
  message: "",
  nameAvailable: false,
  reason: "AlreadyExists",
};

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations with unique keys", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    expect(keys).toContain("GET /providers/Microsoft.Search/operations");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/providers/Microsoft.Search/checkNameAvailability");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Search/searchServices/{searchServiceName}/privateEndpointConnections/{privateEndpointConnectionName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Search/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Search/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("servicesCheckNameAvailability posts the body and the client request id", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_CHECK));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.servicesCheckNameAvailability({
      subscriptionId: "sub",
      clientRequestId: "11111111-2222-3333-4444-555555555555",
      body: { name: "mysearch", type: "searchServices" },
    });
    expect(result).toEqual(NAME_CHECK);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Search/checkNameAvailability"
    );
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("11111111-2222-3333-4444-555555555555");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "mysearch", type: "searchServices" });
  });

  test("servicesListBySubscription and servicesListByResourceGroup target their paths", async () => {
    const payload = { value: [SERVICE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await client.servicesListBySubscription({ subscriptionId: "sub" });
    await client.servicesListByResourceGroup(SERVICE_PARAMS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Search/searchServices"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices"
    );
  });

  test("service CRUD methods use GET, PUT, PATCH and DELETE on the service path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = new OrchidClient({ fetch });
    await client.servicesCreateOrUpdate({ ...SERVICE_PARAMS, body: SERVICE });
    await client.servicesUpdate({ ...SERVICE_PARAMS, body: SERVICE });
    await client.servicesGet(SERVICE_PARAMS);
    await client.servicesDelete(SERVICE_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "GET", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(
        "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch"
      );
    }
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVICE);
  });

  test("servicesDelete tolerates the empty 200 body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.servicesDelete(SERVICE_PARAMS)).resolves.toBeUndefined();
  });

  test("query key and admin key operations hit their action paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listAdminKeys") || url.pathname.includes("regenerateAdminKey")
        ? json({ primaryKey: "p", secondaryKey: "s" })
        : json({ key: "k", name: "n" })
    );
    const client = new OrchidClient({ fetch });
    await client.queryKeysCreate({ ...SERVICE_PARAMS, name: "browser key" });
    await client.queryKeysListBySearchService(SERVICE_PARAMS);
    await client.adminKeysGet(SERVICE_PARAMS);
    await client.adminKeysRegenerate({ ...SERVICE_PARAMS, keyKind: "secondary" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch/createQueryKey/browser%20key",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch/listQueryKeys",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch/listAdminKeys",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch/regenerateAdminKey/secondary",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("queryKeysDelete issues DELETE on the deleteQueryKey path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await client.queryKeysDelete({ ...SERVICE_PARAMS, key: "abc" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch/deleteQueryKey/abc"
    );
  });

  test("private endpoint connection operations use GET, PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch });
    const params = { ...SERVICE_PARAMS, privateEndpointConnectionName: "ep.1" };
    await client.privateEndpointConnectionsGet(params);
    await client.privateEndpointConnectionsUpdate({ ...params, body: CONNECTION });
    await client.privateEndpointConnectionsDelete(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Search/searchServices/mysearch/privateEndpointConnections/ep.1"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVICE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.servicesGet(SERVICE_PARAMS)).resolves.toEqual(SERVICE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.servicesGet(SERVICE_PARAMS)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsafe segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Search/operations")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.servicesGet({ ...SERVICE_PARAMS, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => safe.servicesGet({ ...SERVICE_PARAMS, searchServiceName: "../escape" })).toThrow(
      "Unsafe path parameter"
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
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(16);
    expect(new Set(keys).size).toBe(16);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Search/searchServices/read" }] };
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

  test("services_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("services_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("services_get", SERVICE_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("services_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const payload = { value: [SERVICE] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("services_list_by_resource_group", SERVICE_PARAMS);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(16);
  });

  test("services_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "services_delete");
    if (!tool) {
      throw new Error("services_delete tool missing");
    }
    const result = await tool.handler(SERVICE_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("private_endpoint_connections_update forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "private_endpoint_connections_update");
    if (!tool) {
      throw new Error("private_endpoint_connections_update tool missing");
    }
    const result = await tool.handler({
      ...SERVICE_PARAMS,
      privateEndpointConnectionName: "ep.1",
      body: CONNECTION,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION);
  });
});
