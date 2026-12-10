import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  IP_AVAILABILITY,
  PEERING,
  PEERING_LIST,
  PEERING_NAME,
  PEERING_PATH,
  RESOURCE_GROUP,
  SUB_ID,
  SUBNET,
  SUBNET_LIST,
  SUBNET_NAME,
  SUBNET_PATH,
  USAGE_LIST,
  VIRTUAL_NETWORK,
  VIRTUAL_NETWORK_LIST,
  VNET_NAME,
  VNET_PATH,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const VNET_PARAMS = { resourceGroupName: RESOURCE_GROUP, virtualNetworkName: VNET_NAME } as const;
const SUBNET_PARAMS = { ...VNET_PARAMS, subnetName: SUBNET_NAME } as const;
const PEERING_PARAMS = { ...VNET_PARAMS, virtualNetworkPeeringName: PEERING_NAME } as const;
const RG_VNETS = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks`;
const RG_VNETS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworks";
const VNET_TEMPLATE = `${RG_VNETS_TEMPLATE}/{virtualNetworkName}`;

describe("SDK endpoint manifest", () => {
  test("covers all 16 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(16);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks",
      `GET ${RG_VNETS_TEMPLATE}`,
      `DELETE ${VNET_TEMPLATE}`,
      `GET ${VNET_TEMPLATE}`,
      `PATCH ${VNET_TEMPLATE}`,
      `PUT ${VNET_TEMPLATE}`,
      `GET ${VNET_TEMPLATE}/CheckIPAddressAvailability`,
      `GET ${VNET_TEMPLATE}/subnets`,
      `DELETE ${VNET_TEMPLATE}/subnets/{subnetName}`,
      `GET ${VNET_TEMPLATE}/subnets/{subnetName}`,
      `PUT ${VNET_TEMPLATE}/subnets/{subnetName}`,
      `GET ${VNET_TEMPLATE}/usages`,
      `GET ${VNET_TEMPLATE}/virtualNetworkPeerings`,
      `DELETE ${VNET_TEMPLATE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      `GET ${VNET_TEMPLATE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
      `PUT ${VNET_TEMPLATE}/virtualNetworkPeerings/{virtualNetworkPeeringName}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(16);
  });
});

