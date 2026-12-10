import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  IP,
  IP_AVAILABILITY,
  PEERING,
  PEERING_PARAMS,
  PEERING_PATH,
  PEERING_RESOURCE,
  PEERINGS,
  RG,
  SUBNET,
  SUBNET_PARAMS,
  SUBNET_PATH,
  SUBNET_RESOURCE,
  SUBNETS,
  SUB_ID,
  USAGES,
  VIRTUAL_NETWORK,
  VIRTUAL_NETWORKS,
  VNET,
  VNETS_RG_PATH,
  VNETS_SUB_PATH,
  VNET_PARAMS,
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(SDK_ENDPOINTS.length);
    for (const operationId of [
      "VirtualNetworks_ListAll",
      "VirtualNetworks_List",
      "VirtualNetworks_Delete",
      "VirtualNetworks_Get",
      "VirtualNetworks_CreateOrUpdate",
      "VirtualNetworks_CheckIPAddressAvailability",
      "Subnets_List",
      "Subnets_Delete",
      "Subnets_Get",
      "Subnets_CreateOrUpdate",
      "VirtualNetworks_ListUsage",
      "VirtualNetworkPeerings_List",
      "VirtualNetworkPeerings_Delete",
      "VirtualNetworkPeerings_Get",
      "VirtualNetworkPeerings_CreateOrUpdate",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("virtualNetworksListAll sends api-version and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORKS));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.virtualNetworksListAll(SUB_ID);
    expect(result).toEqual(VIRTUAL_NETWORKS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(VNETS_SUB_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("virtualNetworksList interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORKS));
    const client = createClient({ fetch });
    const result = await client.virtualNetworksList({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(VNETS_RG_PATH);
  });

  test("virtualNetworksGet forwards $expand and virtualNetworksDelete uses DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(VIRTUAL_NETWORK)
    );
    const client = new OrchidClient({ fetch });
    const vnet = await client.virtualNetworksGet(VNET_PARAMS, "subnets");
    expect(vnet.name).toBe(VNET);
    const deleted = await client.virtualNetworksDelete(VNET_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("subnets");
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([VNET_PATH, VNET_PATH]);
  });

  test("virtualNetworksCreateOrUpdate sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.virtualNetworksCreateOrUpdate(VNET_PARAMS, { location: "westus" });
    expect(created.id).toBe(VNET_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("virtualNetworksCheckIpAddressAvailability passes the ipAddress query", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_AVAILABILITY));
    const client = new OrchidClient({ fetch });
    const result = await client.virtualNetworksCheckIpAddressAvailability(VNET_PARAMS, IP);
    expect(result.available).toBe(false);
    expect(calls[0]?.url.pathname).toBe(`${VNET_PATH}/CheckIPAddressAvailability`);
    expect(calls[0]?.url.searchParams.get("ipAddress")).toBe(IP);
  });

  test("subnet operations hit their templated routes", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/subnets")) return json(SUBNETS);
      return json(SUBNET_RESOURCE);
    });
    const client = new OrchidClient({ fetch });
    const listed = await client.subnetsList(VNET_PARAMS);
    expect(listed.value).toHaveLength(1);
    const got = await client.subnetsGet(SUBNET_PARAMS);
    expect(got.name).toBe(SUBNET);
    const put = await client.subnetsCreateOrUpdate(SUBNET_PARAMS, { name: SUBNET });
    expect(put.name).toBe(SUBNET);
    await client.subnetsDelete(SUBNET_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VNET_PATH}/subnets`,
      SUBNET_PATH,
      SUBNET_PATH,
      SUBNET_PATH,
    ]);
  });

  test("virtualNetworksListUsage and virtualNetworkPeeringsList use vnet sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/usages") ? json(USAGES) : json(PEERINGS)
    );
    const client = new OrchidClient({ fetch });
    const usages = await client.virtualNetworksListUsage(VNET_PARAMS);
    const peerings = await client.virtualNetworkPeeringsList(VNET_PARAMS);
    expect(usages.value?.[0]?.unit).toBe("Count");
    expect(peerings.value?.[0]?.name).toBe(PEERING);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${VNET_PATH}/usages`,
      `${VNET_PATH}/virtualNetworkPeerings`,
    ]);
  });

  test("peering get, create and delete target the peering route", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(PEERING_RESOURCE)
    );
    const client = new OrchidClient({ fetch });
    const got = await client.virtualNetworkPeeringsGet(PEERING_PARAMS);
    expect(got.properties?.peeringState).toBe("Initiated");
    const created = await client.virtualNetworkPeeringsCreateOrUpdate(PEERING_PARAMS, PEERING_RESOURCE);
    expect(created.id).toBe(PEERING_PATH);
    await client.virtualNetworkPeeringsDelete(PEERING_PARAMS);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([PEERING_PATH, PEERING_PATH, PEERING_PATH]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(VIRTUAL_NETWORK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.virtualNetworksGet(VNET_PARAMS)).resolves.toEqual(VIRTUAL_NETWORK);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when retries are exhausted and skips retry on 404", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call <= 2 ? json({ code: "503", message: "down" }, 503) : json({ code: "NotFound" }, 404)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.virtualNetworksGet(VNET_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
    await expect(client.virtualNetworksGet(VNET_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(3);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.virtualNetworksListAll(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network", { subscriptionId: "../other" })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl(VNETS_SUB_PATH)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection and aborts via caller signal", async () => {
    const { fetch } = mockFetch(() => json(VIRTUAL_NETWORKS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.virtualNetworksListAll(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const aborting = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(aborting.virtualNetworksListAll(SUB_ID, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(VIRTUAL_NETWORKS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list_all");
    if (!tool) {
      throw new Error("virtual_networks_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VIRTUAL_NETWORKS));
  });

  test("virtual_networks_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_networks_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      virtualNetworkName: VNET,
      expand: 42,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_networks_get", VNET_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

    test("create, subnet and peering tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("/subnets")) return json(SUBNET_RESOURCE);
      if (url.pathname.includes("/virtualNetworkPeerings")) return json(PEERING_RESOURCE);
      return json(VIRTUAL_NETWORK);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const vnet = await server.callTool("virtual_networks_create_or_update", {
      ...VNET_PARAMS,
      body: { location: "westus" },
    });
    expect(vnet.isError).toBeUndefined();
    expect(JSON.parse(vnet.content[0]?.text ?? "{}").name).toBe(VNET);

    const subnet = await server.callTool("subnets_create_or_update", {
      ...SUBNET_PARAMS,
      body: { name: SUBNET },
    });
    expect(subnet.isError).toBeUndefined();

    const peering = await server.callTool("virtual_network_peerings_get", PEERING_PARAMS);
    expect(peering.isError).toBeUndefined();
    expect(JSON.parse(peering.content[0]?.text ?? "{}").name).toBe(PEERING);

    expect(calls.map((call) => call.method)).toEqual(["PUT", "PUT", "GET"]);
  });

  test("read-only listing tools return the mocked payloads", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/CheckIPAddressAvailability")) return json(IP_AVAILABILITY);
      if (url.pathname.endsWith("/usages")) return json(USAGES);
      if (url.pathname.endsWith("/subnets")) return json(SUBNETS);
      return json(PEERINGS);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ip = await server.callTool("virtual_networks_check_ip_address_availability", {
      ...VNET_PARAMS,
      ipAddress: IP,
    });
    expect(ip.isError).toBeUndefined();
    expect(JSON.parse(ip.content[0]?.text ?? "{}").available).toBe(false);
    const usages = await server.callTool("virtual_networks_list_usage", VNET_PARAMS);
    expect(usages.isError).toBeUndefined();
    const subnets = await server.callTool("subnets_list", VNET_PARAMS);
    expect(subnets.isError).toBeUndefined();
    const peerings = await server.callTool("virtual_network_peerings_list", VNET_PARAMS);
    expect(peerings.isError).toBeUndefined();
    expect(calls).toHaveLength(4);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
