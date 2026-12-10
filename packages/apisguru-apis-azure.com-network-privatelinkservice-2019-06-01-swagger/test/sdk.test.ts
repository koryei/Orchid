import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PrivateLinkService,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "a1b2c3d4-0000-1111-2222-333344445555";
const RESOURCE_GROUP = "rg1";
const SERVICE_NAME = "testPls";
const CONNECTION_NAME = "testPlePeConnection";
const LOCATION = "westus";
const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/privateLinkServices/${SERVICE_NAME}`;
const CONNECTION_PATH = `${SERVICE_PATH}/privateEndpointConnections/${CONNECTION_NAME}`;
const SERVICE: PrivateLinkService = {
  etag: "etag-1",
  id: SERVICE_PATH,
  location: "eastus",
  name: SERVICE_NAME,
  properties: {
    alias: "ContosoService.{guid}.azure.privatelinkservice",
    fqdns: ["fqdn1"],
    provisioningState: "Succeeded",
    visibility: { subscriptions: ["subscription1"] },
  },
  type: "Microsoft.Network/privateLinkServices",
};
const SERVICE_LIST = { value: [SERVICE] };
const AUTO_APPROVED = { value: [{ privateLinkService: SERVICE_PATH }] };
const VISIBILITY = { visible: true };
const CONNECTION = {
  name: CONNECTION_NAME,
  properties: {
    privateLinkServiceConnectionState: { description: "approved", status: "Approved" },
  },
};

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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SERVICE_PARAMS = { resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(11);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(11);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain(
      "PrivateLinkServices_UpdatePrivateEndpointConnection"
    );
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/autoApprovedPrivateLinkServices`
    );
  });
});

describe("OrchidClient", () => {
  test("listBySubscription and list hit their paths with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "token-123" });
    await client.listBySubscription();
    await client.list(RESOURCE_GROUP);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/privateLinkServices`);
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/privateLinkServices`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("get interpolates path params, forwards $expand and createOrUpdate sends the PUT body", async () => {
    const { fetch, calls } = mockFetch((_url, init) => json(SERVICE, init?.method === "PUT" ? 201 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.get(SERVICE_PARAMS, "privateEndpointConnections");
    expect(fetched.name).toBe(SERVICE_NAME);
    const created = await client.createOrUpdate(SERVICE_PARAMS, {
      location: "eastus",
      properties: { fqdns: ["fqdn1"] },
    });
    expect(created.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("privateEndpointConnections");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { fqdns: ["fqdn1"] },
    });
  });

  test("remove tolerates 204 No Content and deletePrivateEndpointConnection uses the connection path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.remove(SERVICE_PARAMS)).resolves.toBeUndefined();
    await expect(
      client.deletePrivateEndpointConnection({ ...SERVICE_PARAMS, peConnectionName: CONNECTION_NAME })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(SERVICE_PATH);
    expect(calls[1]?.url.pathname).toBe(CONNECTION_PATH);
  });

  test("visibility checks post their bodies to the location endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(VISIBILITY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = { privateLinkServiceAlias: "ContosoService.{guid}.azure.privatelinkservice" };
    const subscriptionCheck = await client.checkPrivateLinkServiceVisibility(LOCATION, body);
    const groupCheck = await client.checkPrivateLinkServiceVisibilityByResourceGroup(
      RESOURCE_GROUP,
      LOCATION,
      body
    );
    expect(subscriptionCheck.visible).toBe(true);
    expect(groupCheck.visible).toBe(true);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/checkPrivateLinkServiceVisibility`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/locations/${LOCATION}/checkPrivateLinkServiceVisibility`
    );
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("auto-approved listings resolve for subscription and resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(AUTO_APPROVED));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const bySubscription = await client.listAutoApprovedPrivateLinkServices(LOCATION);
    const byGroup = await client.listAutoApprovedPrivateLinkServicesByResourceGroup(RESOURCE_GROUP, LOCATION);
    expect(bySubscription.value?.[0]?.privateLinkService).toBe(SERVICE_PATH);
    expect(byGroup.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/autoApprovedPrivateLinkServices`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/locations/${LOCATION}/autoApprovedPrivateLinkServices`
    );
  });

  test("updatePrivateEndpointConnection puts the connection body", async () => {
    const { fetch, calls } = mockFetch(() => json(CONNECTION));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.updatePrivateEndpointConnection(
      { ...SERVICE_PARAMS, peConnectionName: CONNECTION_NAME },
      CONNECTION
    );
    expect(result.properties?.privateLinkServiceConnectionState?.status).toBe("Approved");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(CONNECTION_PATH);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CONNECTION);
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(SERVICE)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.get(SERVICE_PARAMS)).resolves.toEqual(SERVICE);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(SERVICE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listBySubscription()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/privateLinkServices")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE_LIST));
    const crlfClient = new OrchidClient({
      subscriptionId: SUB_ID,
      headers: { "X-Test": "value\r\nInjected: 1" },
      fetch,
    });
    await expect(crlfClient.listBySubscription()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVICE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(SERVICE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("private_link_services_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(SERVICE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "private_link_services_get");
    if (!tool) {
      throw new Error("private_link_services_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE_NAME,
      expand: "privateEndpointConnections",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVICE));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("private_link_services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("private_link_services_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceName: SERVICE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, connection update and deletes round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVICE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serviceName: SERVICE_NAME };
    const created = await server.callTool("private_link_services_create_or_update", {
      ...base,
      parameters: { location: "eastus", properties: { fqdns: ["fqdn1"] } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(SERVICE_NAME);
    const updated = await server.callTool("private_link_services_update_private_endpoint_connection", {
      ...base,
      peConnectionName: CONNECTION_NAME,
      parameters: CONNECTION,
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("private_link_services_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    const deletedConnection = await server.callTool("private_link_services_delete_private_endpoint_connection", {
      ...base,
      peConnectionName: CONNECTION_NAME,
    });
    expect(deletedConnection.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT", "DELETE", "DELETE"]);
    expect(calls[3]?.url.pathname).toBe(CONNECTION_PATH);
  });

  test("listing and visibility tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("checkPrivateLinkServiceVisibility")) return json(VISIBILITY);
      if (url.pathname.endsWith("autoApprovedPrivateLinkServices")) return json(AUTO_APPROVED);
      return json(SERVICE_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("private_link_services_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    await server.callTool("private_link_services_list_by_subscription", { subscriptionId: SUB_ID });
    await server.callTool("private_link_services_check_visibility", {
      subscriptionId: SUB_ID,
      location: LOCATION,
      parameters: { privateLinkServiceAlias: "alias" },
    });
    await server.callTool("private_link_services_list_auto_approved_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      location: LOCATION,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/privateLinkServices`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/privateLinkServices`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/checkPrivateLinkServiceVisibility`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/locations/${LOCATION}/autoApprovedPrivateLinkServices`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