describe("OrchidClient", () => {
  test("listAllVirtualNetworks hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllVirtualNetworks();
    expect(result).toEqual(VIRTUAL_NETWORK_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/virtualNetworks`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listVirtualNetworks scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listVirtualNetworks(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(RG_VNETS);
  });

  test("getVirtualNetwork interpolates names and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getVirtualNetwork(VNET_PARAMS, { expand: "subnets" });
    expect(result.name).toBe(VNET_NAME);
    expect(calls[0]?.url.pathname).toBe(VNET_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateVirtualNetwork sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateVirtualNetwork(VNET_PARAMS, {
      location: "westus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });
    expect(created.name).toBe(VNET_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } },
    });
  });

  test("updateVirtualNetworkTags uses PATCH and deleteVirtualNetwork tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(VIRTUAL_NETWORK, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateVirtualNetworkTags(VNET_PARAMS, { tags: { a: "b" } });
    expect(updated.tags).toEqual({ env: "test" });
    const deleted = await client.deleteVirtualNetwork(VNET_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("checkIPAddressAvailability passes ipAddress as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_AVAILABILITY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkIPAddressAvailability(VNET_PARAMS, "10.0.1.4");
    expect(result.available).toBe(false);
    expect(calls[0]?.url.pathname).toBe(`${VNET_PATH}/CheckIPAddressAvailability`);
    expect(calls[0]?.url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnet operations cover list, get, create and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (init?.method === "PUT") return json(SUBNET, 201);
      if (url.pathname.endsWith("/subnets")) return json(SUBNET_LIST);
      return json(SUBNET);
    });
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listSubnets(VNET_PARAMS);
    expect(listed.value?.[0]?.name).toBe(SUBNET_NAME);
    const got = await client.getSubnet(SUBNET_PARAMS);
    expect(got.properties?.addressPrefix).toBe("10.0.1.0/24");
    const created = await client.createOrUpdateSubnet(SUBNET_PARAMS, { properties: { addressPrefix: "10.0.1.0/24" } });
    expect(created.id).toBe(SUBNET_PATH);
    await client.deleteSubnet(SUBNET_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[3]?.url.pathname).toBe(SUBNET_PATH);
  });

  test("listUsage and peering operations hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      if (url.pathname.endsWith("/usages")) return json(USAGE_LIST);
      if (url.pathname.endsWith("/virtualNetworkPeerings")) return json(PEERING_LIST);
      return json(PEERING);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const usage = await client.listUsage(VNET_PARAMS);
    expect(usage.value?.[0]?.unit).toBe("Count");
    const peerings = await client.listPeerings(VNET_PARAMS);
    expect(peerings.value?.[0]?.properties?.peeringState).toBe("Connected");
    const peering = await client.getPeering(PEERING_PARAMS);
    expect(peering.name).toBe(PEERING_NAME);
    const created = await client.createOrUpdatePeering(PEERING_PARAMS, {
      properties: { allowForwardedTraffic: true },
    });
    expect(created.id).toBe(PEERING_PATH);
    await client.deletePeering(PEERING_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VNET_PATH}/usages`,
      `${VNET_PATH}/virtualNetworkPeerings`,
      PEERING_PATH,
      PEERING_PATH,
      PEERING_PATH,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(VIRTUAL_NETWORK)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVirtualNetwork(VNET_PARAMS)).resolves.toEqual(VIRTUAL_NETWORK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllVirtualNetworks().catch((err: unknown) => err);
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
    await expect(client.getVirtualNetwork(VNET_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/virtualNetworks")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllVirtualNetworks({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getVirtualNetwork(VNET_PARAMS);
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

  test("virtual_networks_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list");
    if (!tool) {
      throw new Error("virtual_networks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VIRTUAL_NETWORK_LIST));
  });

  test("virtual_networks_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("virtual_networks_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_networks_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: VNET_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update tags and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(VIRTUAL_NETWORK)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, virtualNetworkName: VNET_NAME };
    const created = await server.callTool("virtual_networks_create_or_update", {
      ...base,
      virtualNetwork: { location: "westus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(VNET_NAME);
    const updated = await server.callTool("virtual_networks_update_tags", { ...base, tags: { a: "b" } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("virtual_networks_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("subnet and peering tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 202 });
      if (init?.method === "PUT") return json(url.pathname.includes("subnets") ? SUBNET : PEERING, 201);
      if (url.pathname.includes("subnets")) return json(SUBNET_LIST);
      if (url.pathname.endsWith("/virtualNetworkPeerings")) return json(PEERING_LIST);
      return json(PEERING);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const vnetBase = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, virtualNetworkName: VNET_NAME };
    const subnets = await server.callTool("subnets_list", vnetBase);
    expect(subnets.isError).toBeUndefined();
    const subnet = await server.callTool("subnets_create_or_update", {
      ...vnetBase,
      subnetName: SUBNET_NAME,
      subnet: { properties: { addressPrefix: "10.0.1.0/24" } },
    });
    expect(subnet.isError).toBeUndefined();
    const peerings = await server.callTool("virtual_network_peerings_list", vnetBase);
    expect(peerings.isError).toBeUndefined();
    const peering = await server.callTool("virtual_network_peerings_create_or_update", {
      ...vnetBase,
      virtualNetworkPeeringName: PEERING_NAME,
      peering: { properties: { allowForwardedTraffic: true } },
    });
    expect(peering.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VNET_PATH}/subnets`,
      SUBNET_PATH,
      `${VNET_PATH}/virtualNetworkPeerings`,
      PEERING_PATH,
    ]);
  });

  test("availability, usage and peering get/delete tools hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/usages")) return json(USAGE_LIST);
      if (url.pathname.endsWith("CheckIPAddressAvailability")) return json(IP_AVAILABILITY);
      return json(PEERING);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const vnetBase = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, virtualNetworkName: VNET_NAME };
    const availability = await server.callTool("virtual_networks_check_ip_address_availability", {
      ...vnetBase,
      ipAddress: "10.0.1.4",
    });
    expect(availability.isError).toBeUndefined();
    const usage = await server.callTool("virtual_networks_list_usage", vnetBase);
    expect(usage.isError).toBeUndefined();
    const peeringParams = { ...vnetBase, virtualNetworkPeeringName: PEERING_NAME };
    const peering = await server.callTool("virtual_network_peerings_get", peeringParams);
    expect(peering.isError).toBeUndefined();
    const deleted = await server.callTool("virtual_network_peerings_delete", peeringParams);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VNET_PATH}/CheckIPAddressAvailability`,
      `${VNET_PATH}/usages`,
      PEERING_PATH,
      PEERING_PATH,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-network-virtualnetwork-2018-04-01-swagger");
  });
});
