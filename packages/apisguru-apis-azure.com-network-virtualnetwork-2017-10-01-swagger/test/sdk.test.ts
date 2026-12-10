import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  IP_AVAILABILITY,
  PEERING,
  PEERING_LIST,
  PEERING_NAME,
  PEERING_PATH,
  PEERING_TEMPLATE,
  RESOURCE_GROUP,
  SUB_ID,
  SUBNET,
  SUBNET_LIST,
  SUBNET_NAME,
  SUBNET_PATH,
  SUBNET_TEMPLATE,
  USAGE_LIST,
  VIRTUAL_NETWORK,
  VIRTUAL_NETWORK_LIST,
  VNET_COLLECTION_TEMPLATE,
  VNET_NAME,
  VNET_PATH,
  VNET_TEMPLATE,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const VNET_PARAMS = {
  subscriptionId: SUB_ID,
  resourceGroupName: RESOURCE_GROUP,
  virtualNetworkName: VNET_NAME,
} as const;

const SUBNET_PARAMS = { ...VNET_PARAMS, subnetName: SUBNET_NAME } as const;

const PEERING_PARAMS = { ...VNET_PARAMS, virtualNetworkPeeringName: PEERING_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/virtualNetworks`,
      `GET ${VNET_COLLECTION_TEMPLATE}`,
      `DELETE ${VNET_TEMPLATE}`,
      `GET ${VNET_TEMPLATE}`,
      `PATCH ${VNET_TEMPLATE}`,
      `PUT ${VNET_TEMPLATE}`,
      `GET ${VNET_TEMPLATE}/CheckIPAddressAvailability`,
      `GET ${VNET_TEMPLATE}/subnets`,
      `DELETE ${SUBNET_TEMPLATE}`,
      `GET ${SUBNET_TEMPLATE}`,
      `PUT ${SUBNET_TEMPLATE}`,
      `GET ${VNET_TEMPLATE}/usages`,
      `GET ${VNET_TEMPLATE}/virtualNetworkPeerings`,
      `DELETE ${PEERING_TEMPLATE}`,
      `GET ${PEERING_TEMPLATE}`,
      `PUT ${PEERING_TEMPLATE}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listVirtualNetworks hits the collection path with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listVirtualNetworks({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result).toEqual(VIRTUAL_NETWORK_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/virtualNetworks`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listAllVirtualNetworks targets the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const client = createClient({ fetch });
    await client.listAllVirtualNetworks({ subscriptionId: SUB_ID });
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/virtualNetworks`);
  });

  test("getVirtualNetwork forwards $expand and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK));
    const client = new OrchidClient({ fetch });
    const result = await client.getVirtualNetwork({ ...VNET_PARAMS, expand: "subnets" });
    expect(result.name).toBe(VNET_NAME);
    expect(calls[0]?.url.pathname).toBe(VNET_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("subnets");

    await client.getVirtualNetwork({ ...VNET_PARAMS, resourceGroupName: "rg name" });
    expect(calls[1]?.url.pathname).toContain("/resourceGroups/rg%20name/");
  });

  test("createOrUpdateVirtualNetwork sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateVirtualNetwork({ ...VNET_PARAMS, virtualNetwork: VIRTUAL_NETWORK });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(VIRTUAL_NETWORK));
  });

  test("updateVirtualNetworkTags issues a PATCH with the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK));
    const client = new OrchidClient({ fetch });
    await client.updateVirtualNetworkTags({ ...VNET_PARAMS, tags: { env: "prod" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toBe(JSON.stringify({ tags: { env: "prod" } }));
  });

  test("deleteVirtualNetwork returns undefined for 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteVirtualNetwork(VNET_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(VNET_PATH);
  });

  test("checkIpAddressAvailability forwards ipAddress", async () => {
    const { fetch, calls } = mockFetch(() => json(IP_AVAILABILITY));
    const client = new OrchidClient({ fetch });
    const result = await client.checkIpAddressAvailability({ ...VNET_PARAMS, ipAddress: "10.0.1.4" });
    expect(result.available).toBe(false);
    expect(calls[0]?.url.pathname).toBe(`${VNET_PATH}/CheckIPAddressAvailability`);
    expect(calls[0]?.url.searchParams.get("ipAddress")).toBe("10.0.1.4");
  });

  test("subnet operations hit the subnet paths", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBNET_LIST));
    const client = new OrchidClient({ fetch });
    await client.listSubnets(VNET_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${VNET_PATH}/subnets`);
    await client.getSubnet(SUBNET_PARAMS);
    expect(calls[1]?.url.pathname).toBe(SUBNET_PATH);
    await client.createOrUpdateSubnet({ ...SUBNET_PARAMS, subnet: SUBNET });
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[2]?.body).toBe(JSON.stringify(SUBNET));
  });

  test("peering operations and usages hit their paths", async () => {
    const { fetch, calls } = mockFetch(() => json(PEERING_LIST));
    const client = new OrchidClient({ fetch });
    await client.listPeerings(VNET_PARAMS);
    expect(calls[0]?.url.pathname).toBe(`${VNET_PATH}/virtualNetworkPeerings`);
    await client.getPeering(PEERING_PARAMS);
    expect(calls[1]?.url.pathname).toBe(PEERING_PATH);
    await client.createOrUpdatePeering({ ...PEERING_PARAMS, peering: PEERING });
    expect(calls[2]?.method).toBe("PUT");
    const usageMock = mockFetch(() => json(USAGE_LIST));
    const usageClient = new OrchidClient({ fetch: usageMock.fetch });
    const usage = await usageClient.listUsage(VNET_PARAMS);
    expect(usage.value?.[0]?.unit).toBe("Count");
    expect(usageMock.calls[0]?.url.pathname).toBe(`${VNET_PATH}/usages`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(VIRTUAL_NETWORK)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getVirtualNetwork(VNET_PARAMS)).resolves.toEqual(VIRTUAL_NETWORK);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSubnets(VNET_PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPeering(PEERING_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listUsage(VNET_PARAMS)).rejects.toThrow("Malformed JSON response");
  });

  test("resolves tokens lazily per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBNET));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getSubnet(SUBNET_PARAMS);
    await client.getSubnet(SUBNET_PARAMS);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
    expect(refreshes).toBe(2);
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection before dispatching a request", async () => {
    const { fetch, calls } = mockFetch(() => json(VIRTUAL_NETWORK));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getVirtualNetwork(VNET_PARAMS)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPeerings(VNET_PARAMS, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_networks_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(VIRTUAL_NETWORK_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "virtual_networks_list");
    if (!tool) {
      throw new Error("virtual_networks_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(VIRTUAL_NETWORK_LIST));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("virtual_networks_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      virtualNetworkName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_networks_get", VNET_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("subnet and peering tools forward bodies to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(SUBNET));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("subnets_create_or_update", { ...SUBNET_PARAMS, subnet: SUBNET });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const deleted = await server.callTool("virtual_network_peerings_delete", PEERING_PARAMS);
    expect(deleted.isError).toBeUndefined();
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
