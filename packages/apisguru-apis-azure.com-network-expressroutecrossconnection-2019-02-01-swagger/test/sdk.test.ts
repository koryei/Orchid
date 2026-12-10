import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCrossConnectionClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCrossConnection,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "CrossConnection-SiliconValley";
const CROSS_CONNECTION = "a2a4f0e8-c2f5-4e8f-8e1b-1a9b7d2b3c4d";
const PEERING = "AzurePrivatePeering";

const CROSS_CONNECTION_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/expressRouteCrossConnections`;
const CROSS_CONNECTION_ITEM = `${CROSS_CONNECTION_BASE}/${CROSS_CONNECTION}`;
const PEERING_ITEM = `${CROSS_CONNECTION_ITEM}/peerings/${PEERING}`;

const PARAMS = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  crossConnectionName: CROSS_CONNECTION,
};
const PEERING_PARAMS = { ...PARAMS, peeringName: PEERING };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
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
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ExpressRouteCrossConnectionClient", () => {
  test("list targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: CROSS_CONNECTION }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new ExpressRouteCrossConnectionClient({ fetch, token: "secret-token" });
    const result = await client.list(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/expressRouteCrossConnections`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get and updateTags hit the cross connection resource path", async () => {
    const resource: ExpressRouteCrossConnection = {
      id: "resource-id",
      name: CROSS_CONNECTION,
      tags: { tag1: "value1" },
    };
    const { fetch, calls } = mockFetch(() => json(resource));
    const client = createClient({ fetch });
    await expect(client.get(PARAMS)).resolves.toEqual(resource);
    await expect(client.updateTags(PARAMS, { tags: { tag1: "value1" } })).resolves.toEqual(resource);

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CROSS_CONNECTION_ITEM);
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdatePeering sends a JSON body and deletePeering resolves on 204", async () => {
    const peering = { id: "peering-id", name: PEERING, properties: { vlanId: 200 } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(peering) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.createOrUpdatePeering(PEERING_PARAMS, peering)).resolves.toEqual(peering);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(peering);

    await expect(client.deletePeering(PEERING_PARAMS)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(PEERING_ITEM);
  });

  test("diagnostics tables return data and surface 202 long-running metadata", async () => {
    const arp = { value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(arp)
        : new Response("", {
            status: 202,
            headers: {
              Location: "https://management.azure.com/operations/op-1",
              "Retry-After": "30",
            },
          })
    );
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    await expect(client.listArpTable(PEERING_PARAMS, "primary")).resolves.toEqual(arp);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${PEERING_ITEM}/arpTables/primary`);
    expect(calls[0]?.method).toBe("POST");

    const accepted = await client.listRoutesTable(PEERING_PARAMS, "secondary");
    expect(accepted).toEqual({
      status: 202,
      location: "https://management.azure.com/operations/op-1",
      retryAfter: "30",
    });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${PEERING_ITEM}/routeTables/secondary`);

    const summary = { value: [{ asn: 65514, neighbor: "10.6.1.112", upDown: "1d14h" }] };
    const summaryMock = mockFetch(() => json(summary));
    const summaryClient = new ExpressRouteCrossConnectionClient({ fetch: summaryMock.fetch });
    await expect(summaryClient.listRoutesTableSummary(PEERING_PARAMS, "primary")).resolves.toEqual(
      summary
    );
    expect(new URL(summaryMock.calls[0]?.url ?? "").pathname).toBe(
      `${PEERING_ITEM}/routeTablesSummary/primary`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const peerings = { value: [{ name: PEERING }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(peerings)
    );
    const client = new ExpressRouteCrossConnectionClient({
      fetch: flaky.fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listPeerings(PARAMS)).resolves.toEqual(peerings);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new ExpressRouteCrossConnectionClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listPeerings(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new ExpressRouteCrossConnectionClient({
      fetch: mockFetch(() => json({})).fetch,
    });
    await expect(traversal.get({ ...PARAMS, crossConnectionName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new ExpressRouteCrossConnectionClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new ExpressRouteCrossConnectionClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");

    const crlf = new ExpressRouteCrossConnectionClient({
      fetch: mockFetch(() => json({})).fetch,
      token: "bad\r\ntoken",
      maxRetries: 0,
    });
    await expect(crlf.list(SUBSCRIPTION)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list tool handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: CROSS_CONNECTION }] }));
    const tools = createMcpTools(new ExpressRouteCrossConnectionClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_list");
    if (!tool) {
      throw new Error("express_route_cross_connections_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${CROSS_CONNECTION}"}]}`);
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new ExpressRouteCrossConnectionClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_get", {
      ...PARAMS,
      subscriptionId: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_cross_connections_get", PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("peering create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PEERING }));
    const server = createMcpServer(new ExpressRouteCrossConnectionClient({ fetch }));
    const body = { name: PEERING, properties: { vlanId: 200 } };
    const result = await server.callTool("express_route_cross_connection_peerings_create_or_update", {
      ...PEERING_PARAMS,
      body,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
