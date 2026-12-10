import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkInterfaceClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  NetworkInterfaceIpConfigurationsGetInput,
  NetworkInterfacesCreateOrUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

const NIC = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic",
  location: "eastus",
  name: "test-nic",
  type: "Microsoft.Network/networkInterfaces",
  properties: {
    macAddress: "00-0D-3A-1B-C7-21",
    primary: true,
    provisioningState: "Succeeded",
    ipConfigurations: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic/ipConfigurations/ipconfig1",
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 11 networkInterface operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(11);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/loadBalancers"
      )
    ).toBe(true);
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
    expect(findTool("network_interfaces_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and empty values", () => {
    expect(sanitizePathParam("test-nic")).toBe("test-nic");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("back\\slash")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("NetworkInterfaceClient", () => {
  test("listAllNetworkInterfaces calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllNetworkInterfaces({ subscriptionId: "subid" });

    expect(result?.value?.[0]?.name).toBe("test-nic");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkInterfaces");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01");
  });

  test("listNetworkInterfaces scopes the request to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listNetworkInterfaces({ subscriptionId: "subid", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces"
    );
  });

  test("getNetworkInterface forwards $expand", async () => {
    const mock = makeFetch([jsonResponse(NIC)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getNetworkInterface({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      expand: "ipConfigurations",
    });

    expect(result?.properties?.primary).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/test-nic"
    );
  });

  test("createOrUpdateNetworkInterface PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(NIC, 201)]);
    const client = createClient({ fetch: mock.fetch });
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
  });

  test("updateNetworkInterfaceTags PATCHes the tags object", async () => {
    const mock = makeFetch([jsonResponse({ ...NIC, tags: { tag1: "value1" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateNetworkInterfaceTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      body: { tags: { tag1: "value1" } },
    });

    expect(result?.tags?.tag1).toBe("value1");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { tag1: "value1" } }));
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

    expect(mock.calls.map((call) => call.method)).toEqual(["DELETE", "DELETE"]);
  });

  test("listEffectiveNetworkSecurityGroups POSTs and returns security groups", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ networkSecurityGroup: { id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/test-nsg" } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listEffectiveNetworkSecurityGroups({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "nic1",
    });

    expect(result?.value?.[0]?.networkSecurityGroup?.id).toContain("test-nsg");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic1/effectiveNetworkSecurityGroups"
    );
  });

  test("getEffectiveRouteTable POSTs and returns routes", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ nextHopType: "VnetLocal", state: "Active" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getEffectiveRouteTable({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "nic1",
    });

    expect(result?.value?.[0]?.nextHopType).toBe("VnetLocal");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkInterfaces/nic1/effectiveRouteTable"
    );
  });

  test("listIpConfigurations and getIpConfiguration hit the ipConfigurations paths", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC.properties.ipConfigurations[0]] }), jsonResponse(NIC.properties.ipConfigurations[0])]);
    const client = new NetworkInterfaceClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const list = await client.listIpConfigurations({
      subscriptionId: "subid",
      resourceGroupName: "testrg",
      networkInterfaceName: "nic1",
    });
    const single = await client.getIpConfiguration({
      subscriptionId: "subid",
      resourceGroupName: "testrg",
      networkInterfaceName: "mynic",
      ipConfigurationName: "ipconfig1",
    });

    expect(list?.value?.[0]?.name).toBe("ipconfig1");
    expect(single?.properties?.privateIPAddress).toBe("172.20.2.4");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/subid/resourceGroups/testrg/");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/testrg/providers/Microsoft.Network/networkInterfaces/mynic/ipConfigurations/ipconfig1"
    );
  });

  test("listLoadBalancers returns the load balancer list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ id: "/subscriptions/subid/resourceGroups/testrg/providers/Microsoft.Network/loadBalancers/lbname1", name: "lbname1" }] })]);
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
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse({ value: [NIC] })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAllNetworkInterfaces({ subscriptionId: "subid" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 up to maxRetries and then throws ApiError", async () => {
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
      client.getNetworkInterface({ subscriptionId: "subid", resourceGroupName: "rg1", networkInterfaceName: "nope" })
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

    await expect(client.listAllNetworkInterfaces({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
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

    await expect(client.listAllNetworkInterfaces({ subscriptionId: "subid" })).rejects.toThrow("Unsupported protocol");
  });

  test("attaches the authorization header from getAuthHeader", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, getAuthHeader: () => "Bearer token-value" });
    await client.listAllNetworkInterfaces({ subscriptionId: "subid" });

    expect(mock.calls[0]?.authorization).toBe("Bearer token-value");
  });
});

describe("MCP tool handlers", () => {
  test("network_interfaces_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(NIC)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interfaces_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual(NIC);
    expect(mock.calls.length).toBe(1);
  });

  test("network_interfaces_create_or_update handler sends the body", async () => {
    const mock = makeFetch([jsonResponse(NIC, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interfaces_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "test-nic",
      body: { location: "eastus" },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("eastus");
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

  test("network_interface_ip_configurations_list handler returns configurations", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC.properties.ipConfigurations[0]] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interface_ip_configurations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkInterfaceName: "nic1",
    });
    expect(result).toBeDefined();
  });

  test("network_interfaces_list_all handler returns the interface list", async () => {
    const mock = makeFetch([jsonResponse({ value: [NIC] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "network_interfaces_list_all");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "subid" });
    expect(result).toEqual({ value: [NIC] });
  });
});

describe("Zod schemas", () => {
  test("NetworkInterfacesCreateOrUpdateInput rejects unknown properties", () => {
    expect(
      NetworkInterfacesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "n",
        body: {},
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("NetworkInterfacesCreateOrUpdateInput requires the body", () => {
    expect(
      NetworkInterfacesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "n",
      }).success
    ).toBe(false);
  });

  test("NetworkInterfaceIpConfigurationsGetInput requires the ip configuration name", () => {
    expect(
      NetworkInterfaceIpConfigurationsGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "n",
      }).success
    ).toBe(false);
    expect(
      NetworkInterfaceIpConfigurationsGetInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        networkInterfaceName: "n",
        ipConfigurationName: "ipconfig1",
      }).success
    ).toBe(true);
  });
});
