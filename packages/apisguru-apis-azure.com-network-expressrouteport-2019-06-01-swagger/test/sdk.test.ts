import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRoutePortClient,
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

function endpointKeys(entries: readonly { method: string; path: string }[]): string[] {
  return entries.map((entry) => `${entry.method} ${entry.path}`).sort();
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const PORT_NAME = "portName";
const BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ExpressRoutePorts/${PORT_NAME}`;

const samplePort: ExpressRoutePort = {
  id: BASE,
  location: "westus",
  name: PORT_NAME,
  type: "Microsoft.Network/expressRoutePorts",
  properties: { bandwidthInGbps: 100, encapsulation: "QinQ", peeringLocation: "peeringLocationName" },
};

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
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ExpressRoutePortClient", () => {
  test("listExpressRoutePorts targets the management host with api-version", async () => {
    const payload = { value: [samplePort], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ExpressRoutePortClient({ fetch, token: "secret-token" });
    const result = await client.listExpressRoutePorts(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePorts`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("locations list and get build the expected paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ value: [{ name: "locationName" }] })
        : json({ name: "locationName", properties: { address: "123 Main Street" } })
    );
    const client = createClient({ fetch });
    const list = await client.listExpressRoutePortsLocations(SUBSCRIPTION);
    expect(list.value?.[0]?.name).toBe("locationName");
    const one = await client.getExpressRoutePortsLocation(SUBSCRIPTION, "locationName");
    expect(one.properties?.address).toBe("123 Main Street");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePortsLocations`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ExpressRoutePortsLocations/locationName`
    );
  });

  test("listByResourceGroup and getExpressRoutePort hit the resource group scope", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [samplePort] }) : json(samplePort)
    );
    const client = new ExpressRoutePortClient({ fetch });
    const listed = await client.listExpressRoutePortsByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(listed.value).toHaveLength(1);
    const got = await client.getExpressRoutePort(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME);
    expect(got.name).toBe(PORT_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/ExpressRoutePorts`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(BASE);
  });

  test("createOrUpdate sends a JSON body and updateTags patches it", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(samplePort, 201) : json({ ...samplePort, tags: { env: "test" } })
    );
    const client = new ExpressRoutePortClient({ fetch });
    const created = await client.createOrUpdateExpressRoutePort(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      PORT_NAME,
      samplePort
    );
    expect(created.name).toBe(PORT_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePort);

    const patched = await client.updateExpressRoutePortTags(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME, {
      tags: { env: "test" },
    });
    expect(patched.tags?.env).toBe("test");
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
  });

  test("deleteExpressRoutePort resolves on 202 and links endpoints are typed", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return new Response(null, { status: 202 });
      }
      if (call === 2) {
        return json({ value: [{ name: "link1" }] });
      }
      return json({ name: "link1", properties: { adminState: "Enabled", connectorType: "LC" } });
    });
    const client = new ExpressRoutePortClient({ fetch });
    await expect(
      client.deleteExpressRoutePort(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");

    const links = await client.listExpressRouteLinks(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME);
    expect(links.value?.[0]?.name).toBe("link1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/links`);

    const link = await client.getExpressRouteLink(SUBSCRIPTION, RESOURCE_GROUP, PORT_NAME, "link1");
    expect(link.properties?.adminState).toBe("Enabled");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${BASE}/links/link1`);
  });

  test("retries 429 honouring Retry-After then surfaces ApiError on persistent 503", async () => {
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

  test("rejects path traversal, malformed JSON and unsupported protocols", async () => {
    const traversal = new ExpressRoutePortClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getExpressRoutePort(SUBSCRIPTION, "..", PORT_NAME)
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new ExpressRoutePortClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listExpressRoutePorts(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new ExpressRoutePortClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(endpointKeys(MCP_TOOLS)).toEqual(endpointKeys(SDK_ENDPOINTS));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("express_route_ports_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(samplePort));
    const tools = createMcpTools(new ExpressRoutePortClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_ports_get");
    if (!tool) {
      throw new Error("express_route_ports_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(samplePort));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ExpressRoutePortClient({ fetch }));
    const invalid = await server.callTool("express_route_links_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
      linkName: "link1",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_links_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
      linkName: "link1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePort));
    const server = createMcpServer(new ExpressRoutePortClient({ fetch }));
    const result = await server.callTool("express_route_ports_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      expressRoutePortName: PORT_NAME,
      body: samplePort,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePort);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
