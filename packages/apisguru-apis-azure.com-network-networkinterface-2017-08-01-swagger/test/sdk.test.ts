import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type EffectiveNetworkSecurityGroupListResult,
  type EffectiveRouteListResult,
  type FetchLike,
  type NetworkInterface,
  type NetworkInterfaceListResult,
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

const NIC: NetworkInterface = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic",
  location: "eastus",
  name: "test-nic",
  type: "Microsoft.Network/networkInterfaces",
  properties: {
    enableAcceleratedNetworking: true,
    enableIPForwarding: false,
    ipConfigurations: [
      {
        id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic/ipConfigurations/ipconfig1",
        name: "ipconfig1",
        properties: {
          primary: true,
          privateIPAddress: "172.20.2.4",
          privateIPAddressVersion: "IPv4",
          privateIPAllocationMethod: "Dynamic",
          provisioningState: "Succeeded",
        },
      },
    ],
    macAddress: "00-0D-3A-1B-C7-21",
    primary: true,
    provisioningState: "Succeeded",
  },
};

const NIC_LIST: NetworkInterfaceListResult = { value: [NIC] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/loadBalancers",
    ]);
    expect(new Set(keys).size).toBe(10);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkInterfacesListAll hits the subscription collection path", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesListAll({ subscriptionId: "subid" });
    expect(result).toEqual(NIC_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkInterfaces");
    expect(url.searchParams.get("api-version")).toBe("2017-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkInterfacesList encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC_LIST));
    const client = createClient({ fetch });
    const result = await client.networkInterfacesList({
      subscriptionId: "sub",
      resourceGroupName: "rg 1",
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/networkInterfaces"
    );
  });

  test("networkInterfacesGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkInterfacesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      expand: "ipConfigurations",
    });
    expect(result.name).toBe("test-nic");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic"
    );
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkInterfacesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      body: { location: "eastus" },
    });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("networkInterfacesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("effective security groups and route table use POST on their sub-paths", async () => {
    const nsgPayload: EffectiveNetworkSecurityGroupListResult = {
      value: [{ networkSecurityGroup: { id: "nsg1" } }],
    };
    const routePayload: EffectiveRouteListResult = {
      value: [{ nextHopType: "VnetLocal", state: "Active" }],
    };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/effectiveRouteTable") ? json(routePayload) : json(nsgPayload)
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg1", networkInterfaceName: "nic1" };
    const nsg = await client.networkInterfacesListEffectiveNetworkSecurityGroups(params);
    const routes = await client.networkInterfacesGetEffectiveRouteTable(params);
    expect(nsg).toEqual(nsgPayload);
    expect(routes).toEqual(routePayload);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/effectiveNetworkSecurityGroups")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/effectiveRouteTable")).toBe(true);
  });

  test("ip configuration list and get target the right paths", async () => {
    const listPayload = { value: [{ name: "ipconfig1" }] };
    const singlePayload = { name: "ipconfig1", properties: { privateIPAddress: "10.0.1.4" } };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ipconfig1") ? json(singlePayload) : json(listPayload)
    );
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", networkInterfaceName: "nic1" };
    const list = await client.networkInterfaceIPConfigurationsList(base);
    const single = await client.networkInterfaceIPConfigurationsGet({ ...base, ipConfigurationName: "ipconfig1" });
    expect(list).toEqual(listPayload);
    expect(single).toEqual(singlePayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic1/ipConfigurations"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic1/ipConfigurations/ipconfig1"
    );
  });

  test("networkInterfaceLoadBalancersList returns the paged load balancer list", async () => {
    const payload = { value: [{ id: "/lb1", name: "lbname1", type: "Microsoft.Network/loadBalancers" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfaceLoadBalancersList({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkInterfaceName: "nic1",
    });
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/loadBalancers")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NIC)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkInterfacesGet({ subscriptionId: "s", resourceGroupName: "rg", networkInterfaceName: "n" })
    ).resolves.toEqual(NIC);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkInterfacesListAll({ subscriptionId: "s" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.networkInterfacesListAll({ subscriptionId: "s" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkInterfacesListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x/providers/Microsoft.Network/networkInterfaces")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.networkInterfacesList({ subscriptionId: "", resourceGroupName: "rg" })).toThrow(
      "Missing required path parameter"
    );
    expect(() =>
      client.networkInterfaceIPConfigurationsGet({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "n",
        ipConfigurationName: "",
      })
    ).toThrow("Missing required path parameter");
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
      client.networkInterfacesListAll({ subscriptionId: "s" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_interfaces_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_list_all");
    if (!tool) {
      throw new Error("network_interfaces_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NIC_LIST));
    expect(calls[0]?.method).toBe("GET");
  });

  test("network_interfaces_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_interfaces_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_interfaces_get", {
      subscriptionId: "s",
      resourceGroupName: "rg1",
      networkInterfaceName: "nic1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_interfaces_create_or_update forwards the body and serializes the result", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_interfaces_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      body: { location: "eastus", properties: { enableIPForwarding: true } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(NIC));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      properties: { enableIPForwarding: true },
    });
  });

  test("network_interfaces_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_delete");
    if (!tool) {
      throw new Error("network_interfaces_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("lists every tool and errors on an unknown tool name", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe("apisguru-apis-azure.com-network-networkinterface-2017-08-01-swagger");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toBe("Unknown tool: does_not_exist");
  });
});
