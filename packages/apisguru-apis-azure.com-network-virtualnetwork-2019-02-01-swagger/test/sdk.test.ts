import { describe, expect, test } from "bun:test";
import { AzureApiError, AzureNetworkClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import type { AzureNetworkClientOptions } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/** Stateful mock HTTP transport: records every call and replays a scripted sequence of responses. */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: Partial<AzureNetworkClientOptions> = {}
): AzureNetworkClient {
  return new AzureNetworkClient({
    baseUrl: "https://management.azure.com",
    subscriptionId: "sub-1",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: 0,
    sleep: async () => {},
    ...extra,
  });
}

describe("AzureNetworkClient", () => {
  test("listAllVirtualNetworks issues a bearer-authenticated GET with api-version", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "vnet1" }] }));
    const client = makeClient(fetch);
    const result = await client.listAllVirtualNetworks();
    expect(result.value).toEqual([{ name: "vnet1" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworks?api-version=2019-02-01"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getVirtualNetwork interpolates path parameters and keeps $expand literal", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "test-vnet", location: "westus" }));
    const client = makeClient(fetch);
    const vnet = await client.getVirtualNetwork("rg1", "test-vnet", { expand: "subnets" });
    expect(vnet.name).toBe("test-vnet");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet?api-version=2019-02-01&$expand=subnets"
    );
  });

  test("createOrUpdateVirtualNetwork sends a JSON body on PUT and returns the resource", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "test-vnet", id: "/vnet/1" }));
    const client = makeClient(fetch);
    const body = { location: "eastus", properties: { addressSpace: { addressPrefixes: ["10.0.0.0/16"] } } };
    const created = await client.createOrUpdateVirtualNetwork("rg1", "test-vnet", body);
    expect(created.id).toBe("/vnet/1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("updateVirtualNetworkTags forwards tags via PATCH", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "test-vnet", tags: { tag1: "v1" } }));
    const client = makeClient(fetch);
    const updated = await client.updateVirtualNetworkTags("rg1", "test-vnet", { tags: { tag1: "v1" } });
    expect(updated.tags).toEqual({ tag1: "v1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.url).toContain("/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/test-vnet");
  });

  test("deleteVirtualNetwork accepts 202 and polls azure-asyncoperation when enabled", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? new Response(null, {
            status: 202,
            headers: { "azure-asyncoperation": "https://management.azure.com/providers/operations/op-1" },
          })
        : jsonResponse(200, { status: "Succeeded" })
    );
    const client = makeClient(fetch, { pollLongRunningOperations: true, maxPollAttempts: 3 });
    const result: unknown = await client.deleteVirtualNetwork("rg1", "test-vnet");
    expect(result).toEqual({ status: "Succeeded" });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.url).toBe("https://management.azure.com/providers/operations/op-1");
  });

  test("prepareNetworkPolicies posts the intent policy body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    const body = { serviceName: "Microsoft.Sql", resourceGroupName: "rg1" };
    await expect(client.prepareNetworkPolicies("rg1", "test-vnet", "subnet1", body)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toContain("/subnets/subnet1/PrepareNetworkPolicies?api-version=2019-02-01");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("checkIpAddressAvailability forwards the ipAddress query parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { available: false, availableIPAddresses: ["10.0.1.5"] })
    );
    const client = makeClient(fetch);
    const result = await client.checkIpAddressAvailability("rg1", "test-vnet", "10.0.1.4");
    expect(result.available).toBe(false);
    expect(calls[0]?.url).toContain("CheckIPAddressAvailability?api-version=2019-02-01&ipAddress=10.0.1.4");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { code: "Unavailable" } }) : jsonResponse(200, { value: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listSubnets("rg1", "test-vnet");
    expect(result.value).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AzureApiError carrying status, body and error code", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: "ResourceNotFound", message: "The Resource was not found." } })
    );
    const client = makeClient(fetch);
    const caught = await client.getVirtualNetwork("rg1", "missing").catch((err: unknown) => err);
    expect(caught instanceof AzureApiError).toBe(true);
    const apiError = caught as AzureApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.code).toBe("ResourceNotFound");
  });

  test("refreshes the bearer token through getToken for every request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, {}));
    let counter = 0;
    const client = new AzureNetworkClient({
      subscriptionId: "sub-1",
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listAllVirtualNetworks();
    await client.listAllVirtualNetworks();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts the request when the per-attempt timeout elapses", async () => {
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = makeClient(hangingFetch as typeof globalThis.fetch, { timeoutMs: 5, maxRetries: 0 });
    await expect(client.listAllVirtualNetworks()).rejects.toThrow();
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl(
      "https://management.azure.com",
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}",
      { subscriptionId: "sub 1", resourceGroupName: "rg-1" },
      { "api-version": "2019-02-01", $expand: "subnets", missing: undefined }
    );
    expect(url).toBe(
      "https://management.azure.com/subscriptions/sub%201/resourceGroups/rg-1?api-version=2019-02-01&$expand=subnets"
    );
  });

  test("rejects path traversal attempts", () => {
    expect(() =>
      buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}", { subscriptionId: "..%2fadmin" })
    ).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/subscriptions")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://management.azure.com", "/subscriptions/{subscriptionId}/providers")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_subnets handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { value: [{ name: "subnet1" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_subnets", { resourceGroupName: "rg1", virtualNetworkName: "vnet1" }, client);
    expect(result).toEqual({ value: [{ name: "subnet1" }] });
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.Network/virtualNetworks/vnet1/subnets?api-version=2019-02-01"
    );
  });

  test("create_or_update_subnet handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(201, { name: "subnet1" }));
    const client = makeClient(fetch);
    const body = { properties: { addressPrefix: "10.0.0.0/24" } };
    const result = await callMcpTool(
      "create_or_update_subnet",
      { resourceGroupName: "rg1", virtualNetworkName: "vnet1", subnetName: "subnet1", body },
      client
    );
    expect(result).toEqual({ name: "subnet1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("get_virtual_network_peering interpolates every path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "peer" }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "get_virtual_network_peering",
      { resourceGroupName: "peerTest", virtualNetworkName: "vnet1", virtualNetworkPeeringName: "peer" },
      client
    );
    expect(result).toEqual({ name: "peer" });
    expect(calls[0]?.url).toBe(
      "https://management.azure.com/subscriptions/sub-1/resourceGroups/peerTest/providers/Microsoft.Network/virtualNetworks/vnet1/virtualNetworkPeerings/peer?api-version=2019-02-01"
    );
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("list_subnets");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ resourceGroupName: "rg1" }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceGroupName: "rg1", virtualNetworkName: "vnet1", extra: true }).success
    ).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceGroupName: "rg1", virtualNetworkName: "vnet1" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});
