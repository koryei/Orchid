import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationGateway,
  type ApplicationGatewayBackendHealth,
  type ApplicationGatewayListResult,
  type FetchLike,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const GATEWAY: ApplicationGateway = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/AppGw",
  location: "westus",
  name: "AppGw",
  tags: { tag1: "value1" },
  type: "Microsoft.Network/applicationGateways",
  etag: "W/\"etag\"",
  properties: {
    operationalState: "Running",
    provisioningState: "Succeeded",
    sku: { capacity: 2, name: "Standard_Small", tier: "Standard" },
  },
};

const GATEWAY_LIST: ApplicationGatewayListResult = {
  nextLink: "https://management.azure.com/next",
  value: [GATEWAY],
};

const BACKEND_HEALTH: ApplicationGatewayBackendHealth = {
  backendAddressPools: [
    {
      backendAddressPool: { id: "pool-1", name: "Pool01" },
      backendHttpSettingsCollection: [
        {
          backendHttpSettings: { id: "settings-1", name: "PoolSetting01" },
          servers: [{ address: "10.0.0.1", health: "Up" }],
        },
      ],
    },
  ],
};

const GATEWAY_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg1",
  applicationGatewayName: "AppGw",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop",
    ]);
    expect(new Set(keys).size).toBe(13);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applicationGatewaysListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysListAll({ subscriptionId: "sub" });
    expect(result).toEqual(GATEWAY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/applicationGateways");
    expect(url.searchParams.get("api-version")).toBe("2017-09-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationGatewaysList encodes the resource group name", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = createClient({ fetch });
    await client.applicationGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/applicationGateways"
    );
  });

  test("applicationGatewaysGet uses GET on the gateway path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.applicationGatewaysGet(GATEWAY_PARAMS);
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/AppGw"
    );
  });

  test("applicationGatewaysCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.applicationGatewaysCreateOrUpdate(GATEWAY_PARAMS, GATEWAY);
    expect(created.name).toBe("AppGw");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(GATEWAY);
  });

  test("applicationGatewaysUpdateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...GATEWAY, tags: { tag2: "value2" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.applicationGatewaysUpdateTags(GATEWAY_PARAMS, { tags: { tag2: "value2" } });
    expect(updated.tags).toEqual({ tag2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ tags: { tag2: "value2" } });
  });

  test("applicationGatewaysDelete tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.applicationGatewaysDelete(GATEWAY_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("applicationGatewaysBackendHealth posts with $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_HEALTH));
    const client = new OrchidClient({ fetch });
    const health = await client.applicationGatewaysBackendHealth({
      ...GATEWAY_PARAMS,
      expand: "BackendAddressPool,BackendHttpSettings",
    });
    expect(health).toEqual(BACKEND_HEALTH);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/AppGw/backendhealth"
    );
    expect(url.searchParams.get("$expand")).toBe("BackendAddressPool,BackendHttpSettings");
  });

  test("applicationGatewaysStart and Stop post to their action paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      new Response(null, { status: call === 1 ? 200 : 202 })
    );
    const client = new OrchidClient({ fetch });
    await client.applicationGatewaysStart(GATEWAY_PARAMS);
    await client.applicationGatewaysStop(GATEWAY_PARAMS);
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/start")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/stop")).toBe(true);
  });

  test("available Ssl options, predefined policies and WAF rule sets use the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.applicationGatewaysListAvailableSslOptions({ subscriptionId: "sub" });
    await client.applicationGatewaysListAvailableSslPredefinedPolicies({ subscriptionId: "sub" });
    await client.applicationGatewaysGetSslPredefinedPolicy({
      subscriptionId: "sub",
      predefinedPolicyName: "AppGwSslPolicy20150501",
    });
    await client.applicationGatewaysListAvailableWafRuleSets({ subscriptionId: "sub" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default",
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGwSslPolicy20150501",
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.applicationGatewaysGet(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.applicationGatewaysListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.applicationGatewaysListAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.applicationGatewaysListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/applicationGateways")).toThrow(
      "Unsupported protocol"
    );
    await expect(client.applicationGatewaysListAll({ subscriptionId: "" })).rejects.toThrow(
      "Missing required path parameter"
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
    await expect(
      client.applicationGatewaysListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("application_gateways_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list_all");
    if (!tool) {
      throw new Error("application_gateways_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
    expect(calls).toHaveLength(1);
  });

  test("application_gateways_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("application_gateways_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("application_gateways_get", GATEWAY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("application_gateways_update_tags returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(GATEWAY)).fetch }));
    const ok = await server.callTool("application_gateways_update_tags", {
      ...GATEWAY_PARAMS,
      tags: { tag1: "value1" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GATEWAY));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("application_gateways_create_or_update rejects a malformed gateway payload", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_create_or_update");
    if (!tool) {
      throw new Error("application_gateways_create_or_update tool missing");
    }
    const invalid = await tool.handler({
      ...GATEWAY_PARAMS,
      applicationGateway: { sku: { capacity: "two" } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await tool.handler({ ...GATEWAY_PARAMS, applicationGateway: GATEWAY });
    expect(valid.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("application_gateways_start handler posts and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "application_gateways_start");
    if (!tool) {
      throw new Error("application_gateways_start tool missing");
    }
    const result = await tool.handler(GATEWAY_PARAMS);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
  });
});
