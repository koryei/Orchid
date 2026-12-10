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
  type NetworkInterfaceIPConfiguration,
  type NetworkInterfaceIPConfigurationListResult,
  type NetworkInterfaceListResult,
  type NetworkInterfaceLoadBalancerListResult,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const NIC: NetworkInterface = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic",
  location: "eastus",
  name: "test-nic",
  properties: {
    primary: true,
    macAddress: "00-0D-3A-1B-C7-21",
    provisioningState: "Succeeded",
  },
  type: "Microsoft.Network/networkInterfaces",
};

const IP_CONFIG: NetworkInterfaceIPConfiguration = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic/ipConfigurations/ipconfig1",
  name: "ipconfig1",
  properties: {
    primary: true,
    privateIPAddress: "172.20.2.4",
    privateIPAddressVersion: "IPv4",
    privateIPAllocationMethod: "Dynamic",
  },
};

const NIC_LIST: NetworkInterfaceListResult = { value: [NIC] };
const IP_CONFIG_LIST: NetworkInterfaceIPConfigurationListResult = { value: [IP_CONFIG] };
const LB_LIST: NetworkInterfaceLoadBalancerListResult = {
  value: [{ id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/loadBalancers/lb1" }],
};
const EFFECTIVE_NSG: EffectiveNetworkSecurityGroupListResult = {
  value: [
    {
      association: {
        networkInterface: {
          id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic1",
        },
      },
      effectiveSecurityRules: [
        { access: "Allow", direction: "Inbound", name: "securityRules/rule1", priority: 234, protocol: "Tcp" },
      ],
      networkSecurityGroup: {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/nsg",
      },
    },
  ],
};
const EFFECTIVE_ROUTE: EffectiveRouteListResult = {
  value: [{ addressPrefix: ["172.20.2.0/24"], nextHopType: "VnetLocal", source: "Default", state: "Active" }],
};

const SUB = "subid";
const RG = "rg1";
const NIC_NAME = "test-nic";
const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces";
const INTERFACE_TEMPLATE = `${GROUP_TEMPLATE}/{networkInterfaceName}`;
const GROUP_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkInterfaces`;
const INTERFACE_BASE = `${GROUP_BASE}/${NIC_NAME}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      `GET ${GROUP_TEMPLATE}`,
      `DELETE ${INTERFACE_TEMPLATE}`,
      `GET ${INTERFACE_TEMPLATE}`,
      `PUT ${INTERFACE_TEMPLATE}`,
      `POST ${INTERFACE_TEMPLATE}/effectiveNetworkSecurityGroups`,
      `POST ${INTERFACE_TEMPLATE}/effectiveRouteTable`,
      `GET ${INTERFACE_TEMPLATE}/ipConfigurations`,
      `GET ${INTERFACE_TEMPLATE}/ipConfigurations/{ipConfigurationName}`,
      `GET ${INTERFACE_TEMPLATE}/loadBalancers`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkInterfacesListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesListAll({ subscriptionId: SUB });
    expect(result).toEqual(NIC_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkInterfaces");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkInterfacesList encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC_LIST));
    const client = createClient({ fetch });
    const result = await client.networkInterfacesList({ subscriptionId: "sub id", resourceGroupName: "rg 1" });
    expect(result).toEqual(NIC_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/networkInterfaces"
    );
  });

  test("networkInterfacesGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkInterfacesGet({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC_NAME,
      expand: "networkSecurityGroup",
    });
    expect(result).toEqual(NIC);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(INTERFACE_BASE);
    expect(url.searchParams.get("$expand")).toBe("networkSecurityGroup");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkInterfacesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesCreateOrUpdate({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC_NAME,
      body: { location: "eastus" },
    });
    expect(result).toEqual(NIC);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("networkInterfacesDelete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesDelete({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC_NAME,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("effective network security groups and route table use POST", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/effectiveNetworkSecurityGroups") ? json(EFFECTIVE_NSG) : json(EFFECTIVE_ROUTE)
    );
    const client = new OrchidClient({ fetch });
    const scope = { subscriptionId: SUB, resourceGroupName: RG, networkInterfaceName: NIC_NAME };
    expect(await client.networkInterfacesListEffectiveNetworkSecurityGroups(scope)).toEqual(EFFECTIVE_NSG);
    expect(await client.networkInterfacesGetEffectiveRouteTable(scope)).toEqual(EFFECTIVE_ROUTE);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${INTERFACE_BASE}/effectiveNetworkSecurityGroups`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${INTERFACE_BASE}/effectiveRouteTable`);
  });

  test("ip configurations and load balancers hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/loadBalancers")) return json(LB_LIST);
      if (url.pathname.endsWith("/ipConfigurations")) return json(IP_CONFIG_LIST);
      return json(IP_CONFIG);
    });
    const client = new OrchidClient({ fetch });
    const scope = { subscriptionId: SUB, resourceGroupName: RG, networkInterfaceName: NIC_NAME };
    expect(await client.networkInterfaceIpConfigurationsList(scope)).toEqual(IP_CONFIG_LIST);
    expect(
      await client.networkInterfaceIpConfigurationsGet({ ...scope, ipConfigurationName: "ipconfig1" })
    ).toEqual(IP_CONFIG);
    expect(await client.networkInterfaceLoadBalancersList(scope)).toEqual(LB_LIST);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${INTERFACE_BASE}/ipConfigurations`,
      `${INTERFACE_BASE}/ipConfigurations/ipconfig1`,
      `${INTERFACE_BASE}/loadBalancers`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(NIC)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkInterfacesGet({ subscriptionId: SUB, resourceGroupName: RG, networkInterfaceName: NIC_NAME })
    ).resolves.toEqual(NIC);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkInterfacesListAll({ subscriptionId: SUB })
      .catch((err: unknown) => err);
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
    await expect(client.networkInterfacesListAll({ subscriptionId: SUB })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkInterfacesListAll({ subscriptionId: SUB })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsafe segments and unsupported protocols", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      ftpClient.buildUrl("/subscriptions/subid/providers/Microsoft.Network/networkInterfaces")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.networkInterfacesListAll({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.networkInterfacesList({ subscriptionId: SUB, resourceGroupName: ".." })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("blocks SSRF by rejecting a cross-origin path", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("blocks path traversal outside the configured base path", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/prefix" });
    expect(() => client.buildUrl("/../other")).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("keeps Object.prototype clean when query keys look like pollution", () => {
    const client = new OrchidClient();
    const query: Record<string, string> = { "api-version": "2017-06-01" };
    Object.defineProperty(query, "__proto__", { value: "polluted", enumerable: true });
    const url = client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/networkInterfaces", query);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01");
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
    expect((Object.prototype as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(NIC_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.networkInterfacesListAll({ subscriptionId: SUB })).rejects.toThrow(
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
      client.networkInterfacesListAll({ subscriptionId: SUB }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces");
    expect(keys).toContain(`POST ${INTERFACE_TEMPLATE}/effectiveRouteTable`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_interfaces_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(NIC_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_list_all");
    if (!tool) {
      throw new Error("network_interfaces_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NIC_LIST));
  });

  test("network_interfaces_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_interfaces_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_interfaces_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_interfaces_create_or_update forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_interfaces_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC_NAME,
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

  test("network_interfaces_delete serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_delete");
    if (!tool) {
      throw new Error("network_interfaces_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("ip configuration get tool returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(IP_CONFIG)).fetch }));
    const ok = await server.callTool("network_interface_ip_configurations_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkInterfaceName: NIC_NAME,
      ipConfigurationName: "ipconfig1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(IP_CONFIG));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
