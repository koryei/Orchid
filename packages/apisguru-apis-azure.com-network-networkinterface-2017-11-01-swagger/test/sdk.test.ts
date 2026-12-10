import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkInterfacesClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  IPConfigurationsGetInput,
  MCP_TOOLS,
  NetworkInterfacesCreateOrUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const NETWORK_INTERFACE = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic",
  location: "eastus",
  name: "test-nic",
  type: "Microsoft.Network/networkInterfaces",
  properties: {
    dnsSettings: { dnsServers: [], appliedDnsServers: [] },
    enableAcceleratedNetworking: true,
    enableIPForwarding: false,
    macAddress: "00-0D-3A-1B-C7-21",
    primary: true,
    provisioningState: "Succeeded",
  },
};

const IP_CONFIGURATION = {
  id: "/subscriptions/subid/resourceGroups/testrg/providers/Microsoft.Network/networkInterfaces/mynic/ipConfigurations/ipconfig1",
  name: "ipconfig1",
  properties: {
    primary: true,
    privateIPAddress: "10.0.1.4",
    privateIPAddressVersion: "IPv4",
    privateIPAllocationMethod: "Dynamic",
    provisioningState: "Succeeded",
  },
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 network interface operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const nic =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}";
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces"
      )
    ).toBe(true);
    expect(keys.has(`DELETE ${nic}`)).toBe(true);
    expect(keys.has(`GET ${nic}`)).toBe(true);
    expect(keys.has(`PATCH ${nic}`)).toBe(true);
    expect(keys.has(`PUT ${nic}`)).toBe(true);
    expect(keys.has(`POST ${nic}/effectiveNetworkSecurityGroups`)).toBe(true);
    expect(keys.has(`POST ${nic}/effectiveRouteTable`)).toBe(true);
    expect(keys.has(`GET ${nic}/ipConfigurations`)).toBe(true);
    expect(keys.has(`GET ${nic}/ipConfigurations/{ipConfigurationName}`)).toBe(true);
    expect(keys.has(`GET ${nic}/loadBalancers`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("network_interfaces_get_effective_route_table")?.operationId).toBe(
      "NetworkInterfaces_GetEffectiveRouteTable"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Network/networkInterfaces");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and empty values", () => {
    expect(sanitizePathParam("rg1")).toBe("rg1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkInterfacesClient", () => {
  test("listAllNetworkInterfaces calls the subscription-wide endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [NETWORK_INTERFACE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllNetworkInterfaces({ subscriptionId: "subid" });

    expect(result?.value?.[0]?.name).toBe("test-nic");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkInterfaces");
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
  });

  test("listNetworkInterfaces scopes to a resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [NETWORK_INTERFACE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listNetworkInterfaces({ subscriptionId: "subid", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces"
    );
  });

  test("getNetworkInterface forwards $expand and returns the resource", async () => {
    const mock = makeFetch([jsonResponse(NETWORK_INTERFACE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getNetworkInterface({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      expand: "ipConfigurations",
    });

    expect(result?.properties?.macAddress).toBe("00-0D-3A-1B-C7-21");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic"
    );
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("deleteNetworkInterface accepts 202 and 204", async () => {
    const mock = makeFetch([emptyResponse(202), emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteNetworkInterface({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
    });
    await client.deleteNetworkInterface({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
    });

    expect(mock.calls.length).toBe(2);
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("createOrUpdateNetworkInterface PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(NETWORK_INTERFACE, 201)]);
    const client = new NetworkInterfacesClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.createOrUpdateNetworkInterface({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      body: { location: "eastus", properties: { enableIPForwarding: false } },
    });

    expect(result?.name).toBe("test-nic");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify({ location: "eastus", properties: { enableIPForwarding: false } }));
    expect(call?.url).toStartWith("https://example.test/subscriptions/subid/");
  });

  test("updateNetworkInterfaceTags PATCHes a tags object", async () => {
    const mock = makeFetch([jsonResponse({ ...NETWORK_INTERFACE, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateNetworkInterfaceTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      body: { tags: { tag1: "value1" } },
    });

    expect(result?.tags?.tag1).toBe("value1");
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("listEffectiveNetworkSecurityGroups POSTs and returns the group list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ effectiveSecurityRules: [{ name: "rule1" }] }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listEffectiveNetworkSecurityGroups({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "nic1",
    });

    expect(result?.value?.[0]?.effectiveSecurityRules?.[0]?.name).toBe("rule1");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic1/effectiveNetworkSecurityGroups"
    );
  });

  test("getEffectiveRouteTable POSTs and returns the route list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ nextHopType: "Internet", source: "Default" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEffectiveRouteTable({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "nic1",
    });

    expect(result?.value?.[0]?.nextHopType).toBe("Internet");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic1/effectiveRouteTable"
    );
  });

  test("listIPConfigurations and getIPConfiguration hit the right paths", async () => {
    const mock = makeFetch([jsonResponse({ value: [IP_CONFIGURATION] }), jsonResponse(IP_CONFIGURATION)]);
    const client = createClient({ fetch: mock.fetch });
    const list = await client.listIPConfigurations({
      subscriptionId: "subid",
      resourceGroupName: "testrg",
      networkInterfaceName: "mynic",
    });
    const single = await client.getIPConfiguration({
      subscriptionId: "subid",
      resourceGroupName: "testrg",
      networkInterfaceName: "mynic",
      ipConfigurationName: "ipconfig1",
    });

    expect(list?.value?.[0]?.name).toBe("ipconfig1");
    expect(single?.properties?.privateIPAddress).toBe("10.0.1.4");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/testrg/providers/Microsoft.Network/networkInterfaces/mynic/ipConfigurations/ipconfig1"
    );
  });

  test("listLoadBalancers returns the load balancer list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "lbname1", location: "westus" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listLoadBalancers({
      subscriptionId: "subid",
      resourceGroupName: "testrg",
      networkInterfaceName: "nic1",
    });

    expect(result?.value?.[0]?.name).toBe("lbname1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/testrg/providers/Microsoft.Network/networkInterfaces/nic1/loadBalancers"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [NETWORK_INTERFACE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAllNetworkInterfaces({ subscriptionId: "subid" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAllNetworkInterfaces({ subscriptionId: "subid" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getNetworkInterface({ subscriptionId: "s", resourceGroupName: "rg", networkInterfaceName: "nic" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAllNetworkInterfaces({ subscriptionId: "subid" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllNetworkInterfaces({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllNetworkInterfaces({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllNetworkInterfaces({ subscriptionId: "subid" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("network_interfaces_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(NETWORK_INTERFACE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interfaces_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      expand: "ipConfigurations",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("network_interfaces_create_or_update handler sends the network interface body", async () => {
    const mock = makeFetch([jsonResponse(NETWORK_INTERFACE, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interfaces_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      body: { location: "eastus", properties: { enableIPForwarding: true } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("enableIPForwarding");
  });

  test("network_interfaces_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interfaces_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("network_interface_ip_configurations_get handler returns the configuration", async () => {
    const mock = makeFetch([jsonResponse(IP_CONFIGURATION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_ip_configurations_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "testrg",
      networkInterfaceName: "mynic",
      ipConfigurationName: "ipconfig1",
    });
    expect(result).toEqual(IP_CONFIGURATION);
  });

  test("network_interfaces_list_all handler returns the interface list", async () => {
    const mock = makeFetch([jsonResponse({ value: [NETWORK_INTERFACE] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interfaces_list_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "subid" });
    expect(result).toEqual({ value: [NETWORK_INTERFACE] });
  });

  test("network_interface_load_balancers_list handler returns the load balancer list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "lbname1" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_load_balancers_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "testrg",
      networkInterfaceName: "nic1",
    });
    expect(result).toEqual({ value: [{ name: "lbname1" }] });
  });
});

describe("Zod schemas", () => {
  test("IPConfigurationsGetInput rejects unknown properties and empty names", () => {
    expect(
      IPConfigurationsGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "nic",
        ipConfigurationName: "ipconfig1",
        unexpected: true,
      }).success
    ).toBe(false);
    expect(
      IPConfigurationsGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "nic",
        ipConfigurationName: "",
      }).success
    ).toBe(false);
  });

  test("NetworkInterfacesCreateOrUpdateInput requires the body", () => {
    expect(
      NetworkInterfacesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "nic",
      }).success
    ).toBe(false);
    expect(
      NetworkInterfacesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "nic",
        body: { location: "eastus" },
      }).success
    ).toBe(true);
  });
});
