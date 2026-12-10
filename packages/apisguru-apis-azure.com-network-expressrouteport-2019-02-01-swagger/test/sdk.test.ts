import { describe, expect, test } from "bun:test";
import {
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
  body?: string;
}

const SUB = "subid";
const RG = "rg1";
const PORT = "portName";
const PORTS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/ExpressRoutePorts";
const BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/ExpressRoutePorts`;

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

const samplePort: ExpressRoutePort = {
  id: `${BASE}/${PORT}`,
  location: "westus",
  name: PORT,
  type: "Microsoft.Network/expressRoutePorts",
  properties: {
    bandwidthInGbps: 100,
    encapsulation: "QinQ",
    mtu: "1500",
    peeringLocation: "peeringLocationName",
    provisionedBandwidthInGbps: 0,
    provisioningState: "Succeeded",
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(`GET ${PORTS_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${PORTS_TEMPLATE}/{expressRoutePortName}`);
    expect(keys).toContain(`PATCH ${PORTS_TEMPLATE}/{expressRoutePortName}`);
    expect(keys).toContain(`PUT ${PORTS_TEMPLATE}/{expressRoutePortName}`);
    expect(keys).toContain(`GET ${PORTS_TEMPLATE}/{expressRoutePortName}`);
    expect(keys).toContain(`GET ${PORTS_TEMPLATE}/{expressRoutePortName}/links`);
    expect(keys).toContain(`GET ${PORTS_TEMPLATE}/{expressRoutePortName}/links/{linkName}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePorts");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ExpressRoutePortsLocations/{locationName}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listExpressRoutePorts hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [samplePort] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listExpressRoutePorts();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePorts");
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listExpressRoutePortsLocations and getExpressRoutePortsLocation build distinct paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({
        id: "loc",
        name: "locationName",
        properties: { availableBandwidths: [{ offerName: "100 Gbps", valueInGbps: 100 }] },
      })
    );
    const client = createClient({ fetch });
    await client.listExpressRoutePortsLocations(SUB);
    const location = await client.getExpressRoutePortsLocation(SUB, "locationName");
    expect(location.properties?.availableBandwidths?.[0]?.valueInGbps).toBe(100);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePortsLocations"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/ExpressRoutePortsLocations/locationName"
    );
  });

  test("listExpressRoutePortsByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [samplePort] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listExpressRoutePortsByResourceGroup(SUB, RG);
    expect(result.value?.[0]?.name).toBe(PORT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateExpressRoutePort sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePort, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateExpressRoutePort(SUB, RG, PORT, samplePort);
    expect(result.name).toBe(PORT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePort);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/portName`);
  });

  test("updateExpressRoutePortTags patches tags and getExpressRoutePort reads one port", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePort));
    const client = new OrchidClient({ fetch });
    await client.updateExpressRoutePortTags(SUB, RG, PORT, { tags: { env: "test" } });
    await client.getExpressRoutePort(SUB, RG, PORT);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { env: "test" } });
    expect(calls[1]?.method).toBe("GET");
  });

  test("deleteExpressRoutePort accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteExpressRoutePort(SUB, RG, PORT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listExpressRouteLinks and getExpressRouteLink cover the links sub-resources", async () => {
    const link = { id: "link1", name: "link1", properties: { adminState: "Disabled", connectorType: "LC" } };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/links") ? json({ value: [link] }) : json(link)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.listExpressRouteLinks(SUB, RG, PORT);
    const single = await client.getExpressRouteLink(SUB, RG, PORT, "link1");
    expect(list.value?.[0]?.name).toBe("link1");
    expect(single.properties?.connectorType).toBe("LC");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${BASE}/portName/links`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/portName/links/link1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRoutePorts(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listExpressRouteLinks(SUB, RG, PORT).catch((err: unknown) => err);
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
    await expect(client.getExpressRoutePort(SUB, RG, PORT)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getExpressRoutePort(SUB, RG, PORT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listExpressRoutePorts(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and requires a subscription id", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const noSub = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(noSub.listExpressRoutePorts()).rejects.toThrow("subscriptionId is required");
  });

  test("sends bearer authorization and rejects CRLF header injection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.listExpressRoutePorts(SUB);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const hostile = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nX-Injected: 1" } });
    await expect(hostile.listExpressRoutePorts(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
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
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(samplePort);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("express_route_ports_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_links_list", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("express_route_ports_delete handler reports deletion", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_ports_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"deleted":true}');
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("express_route_ports_create_or_update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePort, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("express_route_ports_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      expressRoutePortName: PORT,
      body: samplePort,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePort);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
