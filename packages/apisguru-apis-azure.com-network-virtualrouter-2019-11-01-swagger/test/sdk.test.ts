import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type VirtualRouter,
  type VirtualRouterListResult,
  type VirtualRouterPeering,
  type VirtualRouterPeeringListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "subid";
const RESOURCE_GROUP = "rg1";
const ROUTER_NAME = "virtualRouter";
const PEERING_NAME = "peering1";

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualRouters";
const RESOURCE_GROUP_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualRouters`;
const ROUTER_TEMPLATE = `${RESOURCE_GROUP_PATH}/{virtualRouterName}`;
const PEERING_TEMPLATE = `${ROUTER_TEMPLATE}/peerings/{peeringName}`;

const ROUTER_URL_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualRouters/${ROUTER_NAME}`;
const PEERING_URL_PATH = `${ROUTER_URL_PATH}/peerings/${PEERING_NAME}`;

const ROUTER: VirtualRouter = {
  id: ROUTER_URL_PATH,
  name: ROUTER_NAME,
  type: "Microsoft.Network/virtualRouters",
  location: "West US",
  etag: "w/00000000-0000-0000-0000-000000000000",
  tags: { key1: "value1" },
  properties: {
    virtualRouterAsn: 10000,
    virtualRouterIps: ["192.168.1.1", "192.168.1.2"],
    provisioningState: "Succeeded",
    hostedGateway: { id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworkGateways/vnetGateway" },
    peerings: [{ id: `${ROUTER_URL_PATH}/peerings/peering1` }],
  },
};

const ROUTER_LIST: VirtualRouterListResult = { value: [ROUTER] };

const PEERING: VirtualRouterPeering = {
  id: PEERING_URL_PATH,
  name: PEERING_NAME,
  etag: 'W/"72090554-7e3b-43f2-80ad-99a9020dcb11"',
  properties: { peerAsn: 20000, peerIp: "192.168.1.5", provisioningState: "Succeeded" },
};

const PEERING_LIST: VirtualRouterPeeringListResult = { value: [PEERING] };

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

const ROUTER_PARAMS = { resourceGroupName: RESOURCE_GROUP, virtualRouterName: ROUTER_NAME } as const;
const PEERING_PARAMS = { ...ROUTER_PARAMS, peeringName: PEERING_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_PATH}`,
      `GET ${RESOURCE_GROUP_PATH}`,
      `DELETE ${ROUTER_TEMPLATE}`,
      `GET ${ROUTER_TEMPLATE}`,
      `PUT ${ROUTER_TEMPLATE}`,
      `GET ${ROUTER_TEMPLATE}/peerings`,
      `DELETE ${PEERING_TEMPLATE}`,
      `GET ${PEERING_TEMPLATE}`,
      `PUT ${PEERING_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(9);
  });
});

describe("OrchidClient", () => {
  test("listVirtualRouters hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listVirtualRouters();
    expect(result).toEqual(ROUTER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/virtualRouters`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listVirtualRoutersByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listVirtualRoutersByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualRouters`
    );
  });

  test("getVirtualRouter interpolates params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getVirtualRouter(ROUTER_PARAMS, { expand: "peerings" });
    expect(result.properties?.virtualRouterAsn).toBe(10000);
    expect(calls[0]?.url.pathname).toBe(ROUTER_URL_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("peerings");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateVirtualRouter sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateVirtualRouter(ROUTER_PARAMS, {
      location: "West US",
      properties: { virtualRouterAsn: 10000 },
    });
    expect(created.name).toBe(ROUTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      properties: { virtualRouterAsn: 10000 },
    });
  });

  test("deleteVirtualRouter tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteVirtualRouter(ROUTER_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(ROUTER_URL_PATH);
  });

  test("listPeerings reads the peerings collection of one router", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING_LIST));
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listPeerings(ROUTER_PARAMS);
    expect(result.value?.[0]?.name).toBe(PEERING_NAME);
    expect(calls[0]?.url.pathname).toBe(`${ROUTER_URL_PATH}/peerings`);
  });

  test("getPeering and deletePeering target one peering", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PEERING)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const peering = await client.getPeering(PEERING_PARAMS);
    expect(peering.properties?.peerAsn).toBe(20000);
    await client.deletePeering(PEERING_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PEERING_URL_PATH}`,
      `DELETE ${PEERING_URL_PATH}`,
    ]);
  });

  test("createOrUpdatePeering sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdatePeering(PEERING_PARAMS, {
      properties: { peerAsn: 20000, peerIp: "192.168.1.5" },
    });
    expect(created.properties?.peerIp).toBe("192.168.1.5");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { peerAsn: 20000, peerIp: "192.168.1.5" } });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ROUTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVirtualRouter(ROUTER_PARAMS)).resolves.toEqual(ROUTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVirtualRouters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getVirtualRouter(ROUTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listVirtualRouters()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/virtualRouters")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(ROUTER_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "x-trace": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listVirtualRouters()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listVirtualRouters({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getVirtualRouter(ROUTER_PARAMS);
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

  test("virtual_routers_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ROUTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "virtual_routers_list");
    if (!tool) {
      throw new Error("virtual_routers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ROUTER_LIST));
  });

  test("virtual_routers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("virtual_routers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualRouterName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_routers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualRouterName: ROUTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, delete and peering tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return json(url.pathname.endsWith("/peerings") || url.pathname.includes("/peerings/") ? PEERING : ROUTER);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, virtualRouterName: ROUTER_NAME };
    const created = await server.callTool("virtual_routers_create_or_update", {
      ...base,
      virtualRouter: { location: "West US", properties: { virtualRouterAsn: 10000 } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ROUTER_NAME);
    const peering = await server.callTool("virtual_router_peerings_create_or_update", {
      ...base,
      peeringName: PEERING_NAME,
      peering: { properties: { peerAsn: 20000 } },
    });
    expect(peering.isError).toBeUndefined();
    const deleted = await server.callTool("virtual_routers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT", "DELETE"]);
  });

  test("collection and peering tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => json(url.pathname.endsWith("/peerings") ? PEERING_LIST : PEERING));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, virtualRouterName: ROUTER_NAME };
    const peerings = await server.callTool("virtual_router_peerings_list", base);
    expect(peerings.isError).toBeUndefined();
    const single = await server.callTool("virtual_router_peerings_get", { ...base, peeringName: PEERING_NAME });
    expect(single.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ROUTER_URL_PATH}/peerings`,
      PEERING_URL_PATH,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
