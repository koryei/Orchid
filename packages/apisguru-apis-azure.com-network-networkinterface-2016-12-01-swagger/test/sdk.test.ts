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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const NIC: NetworkInterface = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/networkInterfaces/nic1",
  name: "nic1",
  location: "westus",
  type: "Microsoft.Network/networkInterfaces",
  tags: { env: "test" },
  properties: {
    macAddress: "00-0D-3A-1B-2C-3D",
    primary: true,
    provisioningState: "Succeeded",
    ipConfigurations: [
      {
        name: "ipconfig1",
        properties: { primary: true, privateIPAddress: "10.0.0.4", privateIPAllocationMethod: "Dynamic" },
      },
    ],
  },
};

const LIST_RESULT: NetworkInterfaceListResult = {
  value: [NIC],
  nextLink: "https://management.azure.com/subscriptions/sub/providers/Microsoft.Network/networkInterfaces?page=2",
};

const NSG_RESULT: EffectiveNetworkSecurityGroupListResult = {
  value: [{ effectiveSecurityRules: [{ access: "Allow", priority: 100, direction: "Inbound" }] }],
};

const ROUTE_RESULT: EffectiveRouteListResult = {
  value: [{ addressPrefix: ["10.0.0.0/16"], nextHopType: "VnetLocal", state: "Active" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkInterfacesListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesListAll({ subscriptionId: "sub" });
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/networkInterfaces");
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkInterfacesList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = createClient({ fetch });
    const result = await client.networkInterfacesList({ subscriptionId: "sub", resourceGroupName: "rg one" });
    expect(result).toEqual(LIST_RESULT);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Network/networkInterfaces"
    );
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
  });

  test("networkInterfacesGet sends GET, $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkInterfacesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkInterfaceName: "nic1",
      expand: "networkSecurityGroup",
    });
    expect(result).toEqual(NIC);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/networkInterfaces/nic1"
    );
    expect(url.searchParams.get("$expand")).toBe("networkSecurityGroup");
  });

  test("networkInterfacesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg", networkInterfaceName: "nic1" },
      NIC
    );
    expect(result.name).toBe("nic1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(NIC);
  });

  test("networkInterfacesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkInterfaceName: "nic1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("effective network security groups POSTs to the sub-resource path", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesListEffectiveNetworkSecurityGroups({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkInterfaceName: "nic1",
    });
    expect(result).toEqual(NSG_RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/networkInterfaces/nic1/effectiveNetworkSecurityGroups"
    );
  });

  test("effective route table POSTs and returns routes", async () => {
    const { fetch, calls } = mockFetch(() => json(ROUTE_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.networkInterfacesGetEffectiveRouteTable({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkInterfaceName: "nic1",
    });
    expect(result).toEqual(ROUTE_RESULT);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/effectiveRouteTable")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkInterfacesListAll({ subscriptionId: "sub" })).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkInterfacesListAll({ subscriptionId: "sub" }).catch((err: unknown) => err);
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
    await expect(client.networkInterfacesListAll({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkInterfacesListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsafe segments and unsupported protocols", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/networkInterfaces")).toThrow(
      "Unsupported protocol"
    );
    const safe = new OrchidClient();
    await expect(safe.networkInterfacesList({ subscriptionId: "", resourceGroupName: "rg" })).rejects.toThrow(
      "Missing required path parameter"
    );
    await expect(
      safe.networkInterfacesGet({ subscriptionId: "sub", resourceGroupName: "../etc", networkInterfaceName: "nic" })
    ).rejects.toThrow("Unsafe path parameter");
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
      client.networkInterfacesListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(7);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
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
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_list_all");
    if (!tool) {
      throw new Error("network_interfaces_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("network_interfaces_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_interfaces_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("network_interfaces_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      networkInterfaceName: "nic",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_interfaces_create_or_update forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(NIC, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_interfaces_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkInterfaceName: "nic1",
      body: { name: "nic1", location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(NIC);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "nic1", location: "westus" });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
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
      resourceGroupName: "rg",
      networkInterfaceName: "nic1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("effective route table tool returns serialized routes", async () => {
    const { fetch } = mockFetch(() => json(ROUTE_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_interfaces_get_effective_route_table", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkInterfaceName: "nic1",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(ROUTE_RESULT));
  });
});
