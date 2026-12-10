import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkManagementClient,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  CreateOrUpdateInput,
  GetInput,
  ListInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const NIC = {
  name: "nic-1",
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/networkInterfaces/nic-1",
  location: "westus",
  etag: "W/\"etag\"",
  properties: {
    provisioningState: "Succeeded",
    macAddress: "00-11-22-33-44-55",
    primary: true,
    enableIPForwarding: false,
    ipConfigurations: [
      {
        id: "ipconfig-1",
        name: "primary",
        properties: {
          privateIPAddress: "10.0.0.4",
          privateIPAllocationMethod: "Dynamic",
          primary: true,
          subnet: { id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/virtualNetworks/vn/subnets/s1" },
        },
      },
    ],
  },
};

const NIC_LIST = { value: [NIC], nextLink: "https://management.azure.com/next" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status = 204): Response {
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
  test("SDK_ENDPOINTS covers all 7 spec operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkInterfaces"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkInterfaces/{networkInterfaceName}/effectiveRouteTable"
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId).toStartWith("NetworkInterfaces_");
    }
  });

  test("MCP_TOOLS mirrors every SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(7);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("networkInterfaces_get")?.method).toBe("GET");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("NetworkManagementClient", () => {
  test("listAll builds the subscription path with api-version", async () => {
    const mock = makeFetch([jsonResponse(NIC_LIST)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub" });
    const result = await client.listAll();

    expect(result.value?.[0]?.name).toBe("nic-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/networkInterfaces");
    expect(url.searchParams.get("api-version")).toBe("2017-03-01");
  });

  test("list interpolates and encodes the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub" });
    await client.list({ resourceGroupName: "rg one" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Network/networkInterfaces"
    );
  });

  test("get forwards the $expand query parameter", async () => {
    const mock = makeFetch([jsonResponse(NIC)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub" });
    const result = await client.get({
      resourceGroupName: "rg",
      networkInterfaceName: "nic-1",
      expand: "ipConfigurations",
    });

    expect(result.properties?.macAddress).toBe("00-11-22-33-44-55");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/networkInterfaces/nic-1"
    );
    expect(url.searchParams.get("$expand")).toBe("ipConfigurations");
  });

  test("createOrUpdate sends a JSON PUT body and auth header", async () => {
    const mock = makeFetch([jsonResponse(NIC, 201)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub", token: "tok" });
    const result = await client.createOrUpdate({
      resourceGroupName: "rg",
      networkInterfaceName: "nic-1",
      body: { location: "westus" },
    });

    expect(result.name).toBe("nic-1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("delete resolves on an empty 204 response", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub" });
    const result = await client.delete({ resourceGroupName: "rg", networkInterfaceName: "nic-1" });

    expect(result).toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listEffectiveNetworkSecurityGroups posts to the effective NSG path", async () => {
    const mock = makeFetch([
      jsonResponse({
        value: [
          {
            networkSecurityGroup: { id: "nsg-1" },
            association: { subnet: { id: "subnet-1" } },
            effectiveSecurityRules: [{ name: "allow-ssh", access: "Allow", priority: 100 }],
          },
        ],
      }),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub" });
    const result = await client.listEffectiveNetworkSecurityGroups({
      resourceGroupName: "rg",
      networkInterfaceName: "nic-1",
    });

    expect(result.value?.[0]?.effectiveSecurityRules?.[0]?.access).toBe("Allow");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.pathname.endsWith("/effectiveNetworkSecurityGroups")).toBe(true);
  });

  test("getEffectiveRouteTable returns the effective routes", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "default", nextHopType: "Internet", source: "Default" }] }),
    ]);
    const client = new NetworkManagementClient({ fetch: mock.fetch, subscriptionId: "sub" });
    const result = await client.getEffectiveRouteTable({
      resourceGroupName: "rg",
      networkInterfaceName: "nic-1",
    });

    expect(result.value?.[0]?.nextHopType).toBe("Internet");
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/effectiveRouteTable")).toBe(true);
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(NIC),
    ]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub", baseDelayMs: 1 });
    const result = await client.get({ resourceGroupName: "rg", networkInterfaceName: "nic-1" });

    expect(result.name).toBe("nic-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(NIC),
    ]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: "sub",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.get({ resourceGroupName: "rg", networkInterfaceName: "nic-1" });

    expect(result.name).toBe("nic-1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub", baseDelayMs: 1 });

    await expect(client.get({ resourceGroupName: "rg", networkInterfaceName: "nic-1" })).rejects.toBeInstanceOf(
      ApiError
    );
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub", baseDelayMs: 1 });

    await expect(client.listAll()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(NIC_LIST)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAll()).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("blocks CRLF injection in configured headers", async () => {
    const mock = makeFetch([jsonResponse(NIC_LIST)]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: "sub",
      headers: { "x-trace": "ok\r\nInjected: 1" },
    });

    await expect(client.listAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP tool handlers", () => {
  test("networkInterfaces_listAll handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(NIC_LIST)]);
    const tool = createTools({ fetch: mock.fetch, subscriptionId: "sub" }).find(
      (entry) => entry.name === "networkInterfaces_listAll"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({ subscriptionId: "sub" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(JSON.stringify(result)).toContain("nic-1");
  });

  test("networkInterfaces_createOrUpdate handler forwards the body", async () => {
    const mock = makeFetch([jsonResponse(NIC, 200)]);
    const tool = createTools({ fetch: mock.fetch, subscriptionId: "sub" }).find(
      (entry) => entry.name === "networkInterfaces_createOrUpdate"
    );
    expect(tool).toBeDefined();
    if (!tool) return;

    const parsed = tool.inputSchema.safeParse({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkInterfaceName: "nic-1",
      body: { location: "westus", tags: { env: "test" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(JSON.stringify(result)).toContain("nic-1");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      tags: { env: "test" },
    });
  });

  test("schemas reject empty required values", () => {
    expect(ListInput.safeParse({ resourceGroupName: "" }).success).toBe(false);
    expect(GetInput.safeParse({ resourceGroupName: "rg", networkInterfaceName: "" }).success).toBe(false);
    expect(CreateOrUpdateInput.safeParse({ resourceGroupName: "rg", networkInterfaceName: "n" }).success).toBe(
      false
    );
  });

  test("schemas reject unknown properties", () => {
    expect(ListInput.safeParse({ resourceGroupName: "rg", unexpected: true }).success).toBe(false);
    expect(GetInput.safeParse({ resourceGroupName: "rg", networkInterfaceName: "n", bogus: 1 }).success).toBe(
      false
    );
  });
});
