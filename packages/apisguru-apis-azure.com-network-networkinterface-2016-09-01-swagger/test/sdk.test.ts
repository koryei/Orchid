import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkInterfacesClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkInterface,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "rg1";
const NIC_NAME = "nic1";
const COLLECTION = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkInterfaces`;
const ITEM = `${COLLECTION}/${NIC_NAME}`;

const sampleNic: NetworkInterface = {
  id: ITEM,
  location: "eastus",
  name: NIC_NAME,
  properties: {
    macAddress: "00-00-00-00-00-00",
    primary: true,
    ipConfigurations: [{ name: "ipconfig1", properties: { privateIPAllocationMethod: "Dynamic" } }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const expected = [
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveNetworkSecurityGroups",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable",
    ];
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()).toEqual(expected.sort());
    expect(SDK_ENDPOINTS).toHaveLength(7);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkInterfacesClient", () => {
  test("listAll targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleNic], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkInterfacesClient({ fetch, token: "secret-token" });
    const result = await client.listAll(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/networkInterfaces`);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("list scopes the call to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.list(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(COLLECTION);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
  });

  test("get forwards $expand and returns the network interface", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleNic));
    const client = createClient({ fetch });
    const nic = await client.get(SUBSCRIPTION, RESOURCE_GROUP, NIC_NAME, { expand: "ipConfigurations" });
    expect(nic).toEqual(sampleNic);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(ITEM);
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("createOrUpdate sends a JSON body and remove resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleNic, 201) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const created = await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, NIC_NAME, sampleNic);
    expect(created).toEqual(sampleNic);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleNic);

    await expect(client.remove(SUBSCRIPTION, RESOURCE_GROUP, NIC_NAME)).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("effective network security groups and route table are POST calls", async () => {
    const securityGroups = { value: [{ effectiveSecurityRules: [{ name: "rule", priority: 100 }] }] };
    const routes = { value: [{ name: "route", nextHopType: "Internet" }] };
    const { fetch, calls } = mockFetch((_url, _init, call) => json(call === 1 ? securityGroups : routes));
    const client = createClient({ fetch });
    await expect(
      client.listEffectiveNetworkSecurityGroups(SUBSCRIPTION, RESOURCE_GROUP, NIC_NAME)
    ).resolves.toEqual(securityGroups);
    await expect(client.getEffectiveRouteTable(SUBSCRIPTION, RESOURCE_GROUP, NIC_NAME)).resolves.toEqual(routes);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${ITEM}/effectiveNetworkSecurityGroups`);
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${ITEM}/effectiveRouteTable`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [sampleNic] })
    );
    const client = new NetworkInterfacesClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const listed = await client.listAll(SUBSCRIPTION);
    expect(listed.value).toEqual([sampleNic]);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkInterfacesClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAll(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new NetworkInterfacesClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkInterfacesClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAll(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkInterfacesClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    expect(MCP_TOOLS).toHaveLength(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_interfaces_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: NIC_NAME }] }));
    const tools = createMcpTools(new NetworkInterfacesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_interfaces_list_all");
    if (!tool) {
      throw new Error("network_interfaces_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"nic1\"}]}");
  });

  test("network_interfaces_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkInterfacesClient({ fetch }));
    const invalid = await server.callTool("network_interfaces_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("network_interfaces_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkInterfaceName: NIC_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("network_interfaces_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleNic));
    const server = createMcpServer(new NetworkInterfacesClient({ fetch }));
    const result = await server.callTool("network_interfaces_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      networkInterfaceName: NIC_NAME,
      body: { location: "eastus" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
