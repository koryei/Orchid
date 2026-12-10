import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { ApiManagementClient, ApiManagementError, API_VERSION, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const SUBSCRIPTION = "00000000-0000-4000-8000-000000000001";
const RESOURCE_GROUP = "rg-orchid";
const SERVICE_NAME = "orchid-apim";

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

const SERVICE_URL = `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

const minimalService = {
  location: "westus",
  sku: { name: "Developer" as const, capacity: 1 },
  properties: { publisherEmail: "ops@example.com", publisherName: "Orchid" },
};

describe("ApiManagementClient", () => {
  test("listOperations issues an authenticated GET with the pinned api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "Microsoft.ApiManagement/service/read" }] }));
    const client = makeClient(fetch);
    const result = await client.listOperations();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/providers/Microsoft.ApiManagement/operations?api-version=${API_VERSION}`
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("get interpolates every path parameter of the service resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "svc-1", ...minimalService }));
    const client = makeClient(fetch);
    const service = await client.get(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME);
    expect(service.id).toBe("svc-1");
    expect(calls[0]?.url).toBe(`${SERVICE_URL}?api-version=${API_VERSION}`);
  });

  test("createOrUpdate sends a JSON PUT body and returns the created service", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "svc-2", ...minimalService }));
    const client = makeClient(fetch);
    const created = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, minimalService);
    expect(created.id).toBe("svc-2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(minimalService);
  });

  test("update uses PATCH and only the supplied fields", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "svc-1", ...minimalService }));
    const client = makeClient(fetch);
    await client.update(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, { properties: { publisherName: "Renamed" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { publisherName: "Renamed" } });
  });

  test("delete accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.delete(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`${SERVICE_URL}?api-version=${API_VERSION}`);
  });

  test("listByResourceGroup targets the service collection without a service name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    const result = await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(result.value).toEqual([]);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service?api-version=${API_VERSION}`
    );
  });

  test("listAvailableServiceSkus reaches the skus sub-resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ sku: { name: "Developer" } }] }));
    const client = makeClient(fetch);
    const result = await client.listAvailableServiceSkus(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url).toBe(`${SERVICE_URL}/skus?api-version=${API_VERSION}`);
  });

  test("getSsoToken posts to the getssotoken action", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { redirectUri: "https://portal.example.com" }));
    const client = makeClient(fetch);
    const result = await client.getSsoToken(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME);
    expect(result.redirectUri).toBe("https://portal.example.com");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${SERVICE_URL}/getssotoken?api-version=${API_VERSION}`);
  });

  test("retries a 503 with Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(503, { error: { message: "unavailable" } }, { "Retry-After": "0" })
        : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.list(SUBSCRIPTION);
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApiManagementError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Service not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.get(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME).catch((e: unknown) => e);
    expect(err instanceof ApiManagementError).toBe(true);
    const apiError = err as ApiManagementError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Service not found");
  });

  test("does not retry non-retryable failures", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(400, { error: { message: "bad request" } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.list(SUBSCRIPTION)).rejects.toBeInstanceOf(ApiManagementError);
    expect(calls).toHaveLength(1);
  });

  test("refreshes the bearer token through getToken for every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    let counter = 0;
    const client = new ApiManagementClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.list(SUBSCRIPTION);
    await client.list(SUBSCRIPTION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("checkNameAvailability posts the name payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { nameAvailable: true, reason: "Valid" }));
    const client = makeClient(fetch);
    const result = await client.checkNameAvailability(SUBSCRIPTION, { name: "orchid-apim" });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/checkNameAvailability?api-version=${API_VERSION}`
    );
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "orchid-apim" });
  });

  test("backup and restore both post the storage credentials payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "svc-1" }));
    const client = makeClient(fetch);
    const payload = { storageAccount: "acct", accessKey: "key", containerName: "backups", backupName: "b1" };
    await client.backup(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, payload);
    await client.restore(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME, payload);
    expect(calls[0]?.url).toBe(`${SERVICE_URL}/backup?api-version=${API_VERSION}`);
    expect(calls[1]?.url).toBe(`${SERVICE_URL}/restore?api-version=${API_VERSION}`);
  });

  test("applyNetworkConfigurationUpdates works without a body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "svc-1" }));
    const client = makeClient(fetch);
    await client.applyNetworkConfigurationUpdates(SUBSCRIPTION, RESOURCE_GROUP, SERVICE_NAME);
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.url).toBe(`${SERVICE_URL}/applynetworkconfigurationupdates?api-version=${API_VERSION}`);
  });

  test("getDomainOwnershipIdentifier posts to the provider action", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { domainOwnershipIdentifier: "orchid" }));
    const client = makeClient(fetch);
    const result = await client.getDomainOwnershipIdentifier(SUBSCRIPTION);
    expect(result.domainOwnershipIdentifier).toBe("orchid");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/getDomainOwnershipIdentifier?api-version=${API_VERSION}`
    );
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/service", { subscriptionId: "sub 1" }, {
      "api-version": API_VERSION,
      skip: undefined,
    });
    expect(url).toBe(`https://management.azure.com/subscriptions/sub%201/service?api-version=${API_VERSION}`);
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/operations")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", {})).toThrow();
  });

  test("never emits CR or LF from query values", () => {
    const url = buildUrl("https://management.azure.com", "/operations", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes exactly one tool per SDK endpoint with schema, handler and description", () => {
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

  test("get_service handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: "svc-1", ...minimalService }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_service",
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME },
      client
    );
    expect((result as { id: string }).id).toBe("svc-1");
    expect(calls[0]?.url).toBe(`${SERVICE_URL}?api-version=${API_VERSION}`);
  });

  test("create_or_update_service validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { id: "svc-2", ...minimalService }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_or_update_service",
      { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME, body: minimalService },
      client
    );
    expect((result as { id: string }).id).toBe("svc-2");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(minimalService);
  });

  test("check_name_availability handler posts the validated name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { nameAvailable: false, reason: "AlreadyExists" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("check_name_availability", { subscriptionId: SUBSCRIPTION, body: { name: "taken" } }, client);
    expect((result as { reason: string }).reason).toBe("AlreadyExists");
    expect(calls[0]?.url).toBe(
      `https://management.azure.com/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ApiManagement/checkNameAvailability?api-version=${API_VERSION}`
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_service");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME, extra: true })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME }).success
    ).toBe(true);
  });

  test("rejects a traversal payload smuggled through a path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(
      callMcpTool("get_service", { subscriptionId: SUBSCRIPTION, resourceGroupName: RESOURCE_GROUP, serviceName: "../admin" }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("list_operations handler is parameterless and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_operations", {}, client);
    expect(result).toEqual({ value: [] });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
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

  test("package resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(
      here.endsWith(
        path.join("packages", "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-01-33", "test")
      )
    ).toBe(true);
  });
});
