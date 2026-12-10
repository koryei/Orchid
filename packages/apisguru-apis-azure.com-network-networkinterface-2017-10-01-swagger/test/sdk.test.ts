import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkClient,
  SDK_ENDPOINTS,
  createClient,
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

const SUB = "subid";
const RG = "rg1";
const NIC = "test-nic";
const NIC_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkInterfaces/${NIC}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/ipConfigurations/{ipConfigurationName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/loadBalancers",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkClient", () => {
  test("lists all network interfaces in a subscription with api-version", async () => {
    const payload = { value: [{ name: NIC, location: "eastus" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkClient({ fetch, subscriptionId: SUB });
    const result = await client.networkInterfacesListAll();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkInterfaces`);
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lists network interfaces in a resource group and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.networkInterfacesList({ resourceGroupName: "rg with space" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.Network/networkInterfaces`
    );
  });

  test("gets one network interface with $expand and bearer authorization", async () => {
    const nic = { name: NIC, id: NIC_PATH };
    const { fetch, calls } = mockFetch(() => json(nic));
    const client = new NetworkClient({ fetch, subscriptionId: SUB, bearerToken: "token-value" });
    const result = await client.networkInterfacesGet({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
      expand: "networkSecurityGroup",
    });
    expect(result).toEqual(nic);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(NIC_PATH);
    expect(url.searchParams.get("$expand")).toBe("networkSecurityGroup");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("creates or updates a network interface with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NIC }, 201));
    const client = new NetworkClient({ fetch, subscriptionId: SUB });
    const body = { location: "eastus", properties: { enableIPForwarding: true } };
    const result = await client.networkInterfacesCreateOrUpdate({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
      body,
    });
    expect(result).toEqual({ name: NIC });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("patches network interface tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NIC, tags: { tag1: "value1" } }));
    const client = new NetworkClient({ fetch, subscriptionId: SUB });
    const result = await client.networkInterfacesUpdateTags({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
      body: { tags: { tag1: "value1" } },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deletes a network interface and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NetworkClient({ fetch, subscriptionId: SUB });
    await expect(
      client.networkInterfacesDelete({ resourceGroupName: RG, networkInterfaceName: NIC })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("posts to effectiveNetworkSecurityGroups and effectiveRouteTable", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/effectiveRouteTable")
        ? json({ value: [{ nextHopType: "Internet", state: "Active" }] })
        : json({ value: [{ tagMap: { Internet: ["0.0.0.0/0"] } }] })
    );
    const client = new NetworkClient({ fetch, subscriptionId: SUB });
    const nsg = await client.networkInterfacesListEffectiveNetworkSecurityGroups({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    const routes = await client.networkInterfacesGetEffectiveRouteTable({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    expect(nsg.value?.[0]?.tagMap?.Internet).toEqual(["0.0.0.0/0"]);
    expect(routes.value?.[0]?.nextHopType).toBe("Internet");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("lists and gets ip configurations, and lists load balancers", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ipConfigurations/ipconfig1")
        ? json({ name: "ipconfig1", properties: { primary: true } })
        : url.pathname.endsWith("/ipConfigurations")
          ? json({ value: [{ name: "ipconfig1" }] })
          : json({ value: [{ name: "lbname1" }] })
    );
    const client = new NetworkClient({ fetch, subscriptionId: SUB });
    const list = await client.networkInterfaceIpConfigurationsList({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    const single = await client.networkInterfaceIpConfigurationsGet({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
      ipConfigurationName: "ipconfig1",
    });
    const lbs = await client.networkInterfaceLoadBalancersList({
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    expect(list.value?.[0]?.name).toBe("ipconfig1");
    expect(single.properties?.primary).toBe(true);
    expect(lbs.value?.[0]?.name).toBe("lbname1");
    expect(calls).toHaveLength(3);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new NetworkClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkInterfacesListAll()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NetworkClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkInterfacesListAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NetworkClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.networkInterfacesListAll()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.networkInterfacesListAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.networkInterfacesListAll({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("requires a subscription id and rejects non-http base URLs", async () => {
    const client = new NetworkClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.networkInterfacesListAll()).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
    expect(() => new NetworkClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection at request time", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new NetworkClient({ fetch, subscriptionId: SUB, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.networkInterfacesListAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(new Set(toolKeys).size).toBe(toolKeys.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_interfaces_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NIC }] }));
    const tools = createMcpTools(new NetworkClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_list");
    if (!tool) {
      throw new Error("network_interfaces_list tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: NIC }] });
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new NetworkClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("network_interface_ip_configurations_get", {
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_interfaces_get", {
      resourceGroupName: RG,
      networkInterfaceName: NIC,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update tool forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NIC }, 200));
    const server = createMcpServer(new NetworkClient({ fetch, subscriptionId: SUB }));
    const created = await server.callTool("network_interfaces_create_or_update", {
      resourceGroupName: RG,
      networkInterfaceName: NIC,
      body: { location: "eastus", tags: { env: "test" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "eastus",
      tags: { env: "test" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
