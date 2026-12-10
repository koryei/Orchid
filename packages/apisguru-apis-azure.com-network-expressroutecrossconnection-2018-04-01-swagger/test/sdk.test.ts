import { describe, expect, it, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ExpressRouteCrossConnection,
  type ExpressRouteCrossConnectionPeering,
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

const CROSS_CONNECTION: ExpressRouteCrossConnection = {
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>",
  location: "brazilsouth",
  name: "<circuitServiceKey>",
  properties: {
    bandwidthInMbps: 1000,
    peeringLocation: "SiliconValley",
    peerings: [],
    primaryAzurePort: "bvtazureixp01",
    provisioningState: "Enabled",
    sTag: 2,
    secondaryAzurePort: "bvtazureixp01",
    serviceProviderProvisioningState: "NotProvisioned",
  },
  type: "Microsoft.Network/expressRouteCrossConnections",
};

const PEERING: ExpressRouteCrossConnectionPeering = {
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/<circuitServiceKey>/peerings/AzurePrivatePeering",
  name: "AzurePrivatePeering",
  properties: {
    azureASN: 12076,
    peerASN: 200,
    peeringType: "AzurePrivatePeering",
    primaryPeerAddressPrefix: "192.168.16.252/30",
    secondaryPeerAddressPrefix: "192.168.18.252/30",
    state: "Enabled",
    vlanId: 200,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(12);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("expressRouteCrossConnectionsList hits the subscription path with api-version", async () => {
    const payload = { value: [CROSS_CONNECTION] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsList({ subscriptionId: "subid" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("expressRouteCrossConnectionsGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const client = createClient({ fetch });
    const result = await client.expressRouteCrossConnectionsGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/one",
      crossConnectionName: "circuit key",
    });
    expect(result).toEqual(CROSS_CONNECTION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2Fone/providers/Microsoft.Network/expressRouteCrossConnections/circuit%20key"
    );
  });

  test("expressRouteCrossConnectionsUpdateTags issues PATCH with a JSON body and bearer token", async () => {
    const updated = { ...CROSS_CONNECTION, tags: { tag1: "value1" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.expressRouteCrossConnectionsUpdateTags(
      { subscriptionId: "subid", resourceGroupName: "rg", crossConnectionName: "cc" },
      { tags: { tag1: "value1" } }
    );
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("expressRouteCrossConnectionsCreateOrUpdate issues PUT and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCrossConnectionsCreateOrUpdate(
      { subscriptionId: "subid", resourceGroupName: "rg", crossConnectionName: "cc" },
      CROSS_CONNECTION
    );
    expect(result.name).toBe("<circuitServiceKey>");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CROSS_CONNECTION);
  });

  test("peering operations map to their HTTP verbs and tolerate an empty 204 delete", async () => {
    const list = mockFetch(() => json({ value: [PEERING] }));
    const listClient = new OrchidClient({ fetch: list.fetch });
    const listed = await listClient.expressRouteCrossConnectionPeeringsList({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
    });
    expect(listed.value).toEqual([PEERING]);
    expect(new URL(list.calls[0]?.url ?? "").pathname.endsWith("/peerings")).toBe(true);

    const get = mockFetch(() => json(PEERING));
    const getClient = new OrchidClient({ fetch: get.fetch });
    await getClient.expressRouteCrossConnectionPeeringsGet({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
    });
    expect(get.calls[0]?.method).toBe("GET");

    const put = mockFetch(() => json(PEERING, 200));
    const putClient = new OrchidClient({ fetch: put.fetch });
    await putClient.expressRouteCrossConnectionPeeringsCreateOrUpdate(
      {
        subscriptionId: "subid",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
        peeringName: "AzurePrivatePeering",
      },
      PEERING
    );
    expect(put.calls[0]?.method).toBe("PUT");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const delClient = new OrchidClient({ fetch: del.fetch });
    const deleted = await delClient.expressRouteCrossConnectionPeeringsDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
    });
    expect(deleted).toBeUndefined();
    expect(del.calls[0]?.method).toBe("DELETE");
  });

  test("arp table, routes table and summary diagnostics POST to their sub-paths", async () => {
    const base = {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    };
    const arp = mockFetch(() => json({ value: [{ age: 0, ipAddress: "192.116.14.254" }] }));
    const arpResult = await new OrchidClient({ fetch: arp.fetch }).expressRouteCrossConnectionsListArpTable(
      base
    );
    expect(arpResult.value?.[0]?.ipAddress).toBe("192.116.14.254");
    expect(arp.calls[0]?.method).toBe("POST");
    expect(new URL(arp.calls[0]?.url ?? "").pathname.endsWith("/arpTables/primary")).toBe(true);

    const routes = mockFetch(() => json({ value: [{ network: "10.6.0.0/16", path: "65514" }] }));
    const routesResult = await new OrchidClient({
      fetch: routes.fetch,
    }).expressRouteCrossConnectionsListRoutesTable(base);
    expect(routesResult.value?.[0]?.path).toBe("65514");
    expect(new URL(routes.calls[0]?.url ?? "").pathname.endsWith("/routeTables/primary")).toBe(true);

    const summary = mockFetch(() => json({ value: [{ asn: 65514, neighbor: "10.6.1.112", upDown: "1d14h" }] }));
    const summaryResult = await new OrchidClient({
      fetch: summary.fetch,
    }).expressRouteCrossConnectionsListRoutesTableSummary(base);
    expect(summaryResult.value?.[0]?.asn).toBe(65514);
    expect(new URL(summary.calls[0]?.url ?? "").pathname.endsWith("/routeTablesSummary/primary")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CROSS_CONNECTION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.expressRouteCrossConnectionsGet({
        subscriptionId: "subid",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
      })
    ).resolves.toEqual(CROSS_CONNECTION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .expressRouteCrossConnectionsList({ subscriptionId: "subid" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/expressRouteCrossConnections")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.expressRouteCrossConnectionsGet({
        subscriptionId: "",
        resourceGroupName: "rg",
        crossConnectionName: "cc",
      })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF sequences in injected header values", async () => {
    const { fetch } = mockFetch(() => json(CROSS_CONNECTION));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.expressRouteCrossConnectionsList({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}"
    );
  });

  test("express_route_cross_connections_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CROSS_CONNECTION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_cross_connections_get");
    if (!tool) {
      throw new Error("express_route_cross_connections_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CROSS_CONNECTION));
    expect(calls[0]?.method).toBe("GET");
  });

  test("peering get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("express_route_cross_connection_peerings_get", {
      subscriptionId: "subid",
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("express_route_cross_connection_peerings_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update tags tool serializes data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(CROSS_CONNECTION)).fetch })
    );
    const ok = await server.callTool("express_route_cross_connections_update_tags", {
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      body: { tags: { tag1: "value1" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CROSS_CONNECTION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });

  it("arp table tool posts and delete tool serializes the empty result", async () => {
    const arpFetch = mockFetch(() => json({ value: [{ age: 0, interface: "Microsoft" }] }));
    const arpTools = createMcpTools(new OrchidClient({ fetch: arpFetch.fetch }));
    const arpTool = arpTools.find((entry) => entry.name === "express_route_cross_connections_list_arp_table");
    if (!arpTool) {
      throw new Error("arp table tool missing");
    }
    const arpResult = await arpTool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
      devicePath: "primary",
    });
    expect(arpResult.isError).toBeUndefined();
    expect(arpResult.content[0]?.text).toContain("Microsoft");
    expect(arpFetch.calls[0]?.method).toBe("POST");

    const delFetch = mockFetch(() => new Response(null, { status: 204 }));
    const delTools = createMcpTools(new OrchidClient({ fetch: delFetch.fetch }));
    const delTool = delTools.find((entry) => entry.name === "express_route_cross_connection_peerings_delete");
    if (!delTool) {
      throw new Error("peering delete tool missing");
    }
    const delResult = await delTool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg",
      crossConnectionName: "cc",
      peeringName: "AzurePrivatePeering",
    });
    expect(delResult.isError).toBeUndefined();
    expect(delResult.content[0]?.text).toBe("null");
    expect(delFetch.calls[0]?.method).toBe("DELETE");
  });
});
