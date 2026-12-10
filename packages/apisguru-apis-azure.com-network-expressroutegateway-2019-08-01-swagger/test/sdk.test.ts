import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteGatewayClient,
  SDK_ENDPOINTS,
  createClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SUB = "subid";
const RG = "resourceGroupName";
const GW = "gateway-2";
const CONN = "connectionName";
const GW_COLLECTION = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteGateways`;
const GW_PATH = `${GW_COLLECTION}/${GW}`;
const CONN_COLLECTION = `${GW_PATH}/expressRouteConnections`;
const CONN_PATH = `${CONN_COLLECTION}/${CONN}`;

const sampleGateway = {
  etag: "w/\"00000000-0000-0000-0000-000000000000\"",
  id: GW_PATH,
  location: "westus",
  name: GW,
  type: "Microsoft.Network/expressRouteGateways",
  properties: {
    autoScaleConfiguration: { bounds: { min: 3 } },
    provisioningState: "Succeeded",
    virtualHub: {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/virtualHubs/virtualHubName`,
    },
  },
};

const sampleConnection = {
  id: CONN_PATH,
  name: CONN,
  properties: {
    authorizationKey: "authorizationKey",
    expressRouteCircuitPeering: { id: "peering-id" },
    provisioningState: "Provisioned",
    routingWeight: 1,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}/expressRouteConnections/{connectionName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ExpressRouteGatewayClient", () => {
  test("listBySubscription sends api-version and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleGateway] }));
    const client = new ExpressRouteGatewayClient({ fetch, accessToken: "token-1" });
    const result = await client.expressRouteGatewaysListBySubscription(SUB);
    expect(result.value?.[0]?.name).toBe(GW);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteGateways`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listByResourceGroup supports an async token provider", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, getAccessToken: async () => "async-token" });
    await client.expressRouteGatewaysListByResourceGroup(SUB, RG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(GW_COLLECTION);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");
  });

  test("get and createOrUpdate address the gateway path with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGateway));
    const client = new ExpressRouteGatewayClient({ fetch });
    const fetched = await client.expressRouteGatewaysGet(SUB, RG, GW);
    expect(fetched.properties?.provisioningState).toBe("Succeeded");
    const putBody = {
      location: "westus",
      properties: { virtualHub: { id: "hub-id" }, autoScaleConfiguration: { bounds: { min: 2 } } },
    };
    const created = await client.expressRouteGatewaysCreateOrUpdate(SUB, RG, GW, putBody);
    expect(created.name).toBe(GW);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${GW_PATH}`,
      `PUT ${GW_PATH}`,
    ]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(putBody);
  });

  test("createOrUpdate rejects a gateway without a virtual hub", async () => {
    const client = new ExpressRouteGatewayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.expressRouteGatewaysCreateOrUpdate(SUB, RG, GW, {})).rejects.toThrow(
      "properties.virtualHub"
    );
  });

  test("delete operations resolve without a payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new ExpressRouteGatewayClient({ fetch });
    await expect(client.expressRouteGatewaysDelete(SUB, RG, GW)).resolves.toBeUndefined();
    await expect(client.expressRouteConnectionsDelete(SUB, RG, GW, CONN)).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `DELETE ${GW_PATH}`,
      `DELETE ${CONN_PATH}`,
    ]);
  });

  test("connection list, get and createOrUpdate round-trip", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === CONN_COLLECTION ? json({ value: [sampleConnection] }) : json(sampleConnection)
    );
    const client = new ExpressRouteGatewayClient({ fetch });
    const list = await client.expressRouteConnectionsList(SUB, RG, GW);
    expect(list.value?.[0]?.name).toBe(CONN);
    const one = await client.expressRouteConnectionsGet(SUB, RG, GW, CONN);
    expect(one.properties?.routingWeight).toBe(1);
    const put = await client.expressRouteConnectionsCreateOrUpdate(SUB, RG, GW, CONN, {
      name: CONN,
      properties: { expressRouteCircuitPeering: { id: "peering-id" }, routingWeight: 2 },
    });
    expect(put.name).toBe(CONN);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${CONN_COLLECTION}`,
      `GET ${CONN_PATH}`,
      `PUT ${CONN_PATH}`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({
      name: CONN,
      properties: { expressRouteCircuitPeering: { id: "peering-id" }, routingWeight: 2 },
    });
  });

  test("createOrUpdate rejects a connection without peering or name", async () => {
    const client = new ExpressRouteGatewayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.expressRouteConnectionsCreateOrUpdate(SUB, RG, GW, CONN, { name: "" })
    ).rejects.toThrow("requires a name");
    await expect(
      client.expressRouteConnectionsCreateOrUpdate(SUB, RG, GW, CONN, { name: CONN })
    ).rejects.toThrow("expressRouteCircuitPeering");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new ExpressRouteGatewayClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.expressRouteGatewaysGet(SUB, "../rg", GW)).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.expressRouteGatewaysGet("", RG, GW)).rejects.toThrow("Empty path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(
      () => new ExpressRouteGatewayClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
    const client = new ExpressRouteGatewayClient({ baseUrl: "https://example.test/arm/" });
    expect(client.buildUrl("/x").toString()).toBe(
      "https://example.test/arm/x?api-version=2019-08-01"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ExpressRouteGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.expressRouteGatewaysListBySubscription(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ExpressRouteGatewayClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.expressRouteGatewaysGet(SUB, RG, GW).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new ExpressRouteGatewayClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteGatewaysGet(SUB, RG, GW)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ExpressRouteGatewayClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteGatewaysListBySubscription(SUB)).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ExpressRouteGatewayClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.expressRouteGatewaysListBySubscription(SUB, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ExpressRouteGatewayClient({
      fetch: mockFetch(() => json({ value: [] })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.expressRouteGatewaysListBySubscription(SUB)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_gateways_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGateway));
    const tools = createMcpTools(new ExpressRouteGatewayClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_gateways_get");
    if (!tool) {
      throw new Error("express_route_gateways_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(GW);
    expect(calls).toHaveLength(1);
  });

  test("validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new ExpressRouteGatewayClient({ fetch }));
    const invalid = await server.callTool("express_route_gateways_get", {
      subscriptionId: "",
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new ExpressRouteGatewayClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("express_route_connections_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create and delete handlers run end to end", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGateway));
    const server = createMcpServer(new ExpressRouteGatewayClient({ fetch }));
    const created = await server.callTool("express_route_gateways_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
      body: sampleGateway,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(GW);
    const deleted = await server.callTool("express_route_gateways_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRouteGatewayName: GW,
    });
    expect(deleted.content[0]?.text).toBe(`{"deleted":"${GW}"}`);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new ExpressRouteGatewayClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-network-expressroutegateway-2019-08-01-swagger"
    );
    expect(server.version).toBe("2019-08-01");
  });
});
