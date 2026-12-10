import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ApplicationGateway,
  type ApplicationGatewayListResult,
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

const GATEWAY: ApplicationGateway = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw",
  location: "southcentralus",
  name: "appgw",
  properties: { provisioningState: "Succeeded", operationalState: "Running" },
  type: "Microsoft.Network/applicationGateways",
};

const GATEWAY_LIST: ApplicationGatewayListResult = {
  value: [GATEWAY],
};

const GATEWAY_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg1",
  applicationGatewayName: "appgw",
};

const GATEWAY_PATH =
  "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways/appgw";

const GATEWAY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}";

const SUB_PREFIX = "/subscriptions/{subscriptionId}/providers/Microsoft.Network";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys.sort()).toEqual(
      [
        `GET ${SUB_PREFIX}/applicationGatewayAvailableSslOptions/default`,
        `GET ${SUB_PREFIX}/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
        `GET ${SUB_PREFIX}/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`,
        `GET ${SUB_PREFIX}/applicationGatewayAvailableWafRuleSets`,
        `GET ${SUB_PREFIX}/applicationGateways`,
        `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`,
        `DELETE ${GATEWAY_TEMPLATE}`,
        `GET ${GATEWAY_TEMPLATE}`,
        `PATCH ${GATEWAY_TEMPLATE}`,
        `PUT ${GATEWAY_TEMPLATE}`,
        `POST ${GATEWAY_TEMPLATE}/backendhealth`,
        `POST ${GATEWAY_TEMPLATE}/start`,
        `POST ${GATEWAY_TEMPLATE}/stop`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("applicationGatewaysListAvailableSslOptions hits the SSL options path with api-version", async () => {
    const payload = { id: "ssl-options", name: "default" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysListAvailableSslOptions({ subscriptionId: "sub" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("applicationGatewaysGetSslPredefinedPolicy encodes the policy name segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "policy" }));
    const client = createClient({ fetch });
    await client.applicationGatewaysGetSslPredefinedPolicy({
      subscriptionId: "sub id",
      predefinedPolicyName: "AppGwSslPolicy20150501",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGwSslPolicy20150501"
    );
  });

  test("list operations target the subscription and resource group collections", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch });
    await client.applicationGatewaysListAvailableSslPredefinedPolicies({ subscriptionId: "sub" });
    await client.applicationGatewaysListAvailableWafRuleSets({ subscriptionId: "sub" });
    await client.applicationGatewaysListAll({ subscriptionId: "sub" });
    await client.applicationGatewaysList({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies",
      "/subscriptions/sub/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets",
      "/subscriptions/sub/providers/Microsoft.Network/applicationGateways",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/applicationGateways",
    ]);
  });

  test("applicationGatewaysGet sends GET on the gateway path with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.applicationGatewaysGet(GATEWAY_PARAMS);
    expect(result.name).toBe("appgw");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("applicationGatewaysCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysCreateOrUpdate(GATEWAY_PARAMS, {
      location: "southcentralus",
      properties: { sku: { name: "Standard_Medium" } },
    });
    expect(result).toEqual(GATEWAY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "southcentralus",
      properties: { sku: { name: "Standard_Medium" } },
    });
  });

  test("applicationGatewaysUpdateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...GATEWAY, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysUpdateTags(GATEWAY_PARAMS, {
      tags: { tag1: "value1" },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("applicationGatewaysDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysDelete(GATEWAY_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("applicationGatewaysBackendHealth posts with $expand and start/stop post", async () => {
    const health = { backendAddressPools: [{ backendAddressPool: { id: "pool" } }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(health) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.applicationGatewaysBackendHealth({
      ...GATEWAY_PARAMS,
      expand: "BackendAddressPool,BackendHttpSettings",
    });
    expect(result).toEqual(health);
    await client.applicationGatewaysStart(GATEWAY_PARAMS);
    await client.applicationGatewaysStop(GATEWAY_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${GATEWAY_PATH}/backendhealth`,
      `${GATEWAY_PATH}/start`,
      `${GATEWAY_PATH}/stop`,
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe(
      "BackendAddressPool,BackendHttpSettings"
    );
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
    const error = await client.applicationGatewaysListAll({ subscriptionId: "sub" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.applicationGatewaysListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.applicationGatewaysListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/applicationGateways")
    ).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    await expect(
      httpClient.applicationGatewaysGet({ ...GATEWAY_PARAMS, subscriptionId: "" })
    ).rejects.toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY));
    const crlfClient = new OrchidClient({ fetch, accessToken: "bad\r\nInjected: value" });
    await expect(crlfClient.applicationGatewaysGet(GATEWAY_PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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
      client.applicationGatewaysGet(GATEWAY_PARAMS, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(MCP_TOOLS).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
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
    expect(calls[0]?.method).toBe("GET");
  });

  test("gateway tools route PUT, PATCH, DELETE, POST and validate input", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", applicationGatewayName: "appgw" };

    const invalid = await server.callTool("application_gateways_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const created = await server.callTool("application_gateways_create_or_update", {
      ...base,
      body: { location: "southcentralus" },
    });
    expect(created.isError).toBeUndefined();

    const patched = await server.callTool("application_gateways_update_tags", {
      ...base,
      body: { tags: { env: "test" } },
    });
    expect(patched.isError).toBeUndefined();

    const removed = await server.callTool("application_gateways_delete", base);
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe("null");

    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("backend health tool forwards $expand and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ backendAddressPools: [] }) : json({ code: 401, message: "unauthorized" }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", applicationGatewayName: "appgw" };
    const ok = await server.callTool("application_gateways_backend_health", { ...base, expand: "x" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("x");
    const failure = await server.callTool("application_gateways_start", base);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("ssl tools serialized data, listTools count and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "default" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("application_gateways_list_available_ssl_options", {
      subscriptionId: "sub",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ name: "default" }));
    const policy = await server.callTool("application_gateways_get_ssl_predefined_policy", {
      subscriptionId: "sub",
      predefinedPolicyName: "AppGwSslPolicy20150501",
    });
    expect(policy.isError).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toContain("/predefinedPolicies/AppGwSslPolicy20150501");
    expect(server.listTools()).toHaveLength(13);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
