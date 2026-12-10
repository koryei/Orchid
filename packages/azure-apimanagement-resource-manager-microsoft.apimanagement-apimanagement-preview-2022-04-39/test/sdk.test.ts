import { describe, expect, test } from "bun:test";
import { ApimApiError, ApimClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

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
  extra: { maxRetries?: number; baseDelayMs?: number; subscriptionId?: string } = {}
): ApimClient {
  return new ApimClient({
    baseUrl: "https://management.azure.com",
    token: "test-token",
    subscriptionId: extra.subscriptionId ?? "sub-1",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const SERVICE_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/svc-1";

describe("ApimClient", () => {
  test("listOperations issues a bearer-authenticated GET with the api-version query", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "op-1" }] }));
    const client = makeClient(fetch);
    const result = await client.listOperations();
    expect(result.value).toEqual([{ name: "op-1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/providers/Microsoft.ApiManagement/operations?api-version=2022-04-01-preview"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getService interpolates every path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "svc-1", location: "westus" }));
    const client = makeClient(fetch);
    const service = await client.getService("rg-1", "svc-1");
    expect(service.location).toBe("westus");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`https://management.azure.com${SERVICE_PATH}?api-version=2022-04-01-preview`);
  });

  test("createOrUpdateService sends a JSON body and returns the created resource", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(201, { name: "svc-1", location: "westus", sku: { name: "Developer", capacity: 1 } })
    );
    const client = makeClient(fetch);
    const body = {
      location: "westus",
      sku: { name: "Developer" as const, capacity: 1 },
      properties: { publisherEmail: "ops@example.com", publisherName: "Orchid" },
    };
    const created = await client.createOrUpdateService("rg-1", "svc-1", body);
    expect(created.name).toBe("svc-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateService issues a PATCH with the update parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "svc-1" }));
    const client = makeClient(fetch);
    await client.updateService("rg-1", "svc-1", { properties: { publisherEmail: "new@example.com" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ properties: { publisherEmail: "new@example.com" } });
  });

  test("deleteService accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteService("rg-1", "svc-1")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://management.azure.com${SERVICE_PATH}?api-version=2022-04-01-preview`);
  });

  test("backupService and restoreService post the storage parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "svc-1" }));
    const client = makeClient(fetch);
    const body = { storageAccount: "acct", containerName: "backups", backupName: "svc-1.bak" };
    await client.backupService("rg-1", "svc-1", body);
    await client.restoreService("rg-1", "svc-1", body);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_PATH}/backup?api-version=2022-04-01-preview`
    );
    expect(calls[1]?.url).toBe(
      `https://management.azure.com${SERVICE_PATH}/restore?api-version=2022-04-01-preview`
    );
    expect(JSON.parse(String(calls[1]?.body))).toEqual(body);
  });

  test("checkNameAvailability posts the candidate name and parses the result", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { nameAvailable: false, reason: "AlreadyExists", message: "taken" })
    );
    const client = makeClient(fetch);
    const result = await client.checkNameAvailability({ name: "svc-1" });
    expect(result.nameAvailable).toBe(false);
    expect(result.reason).toBe("AlreadyExists");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.ApiManagement/checkNameAvailability?api-version=2022-04-01-preview"
    );
  });

  test("applyNetworkConfigurationUpdates omits the body when no parameters are supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(202, {}));
    const client = makeClient(fetch);
    await client.applyNetworkConfigurationUpdates("rg-1", "svc-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SERVICE_PATH}/applynetworkconfigurationupdates?api-version=2022-04-01-preview`
    );
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, { value: [{ name: "op" }] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listOperations();
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { redirectUri: "https://portal" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const token = await client.getSsoToken("rg-1", "svc-1");
    expect(token.redirectUri).toBe("https://portal");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an ApimApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "Service not found" } })
    );
    const client = makeClient(fetch);
    const err = await client.getService("rg-1", "svc-1").catch((caught: unknown) => caught);
    expect(err instanceof ApimApiError).toBe(true);
    const apiError = err as ApimApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { code: string } }).error.code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new ApimClient({
      fetch,
      maxRetries: 0,
      subscriptionId: "sub-1",
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getDomainOwnershipIdentifier();
    await client.getDomainOwnershipIdentifier();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("requires a subscription id for subscription-scoped operations", () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = new ApimClient({ fetch, maxRetries: 0 });
    expect(() => client.listServices()).toThrow("Missing subscriptionId");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: "sub 1", resourceGroupName: "rg-1" },
      { "api-version": "2022-04-01-preview", filter: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/resourceGroups/rg-1?api-version=2022-04-01-preview"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "../admin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/me")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/service")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://management.azure.com", "/providers/Microsoft.ApiManagement/operations", undefined, {
      q: "a\r\nX-Injected: 1",
    });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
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

  test("api_management_service_get handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "svc-1" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "api_management_service_get",
      { resourceGroupName: "rg-1", serviceName: "svc-1" },
      client
    );
    expect(result).toEqual({ name: "svc-1" });
    expect(calls[0]?.url).toBe(`https://management.azure.com${SERVICE_PATH}?api-version=2022-04-01-preview`);
  });

  test("api_management_service_backup handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "svc-1" }));
    const client = makeClient(fetch);
    const body = { storageAccount: "acct", containerName: "backups", backupName: "svc-1.bak" };
    const result = await callMcpTool(
      "api_management_service_backup",
      { resourceGroupName: "rg-1", serviceName: "svc-1", body },
      client
    );
    expect(result).toEqual({ name: "svc-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("api_management_service_create_or_update handler forwards sku and properties", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "svc-2" }));
    const client = makeClient(fetch);
    const body = {
      location: "westus",
      sku: { name: "Developer", capacity: 1 },
      properties: { publisherEmail: "ops@example.com", publisherName: "Orchid" },
    };
    const result = await callMcpTool(
      "api_management_service_create_or_update",
      { resourceGroupName: "rg-1", serviceName: "svc-2", body },
      client
    );
    expect(result).toEqual({ name: "svc-2" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("api_management_service_check_name_availability rejects an invalid body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(
      callMcpTool("api_management_service_check_name_availability", { body: { name: "" } }, client)
    ).rejects.toThrow();
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("api_management_service_get");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1", extra: true }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceGroupName: "rg-1", serviceName: "svc-1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });

  test("api_management_operations_list handler is parameterless and authenticated", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("api_management_operations_list", {}, client);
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
});
