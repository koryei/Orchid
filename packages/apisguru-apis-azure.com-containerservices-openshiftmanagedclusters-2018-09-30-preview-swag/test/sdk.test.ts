import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenShiftManagedClustersClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpenShiftManagedCluster,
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
const CLUSTER_NAME = "clustername1";

const cluster: OpenShiftManagedCluster = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/openShiftManagedClusters/${CLUSTER_NAME}`,
  location: "location1",
  name: CLUSTER_NAME,
  properties: {
    openShiftVersion: "v3.10",
    agentPoolProfiles: [{ count: 2, name: "infra", role: "infra", vmSize: "Standard_D4s_v3" }],
  },
  tags: { tier: "production" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/openShiftManagedClusters/{resourceName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OpenShiftManagedClustersClient", () => {
  test("list targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [cluster], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OpenShiftManagedClustersClient({ fetch, token: "secret-token" });
    const result = await client.list(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-09-30-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listByResourceGroup encodes the resource group path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listByResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-09-30-preview");
  });

  test("get resolves the cluster path and returns the decoded resource", async () => {
    const { fetch, calls } = mockFetch(() => json(cluster));
    const client = new OpenShiftManagedClustersClient({ fetch });
    const result = await client.get(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME);
    expect(result).toEqual(cluster);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/openShiftManagedClusters/${CLUSTER_NAME}`
    );
  });

  test("createOrUpdate and updateTags send JSON bodies with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(cluster));
    const client = createClient({ fetch });
    await client.createOrUpdate(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME, cluster);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(cluster);

    await client.updateTags(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME, { tags: { tier: "testing" } });
    expect(calls[1]?.method).toBe("PATCH");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tier: "testing" } });
  });

  test("remove resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.remove(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [cluster] })
    );
    const client = new OpenShiftManagedClustersClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list(SUBSCRIPTION)).resolves.toEqual({ value: [cluster] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new OpenShiftManagedClustersClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.list(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new OpenShiftManagedClustersClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get(SUBSCRIPTION, "..", CLUSTER_NAME)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new OpenShiftManagedClustersClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.list(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new OpenShiftManagedClustersClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [cluster] }));
    const tools = createMcpTools(new OpenShiftManagedClustersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "open_shift_managed_clusters_list");
    if (!tool) {
      throw new Error("open_shift_managed_clusters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [cluster] });
  });

  test("get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OpenShiftManagedClustersClient({ fetch }));
    const invalid = await server.callTool("open_shift_managed_clusters_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("open_shift_managed_clusters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: CLUSTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update and delete tools forward to the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(cluster) : new Response(null, { status: 204 })));
    const server = createMcpServer(new OpenShiftManagedClustersClient({ fetch }));
    const created = await server.callTool("open_shift_managed_clusters_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: CLUSTER_NAME,
      body: cluster,
    });
    expect(created.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");

    const deleted = await server.callTool("open_shift_managed_clusters_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: CLUSTER_NAME,
    });
    expect(deleted.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
