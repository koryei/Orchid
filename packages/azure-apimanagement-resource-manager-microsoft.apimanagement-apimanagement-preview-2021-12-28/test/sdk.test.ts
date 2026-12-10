import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateEndpointConnection,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const SUB = "subid";
const RG = "rg1";
const SERVICE = "apimService1";
const CONNECTION_NAME = "connection1";
const LINK_NAME = "apim";
const SERVICE_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ApiManagement/service/${SERVICE}`;
const CONNECTIONS_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateEndpointConnections";
const CONNECTION_PATH = `${CONNECTIONS_PATH}/{privateEndpointConnectionName}`;
const LINK_RESOURCES_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/privateLinkResources";
const LINK_RESOURCE_PATH = `${LINK_RESOURCES_PATH}/{privateLinkSubResourceName}`;
const PARAMS = { subscriptionId: SUB, resourceGroupName: RG, serviceName: SERVICE };

const CONNECTION: PrivateEndpointConnection = {
  id: `${SERVICE_PATH}/privateEndpointConnections/${CONNECTION_NAME}`,
  name: CONNECTION_NAME,
  type: "Microsoft.ApiManagement/service/privateEndpointConnections",
  properties: {
    privateEndpoint: { id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/privateEndpoints/pe1" },
    privateLinkServiceConnectionState: {
      status: "Approved",
      description: "Approved by admin",
      actionsRequired: "None",
    },
    provisioningState: "Succeeded",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${CONNECTIONS_PATH}`,
      `GET ${CONNECTION_PATH}`,
      `PUT ${CONNECTION_PATH}`,
      `DELETE ${CONNECTION_PATH}`,
      `GET ${LINK_RESOURCES_PATH}`,
      `GET ${LINK_RESOURCE_PATH}`,
    ]);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "PrivateEndpointConnection_ListByService",
      "PrivateEndpointConnection_GetByName",
      "PrivateEndpointConnection_CreateOrUpdate",
      "PrivateEndpointConnection_Delete",
      "PrivateEndpointConnection_ListPrivateLinkResources",
      "PrivateEndpointConnection_GetPrivateLinkResource",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listPrivateEndpointConnections hits the collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CONNECTION], nextLink: "https://next" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.listPrivateEndpointConnections(PARAMS);
    expect(result.value?.[0]?.name).toBe(CONNECTION_NAME);
    expect(result.nextLink).toBe("https://next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVICE_PATH}/privateEndpointConnections`);
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getPrivateEndpointConnection returns the entity and honours an api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 200, { ETag: "AAAA" }));
    const client = createClient({ fetch });
    const result = await client.getPrivateEndpointConnection(
      { ...PARAMS, privateEndpointConnectionName: CONNECTION_NAME },
      { apiVersion: "2022-08-01" }
    );
    expect(result.properties?.privateLinkServiceConnectionState?.status).toBe("Approved");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/privateEndpointConnections/${CONNECTION_NAME}`);
    expect(url.searchParams.get("api-version")).toBe("2022-08-01");
  });

  test("createOrUpdatePrivateEndpointConnection PUTs the approval body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION, 200));
    const client = new OrchidClient({ fetch });
    const body = {
      properties: {
        privateLinkServiceConnectionState: { status: "Approved", description: "ok" },
      },
    };
    const result = await client.createOrUpdatePrivateEndpointConnection({
      ...PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
      body,
    });
    expect(result.status).toBe(200);
    expect(result.value?.name).toBe(CONNECTION_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdatePrivateEndpointConnection surfaces an accepted long-running response", async () => {
    const { fetch } = mockFetch(() => empty(202, { Location: "https://management.azure.com/operations/1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePrivateEndpointConnection({
      ...PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
      body: { properties: {} },
    });
    expect(result.status).toBe(202);
    expect(result.value).toBeUndefined();
  });

  test("deletePrivateEndpointConnection returns the status of the removal", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const client = new OrchidClient({ fetch });
    const result = await client.deletePrivateEndpointConnection({
      ...PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
    });
    expect(result.status).toBe(202);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("private link resource calls hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/privateLinkResources") ? json({ value: [] }) : json({ name: LINK_NAME })
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listPrivateLinkResources(PARAMS);
    expect(list.value).toEqual([]);
    const single = await client.getPrivateLinkResource({
      ...PARAMS,
      privateLinkSubResourceName: LINK_NAME,
    });
    expect(single.name).toBe(LINK_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/privateLinkResources`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/privateLinkResources/${LINK_NAME}`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listPrivateEndpointConnections(PARAMS);
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPrivateEndpointConnections(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listPrivateEndpointConnections(PARAMS)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listPrivateEndpointConnections(PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and invalid identifiers", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getPrivateEndpointConnection({
        ...PARAMS,
        resourceGroupName: "../other",
        privateEndpointConnectionName: CONNECTION_NAME,
      })
    ).rejects.toThrow("Invalid resourceGroupName");
    await expect(
      client.getPrivateEndpointConnection({ ...PARAMS, privateEndpointConnectionName: "bad/name" })
    ).rejects.toThrow("Invalid privateEndpointConnectionName");
    await expect(
      client.listPrivateLinkResources({ ...PARAMS, serviceName: "-bad-" })
    ).rejects.toThrow("Invalid serviceName");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listPrivateEndpointConnections(PARAMS)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listPrivateEndpointConnections(PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS).toHaveLength(6);
  });

  test("every tool handler executes its SDK call", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/privateEndpointConnections") || url.pathname.endsWith("/privateLinkResources")
        ? json({ value: [] })
        : json(CONNECTION)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const base = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceName: SERVICE,
      privateEndpointConnectionName: CONNECTION_NAME,
    };
    const inputs: Record<string, unknown> = {
      api_management_list_private_endpoint_connections: PARAMS,
      api_management_get_private_endpoint_connection: base,
      api_management_create_or_update_private_endpoint_connection: {
        ...base,
        body: { properties: { privateLinkServiceConnectionState: { status: "Approved" } } },
      },
      api_management_delete_private_endpoint_connection: base,
      api_management_list_private_link_resources: PARAMS,
      api_management_get_private_link_resource: { ...PARAMS, privateLinkSubResourceName: LINK_NAME },
    };
    for (const tool of tools) {
      const result = await tool.handler(inputs[tool.name]);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls.map((call) => call.method).sort()).toEqual(["DELETE", "GET", "GET", "GET", "GET", "PUT"]);
  });

  test("handler validates input against the strict schema", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CONNECTION)).fetch }));
    const invalid = await server.callTool("api_management_get_private_endpoint_connection", {
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(invalid.isError).toBe(true);
  });

  test("handler reports HTTP failures with the status prefix", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("api_management_get_private_endpoint_connection", {
      ...PARAMS,
      privateEndpointConnectionName: CONNECTION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-28"
    );
  });
});
