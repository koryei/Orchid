import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONNECTION,
  CONNECTION_LIST,
  CONNECTION_NAME,
  CONNECTION_PATH,
  GATEWAY,
  GATEWAY_LIST,
  GATEWAY_NAME,
  GATEWAY_PATH,
  RESOURCE_GROUP,
  SUB_ID,
  VIRTUAL_HUB_ID,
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

const GATEWAY_PARAMS = { resourceGroupName: RESOURCE_GROUP, expressRouteGatewayName: GATEWAY_NAME } as const;
const CONNECTION_PARAMS = { ...GATEWAY_PARAMS, connectionName: CONNECTION_NAME } as const;
const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways";
const GATEWAY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}";
const CONNECTION_TEMPLATE = `${GATEWAY_TEMPLATE}/expressRouteConnections/{connectionName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_PATH}`,
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways",
      `DELETE ${GATEWAY_TEMPLATE}`,
      `GET ${GATEWAY_TEMPLATE}`,
      `PUT ${GATEWAY_TEMPLATE}`,
      `GET ${GATEWAY_TEMPLATE}/expressRouteConnections`,
      `DELETE ${CONNECTION_TEMPLATE}`,
      `GET ${CONNECTION_TEMPLATE}`,
      `PUT ${CONNECTION_TEMPLATE}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(9);
  });
});

describe("OrchidClient", () => {
  test("listGatewaysBySubscription hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listGatewaysBySubscription();
    expect(result).toEqual(GATEWAY_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/expressRouteGateways`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listGatewaysByResourceGroup scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listGatewaysByResourceGroup(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteGateways`
    );
  });

  test("getGateway interpolates resource group and gateway name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getGateway(GATEWAY_PARAMS);
    expect(result.properties?.virtualHub.id).toBe(VIRTUAL_HUB_ID);
    expect(calls[0]?.url.pathname).toBe(GATEWAY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateGateway sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = { location: "westus", properties: { virtualHub: { id: VIRTUAL_HUB_ID } } };
    const created = await client.createOrUpdateGateway(GATEWAY_PARAMS, body);
    expect(created.name).toBe(GATEWAY_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("deleteGateway tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const deleted = await client.deleteGateway(GATEWAY_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listConnections and getConnection read the connection sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/expressRouteConnections") ? json(CONNECTION_LIST) : json(CONNECTION)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listConnections(GATEWAY_PARAMS);
    expect(list.value?.[0]?.name).toBe(CONNECTION_NAME);
    const one = await client.getConnection(CONNECTION_PARAMS);
    expect(one.properties?.routingWeight).toBe(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/expressRouteConnections`,
      CONNECTION_PATH,
    ]);
  });

  test("createOrUpdateConnection uses PUT and deleteConnection accepts 200", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json({}, 200) : json(CONNECTION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.createOrUpdateConnection(CONNECTION_PARAMS, CONNECTION);
    expect(updated.name).toBe(CONNECTION_NAME);
    await client.deleteConnection(CONNECTION_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    expect(calls[0]?.url.pathname).toBe(CONNECTION_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(GATEWAY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getGateway(GATEWAY_PARAMS)).resolves.toEqual(GATEWAY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGatewaysBySubscription().catch((err: unknown) => err);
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
    await expect(client.getGateway(GATEWAY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listGatewaysBySubscription()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/gateways")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listGatewaysBySubscription({ signal: controller.signal })).rejects.toThrow("aborted");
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
    await client.getGateway(GATEWAY_PARAMS);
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

  test("list_by_subscription handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "express_route_gateways_list_by_subscription");
    if (!tool) {
      throw new Error("express_route_gateways_list_by_subscription tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GATEWAY_LIST));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("express_route_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_gateways_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: GATEWAY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and delete gateway tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(GATEWAY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: GATEWAY_NAME,
    };
    const created = await server.callTool("express_route_gateways_create_or_update", {
      ...base,
      gateway: { location: "westus", properties: { virtualHub: { id: VIRTUAL_HUB_ID } } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(GATEWAY_NAME);
    const deleted = await server.callTool("express_route_gateways_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("connection tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/expressRouteConnections") ? json(CONNECTION_LIST) : json(CONNECTION)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: GATEWAY_NAME,
      connectionName: CONNECTION_NAME,
    };
    const list = await server.callTool("express_route_connections_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      expressRouteGatewayName: GATEWAY_NAME,
    });
    expect(list.isError).toBeUndefined();
    const got = await server.callTool("express_route_connections_get", base);
    expect(got.isError).toBeUndefined();
    const put = await server.callTool("express_route_connections_create_or_update", {
      ...base,
      connection: CONNECTION,
    });
    expect(put.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${GATEWAY_PATH}/expressRouteConnections`,
      CONNECTION_PATH,
      CONNECTION_PATH,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
