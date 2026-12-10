import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateEndpointConnection,
  type PrivateLinkService,
  type PrivateLinkServiceListResult,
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

const SERVICE: PrivateLinkService = {
  id: "/subscriptions/subId/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices/testPls",
  location: "eastus",
  name: "testPls",
  properties: {
    alias: "ContosoService.{guid}.azure.privatelinkservice",
    fqdns: ["fqdn1", "fqdn2"],
    visibility: { subscriptions: ["subscription1"] },
    autoApproval: { subscriptions: ["subscription2"] },
    provisioningState: "Succeeded",
  },
  type: "Microsoft.Network/privateLinkServices",
};

const SERVICE_LIST: PrivateLinkServiceListResult = { value: [SERVICE] };

const CONNECTION: PrivateEndpointConnection = {
  name: "testPlePeConnection",
  properties: {
    privateLinkServiceConnectionState: { status: "Approved", description: "approved it" },
    provisioningState: "Succeeded",
  },
};

const BASE = "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices";

const LIST_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/privateLinkServices";

const CONNECTION_TEMPLATE = `${LIST_TEMPLATE}/{serviceName}/privateEndpointConnections/{peConnectionName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/privateLinkServices",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/locations/{location}/checkPrivateLinkServiceVisibility",
      `GET ${LIST_TEMPLATE}`,
      `DELETE ${LIST_TEMPLATE}/{serviceName}`,
      `GET ${LIST_TEMPLATE}/{serviceName}`,
      `PUT ${LIST_TEMPLATE}/{serviceName}`,
      `DELETE ${CONNECTION_TEMPLATE}`,
      `PUT ${CONNECTION_TEMPLATE}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("list hits the resource group collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.list({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result).toEqual(SERVICE_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(BASE);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get interpolates and encodes path params plus $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.get({
      subscriptionId: "sub id",
      resourceGroupName: "rg1",
      serviceName: "testPls",
      $expand: "privateEndpointConnections",
    });
    expect(result).toEqual(SERVICE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg1/providers/Microsoft.Network/privateLinkServices/testPls"
    );
    expect(url.searchParams.get("$expand")).toBe("privateEndpointConnections");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", serviceName: "testPls" },
      SERVICE
    );
    expect(result.name).toBe("testPls");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SERVICE);
  });

  test("delete tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceName: "testPls",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkPrivateLinkServiceVisibility posts the alias body", async () => {
    const { fetch, calls } = mockFetch(() => json({ visible: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkPrivateLinkServiceVisibility(
      { subscriptionId: "sub", location: "westus" },
      { privateLinkServiceAlias: "alias" }
    );
    expect(result.visible).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Network/locations/westus/checkPrivateLinkServiceVisibility"
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ privateLinkServiceAlias: "alias" });
  });

  test("listAutoApprovedPrivateLinkServicesByResourceGroup resolves the nested path", async () => {
    const payload = { value: [{ privateLinkService: "/subscriptions/sub/resourceGroups/rg1/pls1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAutoApprovedPrivateLinkServicesByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      location: "regionName",
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/locations/regionName/autoApprovedPrivateLinkServices"
    );
  });

  test("listBySubscription and deletePrivateEndpointConnection hit their own paths", async () => {
    const responses: Response[] = [json(SERVICE_LIST), new Response(null, { status: 204 })];
    const { fetch, calls } = mockFetch(() => responses.shift() ?? json({}));
    const client = new OrchidClient({ fetch });
    const list = await client.listBySubscription({ subscriptionId: "sub" });
    expect(list).toEqual(SERVICE_LIST);
    const removed = await client.deletePrivateEndpointConnection({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceName: "testPls",
      peConnectionName: "conn",
    });
    expect(removed).toBeUndefined();
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/testPls/privateEndpointConnections/conn`);
  });

  test("updatePrivateEndpointConnection issues PUT and returns the connection", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch });
    const result = await client.updatePrivateEndpointConnection(
      {
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        serviceName: "testPls",
        peConnectionName: "conn",
      },
      CONNECTION
    );
    expect(result).toEqual(CONNECTION);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVICE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list({ subscriptionId: "s", resourceGroupName: "rg1" })).resolves.toEqual(
      SERVICE_LIST
    );
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBySubscription({ subscriptionId: "s" }).catch((err: unknown) => err);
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
    await expect(client.listBySubscription({ subscriptionId: "s" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBySubscription({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.list({ subscriptionId: "", resourceGroupName: "rg1" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => safe.list({ subscriptionId: "sub", resourceGroupName: ".." })).toThrow(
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
    await expect(
      client.listBySubscription({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(keys).toContain(`GET ${LIST_TEMPLATE}`);
    expect(keys).toContain(`PUT ${CONNECTION_TEMPLATE}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_private_link_services handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SERVICE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_private_link_services");
    if (!tool) {
      throw new Error("list_private_link_services tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE_LIST));
  });

  test("get_private_link_service validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_private_link_service", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_private_link_service", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceName: "testPls",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("check_private_link_service_visibility returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ visible: true })).fetch })
    );
    const ok = await server.callTool("check_private_link_service_visibility", {
      subscriptionId: "sub",
      location: "westus",
      body: { privateLinkServiceAlias: "alias" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify({ visible: true }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });

  test("delete_private_endpoint_connection handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delete_private_endpoint_connection");
    if (!tool) {
      throw new Error("delete_private_endpoint_connection tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceName: "testPls",
      peConnectionName: "conn",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("update_private_endpoint_connection handler approves a connection", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "update_private_endpoint_connection");
    if (!tool) {
      throw new Error("update_private_endpoint_connection tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceName: "testPls",
      peConnectionName: "conn",
      body: CONNECTION,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CONNECTION));
    expect(calls[0]?.method).toBe("PUT");
  });
});
