import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteConnection,
  type ExpressRouteGateway,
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

const GATEWAY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteGateways/{expressRouteGatewayName}";

const GATEWAY_PATH =
  "/subscriptions/subid/resourceGroups/resourceGroupName/providers/Microsoft.Network/expressRouteGateways/expressRouteGatewayName";

const sampleGateway: ExpressRouteGateway = {
  id: GATEWAY_PATH,
  location: "westus",
  name: "expressRouteGatewayName",
  type: "Microsoft.Network/expressRouteGateways",
  properties: {
    autoScaleConfiguration: { bounds: { min: 2 } },
    provisioningState: "Succeeded",
    virtualHub: {
      id: "/subscriptions/subid/resourceGroups/resourceGroupName/providers/Microsoft.Network/virtualHubs/virtualHubName",
    },
  },
};

const sampleConnection: ExpressRouteConnection = {
  id: `${GATEWAY_PATH}/expressRouteConnections/connectionName`,
  name: "connectionName",
  properties: {
    authorizationKey: "authorizationKey",
    expressRouteCircuitPeering: {
      id: "/subscriptions/subid/resourceGroups/resourceGroupName/providers/Microsoft.Network/expressRouteCircuits/circuitName/peerings/AzurePrivatePeering",
    },
    provisioningState: "Succeeded",
    routingWeight: 1,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all nine OpenAPI operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteGateways");
    expect(keys).toContain(`DELETE ${GATEWAY_TEMPLATE}`);
    expect(keys).toContain(`PUT ${GATEWAY_TEMPLATE}/expressRouteConnections/{connectionName}`);
    expect(new Set(keys).size).toBe(9);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGatewaysBySubscription hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleGateway] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listGatewaysBySubscription({ subscriptionId: "subid" });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/expressRouteGateways");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listGatewaysByResourceGroup and getGateway build the resource-group paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [sampleGateway] }));
    const client = createClient({ fetch });
    await client.listGatewaysByResourceGroup({ subscriptionId: "subid", resourceGroupName: "resourceGroupName" });
    await client.getGateway({
      subscriptionId: "subid",
      resourceGroupName: "resourceGroupName",
      expressRouteGatewayName: "expressRouteGatewayName",
      apiVersion: "2018-11-01",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/resourceGroupName/providers/Microsoft.Network/expressRouteGateways"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(GATEWAY_PATH);
  });

  test("createOrUpdateGateway sends a JSON body with the PUT method", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGateway, 201));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/arm/" });
    const created = await client.createOrUpdateGateway(
      { subscriptionId: "subid", resourceGroupName: "rg", expressRouteGatewayName: "gw" },
      sampleGateway
    );
    expect(created.name).toBe("expressRouteGatewayName");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleGateway);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/arm/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw"
    );
  });

  test("deleteGateway and deleteConnection resolve on 204 without a body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteGateway({ subscriptionId: "s", resourceGroupName: "rg", expressRouteGatewayName: "gw" })
    ).resolves.toBeUndefined();
    await expect(
      client.deleteConnection({
        subscriptionId: "s",
        resourceGroupName: "rg",
        expressRouteGatewayName: "gw",
        connectionName: "conn",
      })
    ).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/s/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gw/expressRouteConnections/conn"
    );
  });

  test("connection list/get/put use the connection endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("expressRouteConnections") ? json({ value: [sampleConnection] }) : json(sampleConnection)
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "subid", resourceGroupName: "rg", expressRouteGatewayName: "gw" };
    const list = await client.listConnections(base);
    expect(list.value).toHaveLength(1);
    const single = await client.getConnection({ ...base, connectionName: "connectionName" });
    expect(single.name).toBe("connectionName");
    await client.createOrUpdateConnection({ ...base, connectionName: "connectionName" }, sampleConnection);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGatewaysBySubscription({ subscriptionId: "subid" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getGateway({ subscriptionId: "s", resourceGroupName: "rg", expressRouteGatewayName: "gw" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listGatewaysBySubscription({ subscriptionId: "subid" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listGatewaysBySubscription({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listGatewaysBySubscription({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "s" })).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    expect(() =>
      safe.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: "../../etc/passwd" })
    ).toThrow("Unsafe path parameter");
    expect(() => safe.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call through the MCP tool", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleGateway));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_gateways_get");
    if (!tool) {
      throw new Error("express_route_gateways_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "resourceGroupName",
      expressRouteGatewayName: "expressRouteGatewayName",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("expressRouteGatewayName");
    expect(calls).toHaveLength(1);
  });

  test("create_or_update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_gateways_create_or_update", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("express_route_gateways_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      expressRouteGatewayName: "gw",
      body: { location: "westus", properties: { virtualHub: { id: "/vh" } } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("delete handlers return an OK result and unknown tools error out", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("express_route_connections_delete", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      expressRouteGatewayName: "gw",
      connectionName: "conn",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("OK");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
