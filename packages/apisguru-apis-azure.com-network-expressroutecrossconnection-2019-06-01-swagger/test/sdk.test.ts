import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCrossConnectionClient,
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
const RG = "CrossConnection-SiliconValley";
const CC = "circuit-key";
const PEER = "AzurePrivatePeering";

const crossConnectionPayload = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/expressRouteCrossConnections/${CC}`,
  location: "brazilsouth",
  name: CC,
  properties: { bandwidthInMbps: 1000, peeringLocation: "SiliconValley", provisioningState: "Enabled" },
  type: "Microsoft.Network/expressRouteCrossConnections",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/arpTables/{devicePath}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTables/{devicePath}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ExpressRouteCrossConnectionClient", () => {
  test("listCrossConnections hits the subscription scope with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [crossConnectionPayload] }));
    const client = new ExpressRouteCrossConnectionClient({ fetch, token: "secret-token" });
    const result = await client.listCrossConnections(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/expressRouteCrossConnections`);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCrossConnection encodes path parameters and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(crossConnectionPayload));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.getCrossConnection(SUB, "rg one", CC, { apiVersion: "2020-01-01" });
    expect(result.name).toBe(CC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20one/providers/Microsoft.Network/expressRouteCrossConnections/${CC}`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("updateCrossConnectionTags PATCHes the tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...crossConnectionPayload, tags: { tag1: "value1" } }));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.updateCrossConnectionTags(SUB, RG, CC, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdatePeering PUTs the peering payload", async () => {
    const peering = { name: PEER, properties: { peerASN: 200, vlanId: 200 } };
    const { fetch, calls } = mockFetch(() => json(peering, 200));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.createOrUpdatePeering(SUB, RG, CC, PEER, peering);
    expect(result.name).toBe(PEER);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/peerings/${PEER}`)).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(peering);
  });

  test("deletePeering polls a 202 Location header until the operation completes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return new Response(null, {
          status: 202,
          headers: { Location: "https://management.azure.com/operations/1" },
        });
      }
      if (call === 2) {
        return json({ status: "Succeeded" });
      }
      return new Response(null, { status: 204 });
    });
    const client = new ExpressRouteCrossConnectionClient({ fetch, baseDelayMs: 1 });
    await expect(client.deletePeering(SUB, RG, CC, PEER)).resolves.toBeUndefined();
    expect(calls.map((call) => call.url)).toEqual([
      calls[0]?.url ?? "",
      "https://management.azure.com/operations/1",
      "https://management.azure.com/operations/1",
    ]);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("GET");
    expect(calls[2]?.method).toBe("GET");
  });

  test("deletePeering resolves immediately on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    await expect(client.deletePeering(SUB, RG, CC, PEER)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("listArpTable and listRoutesTableSummary POST with devicePath", async () => {
    const arp = { value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254" }] };
    const summary = { value: [{ asn: 65514, neighbor: "10.6.1.112", stateOrPrefixesReceived: "Active" }] };
    const { fetch, calls } = mockFetch((url) => (url.pathname.includes("arpTables") ? json(arp) : json(summary)));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const arpResult = await client.listArpTable(SUB, RG, CC, PEER, "primary");
    const summaryResult = await client.listRoutesTableSummary(SUB, RG, CC, PEER, "secondary");
    expect(arpResult.value?.[0]?.ipAddress).toBe("192.116.14.254");
    expect(summaryResult.value?.[0]?.asn).toBe(65514);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/arpTables/primary")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/routeTablesSummary/secondary")).toBe(true);
  });

  test("listRoutesTable returns the advertised route table", async () => {
    const routes = { value: [{ network: "10.6.0.0/16", nextHop: "10.6.1.12", path: "65514", weight: 0 }] };
    const { fetch } = mockFetch(() => json(routes));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    await expect(client.listRoutesTable(SUB, RG, CC, PEER, "primary")).resolves.toEqual(routes);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ExpressRouteCrossConnectionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPeerings(SUB, RG, CC)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ExpressRouteCrossConnectionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listCrossConnections(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new ExpressRouteCrossConnectionClient({ fetch, maxRetries: 3 });
    await expect(client.getPeering(SUB, RG, CC, PEER)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ExpressRouteCrossConnectionClient({ fetch, maxRetries: 0 });
    await expect(client.listPeerings(SUB, RG, CC)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ExpressRouteCrossConnectionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPeerings(SUB, RG, CC, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and non-http protocols", async () => {
    const client = new ExpressRouteCrossConnectionClient({ baseUrl: "https://example.test" });
    await expect(client.getCrossConnection("", RG, CC)).rejects.toThrow("Missing required path parameter");
    expect(() => new ExpressRouteCrossConnectionClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new ExpressRouteCrossConnectionClient({
      fetch,
      headers: { "X-Test": "evil\r\nInjected: 1" },
    });
    await expect(client.listCrossConnections(SUB)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("get tool handler executes the SDK call and serialises the result", async () => {
    const { fetch, calls } = mockFetch(() => json(crossConnectionPayload));
    const tools = createMcpTools(new ExpressRouteCrossConnectionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_get");
    if (!tool) {
      throw new Error("cross connection get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: CC,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(crossConnectionPayload);
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new ExpressRouteCrossConnectionClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_cross_connections_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: CC,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("every tool handler is executable against a mock transport", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new ExpressRouteCrossConnectionClient({ fetch, baseDelayMs: 1 }));
    const pathValues: Record<string, string> = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      crossConnectionName: CC,
      peeringName: PEER,
      devicePath: "primary",
    };
    const bodyTools = new Set([
      "express_route_cross_connections_update_tags",
      "express_route_cross_connections_create_or_update",
      "express_route_cross_connection_peerings_create_or_update",
    ]);
    for (const tool of tools) {
      const input: Record<string, unknown> = {};
      for (const match of tool.path.matchAll(/\{(\w+)\}/g)) {
        const name = match[1] ?? "";
        input[name] = pathValues[name];
      }
      if (bodyTools.has(tool.name)) {
        input.body = {};
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
    }
    expect(calls).toHaveLength(tools.length);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(
      new ExpressRouteCrossConnectionClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-network-expressroutecrossconnection-2019-06-01-swagger");
    expect(server.version).toBe("0.0.1");
  });
});
