import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "20d7082a-0fc7-4468-82bd-542694d5042b";
const RESOURCE_GROUP = "testrg";
const CLUSTER = "vc-subnet1-f769ed71-b3ad-491a-a9d5-26eeceaa6be2";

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

const cluster = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/virtualClusters/${CLUSTER}`,
  location: "westeurope",
  name: CLUSTER,
  properties: { childResources: [], family: "Gen4", subnetId: "subnet-1" },
  type: "Microsoft.Sql/virtualClusters",
};

function makeClient(fetchImpl: FetchLike): OrchidClient {
  return new OrchidClient({ fetch: fetchImpl, subscriptionId: SUBSCRIPTION, accessToken: "token" });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/virtualClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listVirtualClusters hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [cluster] }));
    const client = makeClient(fetch);
    const result = await client.listVirtualClusters();
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Sql/virtualClusters`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("listVirtualClustersByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = makeClient(fetch);
    await client.listVirtualClustersByResourceGroup("rg with space");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.Sql/virtualClusters`
    );
  });

  test("getVirtualCluster returns the decoded cluster", async () => {
    const { fetch, calls } = mockFetch(() => json(cluster));
    const client = makeClient(fetch);
    const result = await client.getVirtualCluster(RESOURCE_GROUP, CLUSTER);
    expect(result).toEqual(cluster);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/virtualClusters/${CLUSTER}`
    );
  });

  test("updateVirtualCluster sends a PATCH body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...cluster, tags: { tagKey1: "TagValue1" } }));
    const client = makeClient(fetch);
    const result = await client.updateVirtualCluster(RESOURCE_GROUP, CLUSTER, {
      tags: { tagKey1: "TagValue1" },
    });
    expect(result.tags).toEqual({ tagKey1: "TagValue1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tagKey1: "TagValue1" } });
  });

  test("deleteVirtualCluster resolves on an empty 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteVirtualCluster(RESOURCE_GROUP, CLUSTER)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, baseDelayMs: 1 });
    await expect(client.listVirtualClusters()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.listVirtualClusters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 3 });
    await expect(client.listVirtualClusters()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUBSCRIPTION, maxRetries: 0 });
    await expect(client.listVirtualClusters()).rejects.toThrow("Malformed JSON response");
  });

  test("requires a subscription id before issuing a request", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await expect(client.listVirtualClusters()).rejects.toThrow("subscriptionId is required");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({
      fetch: fetchImpl,
      subscriptionId: SUBSCRIPTION,
      maxRetries: 0,
    });
    await expect(client.listVirtualClusters({ signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Sql/virtualClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/virtualClusters/{virtualClusterName}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("virtual_clusters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [cluster] }));
    const tools = createMcpTools(makeClient(fetch));
    const tool = tools.find((entry) => entry.name === "virtual_clusters_list");
    if (!tool) {
      throw new Error("virtual_clusters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value).toHaveLength(1);
  });

  test("virtual_clusters_get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(makeClient(fetch));
    const invalid = await server.callTool("virtual_clusters_get", { resourceGroupName: RESOURCE_GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("virtual_clusters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualClusterName: CLUSTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("virtual_clusters_update and delete handlers reach the API", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PATCH" ? json(cluster) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(makeClient(fetch));
    const updated = await server.callTool("virtual_clusters_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualClusterName: CLUSTER,
      body: { tags: { env: "test" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("virtual_clusters_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      virtualClusterName: CLUSTER,
    });
    expect(JSON.parse(deleted.content[0]?.text ?? "{}")).toEqual({ deleted: true });
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(makeClient(mockFetch(() => json({})).fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
