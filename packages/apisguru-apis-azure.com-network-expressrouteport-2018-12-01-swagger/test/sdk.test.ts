import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRoutePort,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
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
const RG = "rg1";
const PORT = "portName";

const samplePort: ExpressRoutePort = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRoutePorts/${PORT}`,
  location: "westus",
  name: PORT,
  type: "Microsoft.Network/expressRoutePorts",
  properties: {
    allocationDate: "Friday, July 1, 2018",
    bandwidthInGbps: 100,
    encapsulation: "QinQ",
    etherType: "0x8100",
    mtu: "1500",
    peeringLocation: "peeringLocationName",
    provisionedBandwidthInGbps: 0,
    provisioningState: "Succeeded",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations`,
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}`,
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRoutePorts hits the subscription-scoped collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [samplePort] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listExpressRoutePorts({ subscriptionId: SUB });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/ExpressRoutePorts`);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listExpressRoutePortsLocations and getExpressRoutePortsLocation encode path segments", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("Locations") ? json({ value: [] }) : json({ name: "loc/one" })
    );
    const client = createClient({ fetch });
    await client.listExpressRoutePortsLocations({ subscriptionId: SUB });
    await client.getExpressRoutePortsLocation({ subscriptionId: SUB, locationName: "loc/one" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/ExpressRoutePortsLocations`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/ExpressRoutePortsLocations/loc%2Fone`
    );
  });

  test("listExpressRoutePortsByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [samplePort] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listExpressRoutePortsByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: RG,
    });
    expect(result.value?.[0]?.name).toBe(PORT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ExpressRoutePorts`
    );
  });

  test("getExpressRoutePort sends a bearer token when configured", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePort));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const port = await client.getExpressRoutePort({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(port.name).toBe(PORT);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.method).toBe("GET");
  });

  test("updateExpressRoutePortTags PATCHes a tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...samplePort, tags: { env: "test" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateExpressRoutePortTags(
      { subscriptionId: SUB, resourceGroupName: RG, expressRoutePortName: PORT },
      { tags: { env: "test" } }
    );
    expect(updated.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("createOrUpdateExpressRoutePort PUTs the resource body", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePort, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateExpressRoutePort(
      { subscriptionId: SUB, resourceGroupName: RG, expressRoutePortName: PORT },
      samplePort
    );
    expect(created.properties?.bandwidthInGbps).toBe(100);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePort);
  });

  test("deleteExpressRoutePort resolves on 204 with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteExpressRoutePort({
        subscriptionId: SUB,
        resourceGroupName: RG,
        expressRoutePortName: PORT,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listExpressRouteLinks and getExpressRouteLink address the links collection", async () => {
    const link = {
      id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRoutePorts/${PORT}/links/linkName`,
      name: "linkName",
      properties: { adminState: "Disabled", connectorType: "LC", rackId: "rackId1" },
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/links") ? json({ value: [link] }) : json(link)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listExpressRouteLinks({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(list.value?.[0]?.name).toBe("linkName");
    const single = await client.getExpressRouteLink({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      linkName: "linkName",
    });
    expect(single.properties?.connectorType).toBe("LC");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/links/linkName")).toBe(true);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(samplePort)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getExpressRoutePort({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(result.name).toBe(PORT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listExpressRoutePorts({ subscriptionId: SUB })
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
    await expect(client.listExpressRoutePorts({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listExpressRoutePorts({ subscriptionId: SUB })).rejects.toThrow(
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
      client.listExpressRoutePorts({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects empty path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    expect(() =>
      new OrchidClient().listExpressRoutePorts({ subscriptionId: "" })
    ).toThrow("Path parameter must not be empty");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.listExpressRoutePorts({ subscriptionId: SUB })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_ports_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(samplePort));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_get");
    if (!tool) {
      throw new Error("express_route_ports_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(PORT);
  });

  test("express_route_ports_delete handler returns OK for an empty response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_delete");
    if (!tool) {
      throw new Error("express_route_ports_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("express_route_ports_update_tags validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_ports_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      tags: { bad: 1 },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_ports_update_tags", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      tags: { env: "test" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe("apisguru-apis-azure.com-network-expressrouteport-2018-12-01-swagger");
  });
});
