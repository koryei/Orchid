import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationGatewayClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  BackendHealthOnDemandInput,
  CreateOrUpdateInput,
  ListAllInput,
  MCP_TOOLS,
  UpdateTagsInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const APPLICATION_GATEWAY = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw",
  location: "southcentralus",
  name: "appgw",
  properties: {
    operationalState: "Running",
    provisioningState: "Succeeded",
    sku: { capacity: 3, name: "Standard_Medium", tier: "Standard" },
  },
  type: "Microsoft.Network/applicationGateways",
};

const BACKEND_HEALTH = {
  backendAddressPools: [
    {
      backendAddressPool: {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw/backendaddressPools/MFPool",
      },
      backendHttpSettingsCollection: [
        {
          backendHttpSettings: {
            id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw/backendHttpSettingsCollection/MFPoolSettings",
          },
          servers: [{ address: "10.220.1.4", health: "Up" }],
        },
      ],
    },
  ],
};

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
  test("SDK_ENDPOINTS covers all 17 Application Gateway operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(17);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}"
      )
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/getBackendHealthOnDemand"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop"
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
    expect(findTool("application_gateways_list_all")?.path).toBe(
      "/subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ApplicationGatewayClient", () => {
  test("listAll calls the subscription-wide endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [APPLICATION_GATEWAY], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAll({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("appgw");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Network/applicationGateways");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("list scopes the request to a resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch });
    await client.list({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways"
    );
  });

  test("get returns the application gateway resource", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION_GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.get({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });

    expect(result?.properties?.operationalState).toBe("Running");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw"
    );
  });

  test("createOrUpdate PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION_GATEWAY, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { location: "southcentralus", properties: { sku: { name: "Standard_Medium" } } };
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      body,
    });

    expect(result?.name).toBe("appgw");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("updateTags issues a PATCH with the tags body", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION_GATEWAY)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateTags({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "AppGw",
      body: { tags: { tag1: "value1" } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
  });

  test("delete accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", applicationGatewayName: "appgw" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("backendHealth forwards $expand and posts", async () => {
    const mock = makeFetch([jsonResponse(BACKEND_HEALTH)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.backendHealth({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      expand: "BackendAddressPool,BackendHttpSettings",
    });

    expect(result?.backendAddressPools?.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw/backendhealth"
    );
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool,BackendHttpSettings");
  });

  test("backendHealthOnDemand posts the probe body", async () => {
    const mock = makeFetch([jsonResponse({ backendHealthHttpSettings: { servers: [] } })]);
    const client = createClient({ fetch: mock.fetch });
    const body = { protocol: "Http" as const, path: "/", timeout: 30 };
    await client.backendHealthOnDemand({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      body,
    });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("start and stop post to their action paths", async () => {
    const mock = makeFetch([emptyResponse(200), emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg1", applicationGatewayName: "appgw" };
    await client.start(scope);
    await client.stop(scope);

    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/start")).toBe(true);
    expect(new URL(mock.calls[1]?.url ?? "").pathname.endsWith("/stop")).toBe(true);
  });

  test("getSslPredefinedPolicy resolves the policy name in the path", async () => {
    const mock = makeFetch([jsonResponse({ name: "AppGwSslPolicy20150501" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getSslPredefinedPolicy({
      subscriptionId: "sub-1",
      predefinedPolicyName: "AppGwSslPolicy20150501",
    });

    expect(result?.name).toBe("AppGwSslPolicy20150501");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGwSslPolicy20150501"
    );
  });

  test("listAvailableRequestHeaders returns the header array", async () => {
    const mock = makeFetch([jsonResponse(["Accept-Charset"])]);
    const client = new ApplicationGatewayClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listAvailableRequestHeaders({ subscriptionId: "sub-1" });

    expect(result).toEqual(["Accept-Charset"]);
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAll({ subscriptionId: "sub-1" });

    expect(result?.value).toEqual([]);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAll({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAll({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });

  test("rejects a path traversal attempt in a path parameter", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.get({ subscriptionId: "sub-1", resourceGroupName: "../..", applicationGatewayName: "appgw" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("application_gateways_list_all handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [APPLICATION_GATEWAY] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "application_gateways_list_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("application_gateways_create_or_update handler sends the gateway body", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION_GATEWAY, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "application_gateways_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      body: { location: "southcentralus" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("southcentralus");
  });

  test("application_gateways_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "application_gateways_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("application_gateways_get handler returns the gateway", async () => {
    const mock = makeFetch([jsonResponse(APPLICATION_GATEWAY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "application_gateways_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result).toEqual(APPLICATION_GATEWAY);
  });

  test("application_gateways_backend_health handler forwards $expand", async () => {
    const mock = makeFetch([jsonResponse(BACKEND_HEALTH)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "application_gateways_backend_health");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
      expand: "BackendAddressPool",
    });
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("application_gateways_start handler reports the start action", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "application_gateways_start");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result).toEqual({ started: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("application_gateways_stop handler reports the stop action", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "application_gateways_stop");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      applicationGatewayName: "appgw",
    });
    expect(result).toEqual({ stopped: true });
  });
});

describe("Zod schemas", () => {
  test("ListAllInput rejects unknown properties", () => {
    expect(ListAllInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("ListAllInput rejects an empty subscription id", () => {
    expect(ListAllInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("UpdateTagsInput requires the tags body", () => {
    expect(
      UpdateTagsInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", applicationGatewayName: "a" }).success
    ).toBe(false);
    expect(
      UpdateTagsInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        applicationGatewayName: "a",
        body: { tags: { tag1: "value1" } },
      }).success
    ).toBe(true);
  });

  test("CreateOrUpdateInput accepts a minimal gateway body", () => {
    expect(
      CreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        applicationGatewayName: "a",
        body: { location: "westus" },
      }).success
    ).toBe(true);
  });

  test("BackendHealthOnDemandInput requires the probe body", () => {
    expect(
      BackendHealthOnDemandInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", applicationGatewayName: "a" })
        .success
    ).toBe(false);
    expect(
      BackendHealthOnDemandInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        applicationGatewayName: "a",
        body: { protocol: "Https", path: "/" },
      }).success
    ).toBe(true);
  });
});
