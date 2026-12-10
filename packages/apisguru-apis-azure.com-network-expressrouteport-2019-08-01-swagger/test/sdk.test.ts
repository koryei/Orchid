import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRoutePortClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteLink,
  type ExpressRoutePort,
  type FetchLike,
  type TagsObject,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const PORT_NAME = "portName";
const LINK_NAME = "link1";
const PORT_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ExpressRoutePorts/${PORT_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts/{expressRoutePortName}/links/{linkName}",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ExpressRoutePortClient", () => {
  test("listExpressRoutePorts targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: PORT_NAME, location: "westus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ExpressRoutePortClient({ fetch, token: "secret-token" });
    const result = await client.listExpressRoutePorts(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePorts`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("location listing and single location retrieval keep path segments encoded", async () => {
    const locationPayload = { name: "locationName", properties: { address: "123 Main Street" } };
    const { fetch, calls } = mockFetch(() => json(locationPayload));
    const client = createClient({ fetch });
    await client.listExpressRoutePortsLocations(SUBSCRIPTION);
    await client.getExpressRoutePortsLocation(SUBSCRIPTION, "locationName");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePortsLocations`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePortsLocations/locationName`
    );
  });

  test("listExpressRoutePortsByResourceGroup scopes the path to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new ExpressRoutePortClient({ fetch });
    await client.listExpressRoutePortsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ExpressRoutePorts`
    );
  });

  test("getExpressRoutePort returns the port resource", async () => {
    const port: ExpressRoutePort = {
      id: PORT_PATH,
      location: "westus",
      name: PORT_NAME,
      properties: { bandwidthInGbps: 100, encapsulation: "QinQ", mtu: "1500" },
    };
    const { fetch, calls } = mockFetch(() => json(port));
    const client = new ExpressRoutePortClient({ fetch });
    const result = await client.getExpressRoutePort(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME);
    expect(result).toEqual(port);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(PORT_PATH);
  });

  test("createOrUpdateExpressRoutePort PUTs a JSON body and updateExpressRoutePortTags PATCHes tags", async () => {
    const port: ExpressRoutePort = { location: "westus", properties: { peeringLocation: "peeringLocationName" } };
    const tags: TagsObject = { tags: { env: "test" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(port, 201) : json({ ...port, tags: { env: "test" } })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdateExpressRoutePort(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME, port);
    expect(created).toEqual(port);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(port);

    const patched = await client.updateExpressRoutePortTags(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME, tags);
    expect(patched.tags).toEqual({ env: "test" });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(tags);
  });

  test("deleteExpressRoutePort resolves long-running headers on 202", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { Location: "https://management.azure.com/operations/op-1", "Retry-After": "30" },
        })
    );
    const client = new ExpressRoutePortClient({ fetch });
    const result = await client.deleteExpressRoutePort(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME);
    expect(result.status).toBe(202);
    expect(result.retryAfter).toBe("30");
    expect(result.location?.includes("op-1")).toBe(true);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listExpressRouteLinks and getExpressRouteLink address the links sub-resources", async () => {
    const link: ExpressRouteLink = { name: LINK_NAME, properties: { adminState: "Disabled", connectorType: "LC" } };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json({ value: [link] }) : json(link)));
    const client = new ExpressRoutePortClient({ fetch });
    const listed = await client.listExpressRouteLinks(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME);
    expect(listed.value?.[0]?.name).toBe(LINK_NAME);
    const single = await client.getExpressRouteLink(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME, LINK_NAME);
    expect(single).toEqual(link);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PORT_PATH}/links`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PORT_PATH}/links/${LINK_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ExpressRoutePortClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRoutePorts(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ExpressRoutePortClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listExpressRoutePorts(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new ExpressRoutePortClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getExpressRoutePort(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ExpressRoutePortClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listExpressRoutePorts(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new ExpressRoutePortClient({ baseUrl: "ftp://example.test" }).buildUrl("/ports")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_ports_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: PORT_NAME }] }));
    const tools = createMcpTools(new ExpressRoutePortClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_list");
    if (!tool) {
      throw new Error("express_route_ports_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${PORT_NAME}"}]}`);
  });

  test("express_route_ports_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ExpressRoutePortClient({ fetch }));
    const invalid = await server.callTool("express_route_ports_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_ports_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("express_route_ports_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PORT_NAME }));
    const server = createMcpServer(new ExpressRoutePortClient({ fetch }));
    const result = await server.callTool("express_route_ports_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
      body: { location: "westus", properties: { peeringLocation: "peeringLocationName" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { peeringLocation: "peeringLocationName" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("express_route_links_get tool resolves the link sub-resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: LINK_NAME }));
    const server = createMcpServer(new ExpressRoutePortClient({ fetch }));
    const result = await server.callTool("express_route_links_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
      linkName: LINK_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${LINK_NAME}"}`);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PORT_PATH}/links/${LINK_NAME}`);
  });
});
