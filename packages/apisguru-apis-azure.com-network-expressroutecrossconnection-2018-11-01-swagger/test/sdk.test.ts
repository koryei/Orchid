import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ExpressRouteCrossConnectionClient,
  SDK_ENDPOINTS,
  createClient,
  isOperationAccepted,
  type ExpressRouteCrossConnection,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const subscriptionId = "subid";
const resourceGroupName = "CrossConnection-SiliconValley";
const crossConnectionName = "circuit-service-key";
const peeringName = "AzurePrivatePeering";

const crossConnectionBody: ExpressRouteCrossConnection = {
  id: "/subscriptions/subid/resourceGroups/CrossConnection-SiliconValley/providers/Microsoft.Network/expressRouteCrossConnections/circuit-service-key",
  location: "brazilsouth",
  name: "circuit-service-key",
  tags: { tag1: "value1" },
  properties: {
    bandwidthInMbps: 1000,
    peeringLocation: "SiliconValley",
    peerings: [],
    primaryAzurePort: "bvtazureixp01",
    provisioningState: "Enabled",
    sTag: 2,
    secondaryAzurePort: "bvtazureixp01",
    serviceProviderProvisioningState: "NotProvisioned",
  },
  type: "Microsoft.Network/expressRouteCrossConnections",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections/{crossConnectionName}/peerings/{peeringName}/routeTablesSummary/{devicePath}"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("ExpressRouteCrossConnectionClient", () => {
  test("lists cross connections in a subscription with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [crossConnectionBody] }));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.listExpressRouteCrossConnections({ subscriptionId });
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Network/expressRouteCrossConnections"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lists cross connections by resource group and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.listExpressRouteCrossConnectionsByResourceGroup({ subscriptionId, resourceGroupName });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/subid/resourceGroups/${resourceGroupName}/providers/Microsoft.Network/expressRouteCrossConnections`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("gets a cross connection and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(crossConnectionBody));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.getExpressRouteCrossConnection({
      subscriptionId,
      resourceGroupName,
      crossConnectionName: "a b/c",
    });
    expect(result.name).toBe("circuit-service-key");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/expressRouteCrossConnections/a%20b%2Fc")).toBe(true);
    expect(url.pathname).not.toContain(" ");
  });

  test("patches tags with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...crossConnectionBody, tags: { tag1: "value1", tag2: "value2" } })
    );
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const updated = await client.updateExpressRouteCrossConnectionTags(
      { subscriptionId, resourceGroupName, crossConnectionName },
      { tags: { tag2: "value2" } }
    );
    expect(isOperationAccepted(updated)).toBe(false);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag2: "value2" } });
  });

  test("puts a cross connection and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(crossConnectionBody, 200));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.createOrUpdateExpressRouteCrossConnection(
      { subscriptionId, resourceGroupName, crossConnectionName },
      crossConnectionBody
    );
    expect(isOperationAccepted(result)).toBe(false);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ name: "circuit-service-key" });
  });

  test("surfaces 202 Accepted as a long-running operation descriptor", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { Location: "https://management.azure.com/operations/1", "Retry-After": "5" },
        })
    );
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.createOrUpdateExpressRouteCrossConnection(
      { subscriptionId, resourceGroupName, crossConnectionName },
      crossConnectionBody
    );
    expect(isOperationAccepted(result)).toBe(true);
    if (isOperationAccepted(result)) {
      expect(result.status).toBe(202);
      expect(result.location).toBe("https://management.azure.com/operations/1");
      expect(result.retryAfterMs).toBe(5000);
    }
  });

  test("lists peerings of a cross connection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: peeringName }] }));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.listExpressRouteCrossConnectionPeerings({
      subscriptionId,
      resourceGroupName,
      crossConnectionName,
    });
    expect(result.value?.[0]?.name).toBe(peeringName);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/peerings")).toBe(true);
  });

  test("gets a peering by name", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: peeringName, properties: { vlanId: 200 } }));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const peering = await client.getExpressRouteCrossConnectionPeering({
      subscriptionId,
      resourceGroupName,
      crossConnectionName,
      peeringName,
    });
    expect(peering.properties?.vlanId).toBe(200);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith(`/peerings/${peeringName}`)).toBe(true);
  });

  test("creates or updates a peering", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: peeringName }, 201));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.createOrUpdateExpressRouteCrossConnectionPeering(
      { subscriptionId, resourceGroupName, crossConnectionName, peeringName },
      { properties: { vlanId: 200, peeringType: "AzurePrivatePeering" } }
    );
    expect(isOperationAccepted(result)).toBe(false);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("deletes a peering resolving to undefined on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    await expect(
      client.deleteExpressRouteCrossConnectionPeering({
        subscriptionId,
        resourceGroupName,
        crossConnectionName,
        peeringName,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("posts the ARP table request", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ age: 0, interface: "Microsoft", ipAddress: "192.116.14.254", macAddress: "885a.9269.9110" }] })
    );
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    const result = await client.listExpressRouteCrossConnectionArpTable({
      subscriptionId,
      resourceGroupName,
      crossConnectionName,
      peeringName,
      devicePath: "primary",
    });
    expect(isOperationAccepted(result)).toBe(false);
    if (!isOperationAccepted(result)) {
      expect(result.value?.[0]?.macAddress).toBe("885a.9269.9110");
    }
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/arpTables/primary")).toBe(true);
  });

  test("posts the routes table and summary requests", async () => {
    const routes = mockFetch(() => json({ value: [{ network: "10.6.0.0/16", nextHop: "10.6.1.12" }] }));
    const client = new ExpressRouteCrossConnectionClient({ fetch: routes.fetch });
    const routeResult = await client.listExpressRouteCrossConnectionRoutesTable({
      subscriptionId,
      resourceGroupName,
      crossConnectionName,
      peeringName,
      devicePath: "secondary",
    });
    expect(isOperationAccepted(routeResult)).toBe(false);
    expect(new URL(routes.calls[0]?.url ?? "").pathname.endsWith("/routeTables/secondary")).toBe(true);

    const summary = mockFetch(() => json({ value: [{ asn: 65514, neighbor: "10.6.1.112", upDown: "1d14h" }] }));
    const summaryClient = new ExpressRouteCrossConnectionClient({ fetch: summary.fetch });
    const summaryResult = await summaryClient.listExpressRouteCrossConnectionRoutesTableSummary({
      subscriptionId,
      resourceGroupName,
      crossConnectionName,
      peeringName,
      devicePath: "primary",
    });
    expect(isOperationAccepted(summaryResult)).toBe(false);
    if (!isOperationAccepted(summaryResult)) {
      expect(summaryResult.value?.[0]?.asn).toBe(65514);
    }
    expect(new URL(summary.calls[0]?.url ?? "").pathname.endsWith("/routeTablesSummary/primary")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new ExpressRouteCrossConnectionClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listExpressRouteCrossConnections({ subscriptionId })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new ExpressRouteCrossConnectionClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listExpressRouteCrossConnections({ subscriptionId })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new ExpressRouteCrossConnectionClient({ fetch, maxRetries: 3 });
    await expect(client.listExpressRouteCrossConnections({ subscriptionId })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ExpressRouteCrossConnectionClient({ fetch, maxRetries: 0 });
    await expect(client.listExpressRouteCrossConnections({ subscriptionId })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ExpressRouteCrossConnectionClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listExpressRouteCrossConnections({ subscriptionId }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new ExpressRouteCrossConnectionClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/peerings")).toThrow("Unsupported protocol");
  });

  test("rejects missing and unsafe path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(crossConnectionBody));
    const client = new ExpressRouteCrossConnectionClient({ fetch });
    await expect(
      client.getExpressRouteCrossConnection({ subscriptionId, resourceGroupName, crossConnectionName: "" })
    ).rejects.toThrow("Missing required path parameter: crossConnectionName");
    await expect(
      client.getExpressRouteCrossConnection({ subscriptionId, resourceGroupName, crossConnectionName: ".." })
    ).rejects.toThrow("Unsafe path parameter value for crossConnectionName");
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new ExpressRouteCrossConnectionClient({
      fetch,
      headers: { "X-Trace": "ok\r\nInjected: 1" },
    });
    await expect(client.listExpressRouteCrossConnections({ subscriptionId })).rejects.toThrow(
      "Invalid header value for X-Trace"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [crossConnectionBody] }));
    const tools = createMcpTools(new ExpressRouteCrossConnectionClient({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "ExpressRouteCrossConnections_List");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new ExpressRouteCrossConnectionClient({ fetch }));
    const invalid = await server.callTool("express_route_cross_connections_get", { subscriptionId });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("express_route_cross_connections_get", {
      subscriptionId,
      resourceGroupName,
      crossConnectionName,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("peering delete tool calls the DELETE endpoint", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new ExpressRouteCrossConnectionClient({ fetch }));
    const result = await server.callTool("express_route_cross_connection_peerings_delete", {
      subscriptionId,
      resourceGroupName,
      crossConnectionName,
      peeringName,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new ExpressRouteCrossConnectionClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
