import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const recorded: Recorded = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(recorded);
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

const gatewayBody = {
  location: "westus",
  properties: { virtualHub: { id: "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/virtualHubs/hub" } },
};

const connectionBody = {
  name: "connectionName",
  properties: { expressRouteCircuitPeering: { id: "/circuit/peerings/AzurePrivatePeering" }, routingWeight: 1 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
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
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listGatewaysBySubscription hits the subscription scope with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const list = await client.listGatewaysBySubscription();
    expect(list).toEqual({ value: [] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/expressRouteGateways"
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listGatewaysByResourceGroup encodes the resource group and per-call overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listGatewaysByResourceGroup("my group/1", { subscriptionId: "subid", apiVersion: "2020-01-01" });
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/my%20group%2F1/providers/Microsoft.Network/expressRouteGateways"
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.listGatewaysBySubscription()).rejects.toThrow("subscriptionId is required");
    expect(calls).toHaveLength(0);
  });

  test("createOrUpdateGateway PUTs the JSON body and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "gateway-2", ...gatewayBody }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", bearerToken: "token-value" });
    const created = await client.createOrUpdateGateway("rg", "gateway-2", gatewayBody);
    expect(created.name).toBe("gateway-2");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gateway-2"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(gatewayBody);
  });

  test("deleteGateway tolerates 204 No Content responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.deleteGateway("rg", "gateway-2")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("connection operations address the nested connection path", async () => {
    const { fetch, calls } = mockFetch(() => json(connectionBody, 200));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await client.listConnections("rg", "gateway-2");
    await client.getConnection("rg", "gateway-2", "connectionName");
    await client.createOrUpdateConnection("rg", "gateway-2", "connectionName", connectionBody);
    await client.deleteConnection("rg", "gateway-2", "connectionName");
    const base =
      "/subscriptions/subid/resourceGroups/rg/providers/Microsoft.Network/expressRouteGateways/gateway-2/expressRouteConnections";
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${base}`,
      `GET ${base}/connectionName`,
      `PUT ${base}/connectionName`,
      `DELETE ${base}/connectionName`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listGatewaysBySubscription()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGatewaysBySubscription().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 3 });
    await expect(client.getGateway("rg", "gw")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listGatewaysBySubscription()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "subid", maxRetries: 0 });
    await expect(client.listGatewaysBySubscription({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/gateways")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nB: c" } });
    await expect(injected.listGatewaysBySubscription({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("pollOperation waits until the long-running operation succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ status: "InProgress" })
        : json({ status: "Succeeded", properties: { provisioningState: "Succeeded" } })
    );
    const client = new OrchidClient({ fetch });
    const status = await client.pollOperation(
      "https://management.azure.com/subscriptions/subid/operationResults/1",
      {},
      5,
      1
    );
    expect(status).toBe("Succeeded");
    expect(calls).toHaveLength(2);
    expect(calls[0]?.url.searchParams.get("api-version")).toBeNull();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_gateways_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "gw", ...gatewayBody }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const tool = tools.find((entry) => entry.name === "express_route_gateways_get");
    if (!tool) {
      throw new Error("express_route_gateways_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: "rg", expressRouteGatewayName: "gw" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("gw");
    expect(calls[0]?.method).toBe("GET");
  });

  test("mutation handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const invalid = await server.callTool("express_route_gateways_create_or_update", {
      resourceGroupName: "rg",
      expressRouteGatewayName: "gw",
      body: { properties: { virtualHub: {}, unknownField: true } },
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("express_route_connections_create_or_update", {
      resourceGroupName: "rg",
      expressRouteGatewayName: "gw",
      connectionName: "c1",
      body: connectionBody,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handler polls the long-running operation when given an operationUrl", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/subscriptions/subid/resourceGroups")
        ? new Response(null, { status: 202 })
        : json({ properties: { provisioningState: "Succeeded" } })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("express_route_gateways_delete", {
      resourceGroupName: "rg",
      expressRouteGatewayName: "gw",
      operationUrl: "https://management.azure.com/subscriptions/subid/operationResults/1",
      pollIntervalMs: 1,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ status: "Succeeded" });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
