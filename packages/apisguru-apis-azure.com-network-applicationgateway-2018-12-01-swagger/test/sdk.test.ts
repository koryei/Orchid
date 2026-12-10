import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApplicationGatewayClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  BACKEND_HEALTH,
  GATEWAY,
  GATEWAY_LIST,
  GATEWAY_NAME,
  GATEWAY_PATH,
  PREDEFINED_POLICIES,
  PREDEFINED_POLICY,
  REQUEST_HEADERS,
  RESOURCE_GROUP,
  RESOURCE_GROUP_PATH,
  RESPONSE_HEADERS,
  SERVER_VARIABLES,
  SSL_OPTIONS,
  SUB_ID,
  SUBSCRIPTION_PATH,
  WAF_RULE_SETS,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const GATEWAY_PARAMS = { resourceGroupName: RESOURCE_GROUP, applicationGatewayName: GATEWAY_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/{predefinedPolicyName}`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/applicationGateways`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/backendhealth`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/start`,
      `POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/applicationGateways/{applicationGatewayName}/stop`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(16);
  });
});

describe("ApplicationGatewayClient", () => {
  test("listAllApplicationGateways hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new ApplicationGatewayClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllApplicationGateways();
    expect(result.value?.[0]?.name).toBe(GATEWAY_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listApplicationGateways scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listApplicationGateways(RESOURCE_GROUP);
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(calls[0]?.url.pathname).toBe(RESOURCE_GROUP_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getApplicationGateway interpolates resource group and gateway name", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getApplicationGateway(GATEWAY_PARAMS);
    expect(result.properties?.operationalState).toBe("Running");
    expect(calls[0]?.url.pathname).toBe(GATEWAY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateApplicationGateway sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateApplicationGateway(GATEWAY_PARAMS, {
      location: "southcentralus",
      properties: { sku: { name: "Standard_Small" } },
    });
    expect(created.name).toBe(GATEWAY_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "southcentralus",
      properties: { sku: { name: "Standard_Small" } },
    });
  });

  test("updateApplicationGatewayTags uses PATCH and delete tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateApplicationGatewayTags(GATEWAY_PARAMS, { tags: { tag1: "value1" } });
    expect(updated.location).toBe("southcentralus");
    const deleted = await client.deleteApplicationGateway(GATEWAY_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("start and stop post to the lifecycle sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID });
    await client.startApplicationGateway(GATEWAY_PARAMS);
    await client.stopApplicationGateway(GATEWAY_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([`${GATEWAY_PATH}/start`, `${GATEWAY_PATH}/stop`]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("backendHealth posts to backendhealth and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(BACKEND_HEALTH));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID });
    const health = await client.backendHealth(GATEWAY_PARAMS, { expand: "BackendAddressPool" });
    expect(health.backendAddressPools?.[0]?.backendHttpSettingsCollection?.[0]?.servers?.[0]?.health).toBe("Up");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe(`${GATEWAY_PATH}/backendhealth`);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("BackendAddressPool");
  });

  test("available metadata helpers read their provider paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("RequestHeaders")) return json(REQUEST_HEADERS);
      if (url.pathname.endsWith("ResponseHeaders")) return json(RESPONSE_HEADERS);
      if (url.pathname.endsWith("ServerVariables")) return json(SERVER_VARIABLES);
      if (url.pathname.endsWith("WafRuleSets")) return json(WAF_RULE_SETS);
      if (url.pathname.endsWith("predefinedPolicies")) return json(PREDEFINED_POLICIES);
      if (url.pathname.includes("predefinedPolicies/")) return json(PREDEFINED_POLICY);
      return json(SSL_OPTIONS);
    });
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID });
    expect(await client.listAvailableRequestHeaders()).toEqual(REQUEST_HEADERS);
    expect(await client.listAvailableResponseHeaders()).toEqual(RESPONSE_HEADERS);
    expect(await client.listAvailableServerVariables()).toEqual(SERVER_VARIABLES);
    expect((await client.listAvailableSslOptions()).name).toBe("default");
    expect((await client.listAvailableSslPredefinedPolicies()).value?.[0]?.name).toBe("AppGwSslPolicy20150501");
    expect((await client.getSslPredefinedPolicy("AppGwSslPolicy20150501")).properties?.minProtocolVersion).toBe(
      "TLSv1_0"
    );
    expect((await client.listAvailableWafRuleSets()).value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableResponseHeaders`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableServerVariables`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableSslOptions/default/predefinedPolicies/AppGwSslPolicy20150501`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableWafRuleSets`,
    ]);
    expect(calls.every((call) => call.method === "GET")).toBe(true);
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getApplicationGateway(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllApplicationGateways().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getApplicationGateway(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllApplicationGateways()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters, CRLF headers and non-http base URLs", () => {
    const client = new ApplicationGatewayClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new ApplicationGatewayClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/applicationGateways")).toThrow("Unsupported protocol");
    const headerClient = new ApplicationGatewayClient({
      subscriptionId: SUB_ID,
      headers: { "X-Test": "evil\r\nInjected: 1" },
      fetch: mockFetch(() => json({})).fetch,
    });
    return expect(headerClient.listAllApplicationGateways()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ApplicationGatewayClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllApplicationGateways({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getApplicationGateway(GATEWAY_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("application_gateways_list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "application_gateways_list_all");
    if (!tool) {
      throw new Error("application_gateways_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
  });

  test("application_gateways_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("application_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("application_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      applicationGatewayName: GATEWAY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update-tags and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const server = createMcpServer(new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, applicationGatewayName: GATEWAY_NAME };
    const created = await server.callTool("application_gateways_create_or_update", {
      ...base,
      applicationGateway: { location: "southcentralus" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(GATEWAY_NAME);
    const updated = await server.callTool("application_gateways_update_tags", { ...base, tags: { a: "b" } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("application_gateways_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("lifecycle, backend health and metadata tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/backendhealth")) return json(BACKEND_HEALTH);
      if (url.pathname.endsWith("RequestHeaders")) return json(REQUEST_HEADERS);
      return new Response(null, { status: 200 });
    });
    const server = createMcpServer(new ApplicationGatewayClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, applicationGatewayName: GATEWAY_NAME };
    const started = await server.callTool("application_gateways_start", base);
    expect(started.content[0]?.text).toBe("null");
    await server.callTool("application_gateways_stop", base);
    const health = await server.callTool("application_gateways_backend_health", { ...base, expand: "x" });
    expect(health.isError).toBeUndefined();
    const headers = await server.callTool("application_gateways_list_available_request_headers", {
      subscriptionId: SUB_ID,
    });
    expect(JSON.parse(headers.content[0]?.text ?? "[]")).toEqual(REQUEST_HEADERS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/start`,
      `${GATEWAY_PATH}/stop`,
      `${GATEWAY_PATH}/backendhealth`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/applicationGatewayAvailableRequestHeaders`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new ApplicationGatewayClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-network-applicationgateway-2018-12-01-swagger");
  });
});
