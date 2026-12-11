import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ApiManagementClient, ApiManagementError, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const SUBSCRIPTION = "00000000-0000-4000-8000-000000000000";
const RESOURCE_GROUP = "rg-apim";
const SERVICE = "apim-demo";
const SCOPE = { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE };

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
): ApiManagementClient {
  return new ApiManagementClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const CONNECTIONS_URL = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/privateEndpointConnections`;
const LINK_RESOURCES_URL = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE}/privateLinkResources`;

describe("ApiManagementClient", () => {
  test("listByService issues an authenticated GET with api-version", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ id: "pec-1", name: "pec-1" }] })
    );
    const client = makeClient(fetch);
    const result = await client.listByService(SCOPE);
    expect(result.value).toEqual([{ id: "pec-1", name: "pec-1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${CONNECTIONS_URL}?api-version=2023-03-01-preview`);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getByName interpolates the connection name into the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "pec-7", name: "pec-7" }));
    const client = makeClient(fetch);
    const connection = await client.getByName(SCOPE, "pec-7");
    expect(connection.name).toBe("pec-7");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${CONNECTIONS_URL}/pec-7?api-version=2023-03-01-preview`);
  });

  test("createOrUpdate sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "pec-9", name: "pec-9" }));
    const client = makeClient(fetch);
    const body = {
      properties: {
        privateLinkServiceConnectionState: { status: "Approved", description: "approved" },
        privateEndpoint: { id: "/subscriptions/x/privateEndpoints/pe-1" },
      },
    };
    const created = await client.createOrUpdate(SCOPE, "pec-9", body);
    expect(created.id).toBe("pec-9");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
    expect(calls[0]?.url).toBe(`${CONNECTIONS_URL}/pec-9?api-version=2023-03-01-preview`);
  });

  test("delete accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.delete(SCOPE, "pec-3")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${CONNECTIONS_URL}/pec-3?api-version=2023-03-01-preview`);
  });

  test("listPrivateLinkResources hits the privateLinkResources collection", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { value: [{ id: "plr-1", properties: { groupId: "Gateway" } }] })
    );
    const client = makeClient(fetch);
    const result = await client.listPrivateLinkResources(SCOPE);
    expect(result.value?.[0]?.properties?.groupId).toBe("Gateway");
    expect(calls[0]?.url).toBe(`${LINK_RESOURCES_URL}?api-version=2023-03-01-preview`);
  });

  test("getPrivateLinkResource interpolates the sub-resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "plr-2", name: "plr-2" }));
    const client = makeClient(fetch);
    const resource = await client.getPrivateLinkResource(SCOPE, "plr-2");
    expect(resource.name).toBe("plr-2");
    expect(calls[0]?.url).toBe(`${LINK_RESOURCES_URL}/plr-2?api-version=2023-03-01-preview`);
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listByService(SCOPE);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Service not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.listByService(SCOPE).catch((error: unknown) => error);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listByService(SCOPE);
    await client.listByService(SCOPE);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new ApiManagementClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      maxRetries: 0,
      timeoutMs: 5,
    });
    await expect(client.listByService(SCOPE)).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", {
      subscriptionId: SUBSCRIPTION,
    }, { "api-version": "2023-03-01-preview" });
    expect(url).toBe(`https://management.azure.com/subscriptions/${SUBSCRIPTION}?api-version=2023-03-01-preview`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{id}", { id: "../../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{id}")).toThrow();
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

  test("list_by_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ id: "pec-1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("private_endpoint_connection_list_by_service", SCOPE, client);
    expect(result).toEqual({ value: [{ id: "pec-1" }] });
    expect(calls[0]?.url).toBe(`${CONNECTIONS_URL}?api-version=2023-03-01-preview`);
  });

  test("create_or_update handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "pec-4" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "private_endpoint_connection_create_or_update",
      {
        ...SCOPE,
        privateEndpointConnectionName: "pec-4",
        body: { properties: { privateLinkServiceConnectionState: { status: "Approved" } } },
      },
      client
    );
    expect(result).toEqual({ id: "pec-4" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      properties: { privateLinkServiceConnectionState: { status: "Approved" } },
    });
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("private_endpoint_connection_get_by_name");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ ...SCOPE }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ ...SCOPE, privateEndpointConnectionName: "pec-1", extra: true }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ ...SCOPE, privateEndpointConnectionName: "pec-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("delete handler resolves for a 200 response with empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(
      callMcpTool("private_endpoint_connection_delete", { ...SCOPE, privateEndpointConnectionName: "pec-5" }, client)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join(
          "packages",
          "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2023-03-32",
          "test"
        )
      )
    ).toBe(true);
  });
});
