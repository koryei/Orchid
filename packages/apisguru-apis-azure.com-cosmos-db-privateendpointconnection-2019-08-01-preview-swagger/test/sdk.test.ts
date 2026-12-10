import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CosmosPrivateEndpointConnectionClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PrivateEndpointConnectionsCreateOrUpdateInput,
  PrivateEndpointConnectionsGetInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CONNECTION = {
  id: "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/rg1/providers/Microsoft.DocumentDb/databaseAccounts/ddb1/privateEndpointConnections/privateEndpointConnectionName",
  name: "privateEndpointConnectionName",
  type: "Microsoft.DocumentDb/databaseAccounts/privateEndpointConnections",
  properties: {
    privateEndpoint: {
      id: "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/rg1Network/providers/Microsoft.Network/privateEndpoints/privateEndpointName",
    },
    privateLinkServiceConnectionState: {
      actionsRequired: "None",
      description: "Auto-approved",
      status: "Approved",
    },
  },
};

const SCOPE = {
  subscriptionId: "00000000-1111-2222-3333-444444444444",
  resourceGroupName: "rg1",
  accountName: "ddb1",
  privateEndpointConnectionName: "privateEndpointConnectionName",
};

const CONNECTIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DocumentDB/databaseAccounts/{accountName}/privateEndpointConnections";

const CONNECTIONS_PATH =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1/privateEndpointConnections";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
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
  test("SDK_ENDPOINTS covers all 4 privateEndpointConnections operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has(`GET ${CONNECTIONS_TEMPLATE}`)).toBe(true);
    expect(keys.has(`DELETE ${CONNECTIONS_TEMPLATE}/{privateEndpointConnectionName}`)).toBe(true);
    expect(keys.has(`GET ${CONNECTIONS_TEMPLATE}/{privateEndpointConnectionName}`)).toBe(true);
    expect(keys.has(`PUT ${CONNECTIONS_TEMPLATE}/{privateEndpointConnectionName}`)).toBe(true);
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
    expect(findTool("cosmos_private_endpoint_connections_get")?.operationId).toBe(
      "PrivateEndpointConnections_Get"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
    })).toBe("/subscriptions/sub-1/resourceGroups/rg1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("rg1/ddb1")).toBe("rg1/ddb1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("CosmosPrivateEndpointConnectionClient", () => {
  test("listByDatabaseAccount calls the collection endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONNECTION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByDatabaseAccount({
      subscriptionId: SCOPE.subscriptionId,
      resourceGroupName: SCOPE.resourceGroupName,
      accountName: SCOPE.accountName,
    });

    expect(result?.value?.[0]?.name).toBe("privateEndpointConnectionName");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(CONNECTIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01-preview");
  });

  test("get returns a single private endpoint connection", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get(SCOPE);

    expect(result?.properties?.privateLinkServiceConnectionState?.status).toBe("Approved");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CONNECTIONS_PATH}/privateEndpointConnectionName`);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      properties: {
        privateLinkServiceConnectionState: { description: "Approved by owner", status: "Approved" },
      },
    };
    const result = await client.createOrUpdate({ ...SCOPE, body });

    expect(result?.name).toBe("privateEndpointConnectionName");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("delete accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete(SCOPE);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${CONNECTIONS_PATH}/privateEndpointConnectionName`
    );
  });

  test("delete accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = new CosmosPrivateEndpointConnectionClient({ fetch: mock.fetch });
    await client.delete(SCOPE);

    expect(mock.calls.length).toBe(1);
  });

  test("honours a custom baseUrl", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.listByDatabaseAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      accountName: "ddb1",
    });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [CONNECTION] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listByDatabaseAccount({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      accountName: "ddb1",
    });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 until exhausted and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.get(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ code: "NotFound" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(SCOPE)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.get(SCOPE)).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty account name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.get({ ...SCOPE, accountName: "" })).rejects.toThrow("accountName is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.get(SCOPE)).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.get(SCOPE)).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("cosmos_private_endpoint_connections_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [CONNECTION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cosmos_private_endpoint_connections_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      accountName: "ddb1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.DocumentDB/databaseAccounts/ddb1/privateEndpointConnections"
    );
  });

  test("cosmos_private_endpoint_connections_get handler returns the connection", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cosmos_private_endpoint_connections_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(SCOPE);
    expect(result).toEqual(CONNECTION);
  });

  test("cosmos_private_endpoint_connections_create_or_update handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(CONNECTION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cosmos_private_endpoint_connections_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...SCOPE,
      body: { properties: { privateLinkServiceConnectionState: { status: "Approved" } } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Approved");
  });

  test("cosmos_private_endpoint_connections_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "cosmos_private_endpoint_connections_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(SCOPE);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });
});

describe("Zod schemas", () => {
  test("PrivateEndpointConnectionsGetInput rejects unknown properties", () => {
    expect(PrivateEndpointConnectionsGetInput.safeParse({ ...SCOPE, unexpected: true }).success).toBe(false);
  });

  test("PrivateEndpointConnectionsGetInput enforces account name bounds", () => {
    expect(PrivateEndpointConnectionsGetInput.safeParse({ ...SCOPE, accountName: "ab" }).success).toBe(false);
    expect(PrivateEndpointConnectionsGetInput.safeParse({ ...SCOPE, accountName: "" }).success).toBe(false);
  });

  test("PrivateEndpointConnectionsCreateOrUpdateInput requires the body", () => {
    expect(PrivateEndpointConnectionsCreateOrUpdateInput.safeParse(SCOPE).success).toBe(false);
    expect(
      PrivateEndpointConnectionsCreateOrUpdateInput.safeParse({ ...SCOPE, body: { properties: {} } }).success
    ).toBe(true);
  });
});
