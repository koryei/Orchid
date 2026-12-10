import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedClustersClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ManagedCluster,
  type ManagedClusterListResult,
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

const CLUSTER: ManagedCluster = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1",
  location: "location1",
  name: "clustername1",
  tags: { tier: "production" },
  properties: {
    dnsPrefix: "dnsprefix1",
    enableRBAC: false,
    kubernetesVersion: "1.9.6",
    provisioningState: "Succeeded",
  },
};

const CLUSTER_LIST: ManagedClusterListResult = { value: [CLUSTER] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("ManagedClustersClient", () => {
  test("listOperations sends api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft.ContainerService/managedClusters" }] }));
    const client = new ManagedClustersClient({ fetch, accessToken: "token-value" });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.ContainerService/managedClusters");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-08-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listManagedClusters encodes the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    const result = await client.listManagedClusters({ subscriptionId: "sub id/1" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id%2F1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("getManagedCluster addresses the resource and honours apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new ManagedClustersClient({ fetch });
    const result = await client.getManagedCluster({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      apiVersion: "2019-01-01",
    });
    expect(result.properties?.kubernetesVersion).toBe("1.9.6");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("createOrUpdateManagedCluster issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new ManagedClustersClient({ fetch });
    const result = await client.createOrUpdateManagedCluster({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: CLUSTER,
    });
    expect(result.name).toBe("clustername1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toMatchObject({ location: "location1" });
  });

  test("updateManagedClusterTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new ManagedClustersClient({ fetch });
    await client.updateManagedClusterTags({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: { tags: { tier: "testing" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tier: "testing" } });
  });

  test("deleteManagedCluster tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new ManagedClustersClient({ fetch });
    const result = await client.deleteManagedCluster({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("credential operations POST to their dedicated paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ kubeconfigs: [{ name: "credentialName1", value: "v" }] }));
    const client = new ManagedClustersClient({ fetch });
    const base = { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" };
    const admin = await client.listClusterAdminCredentials(base);
    const user = await client.listClusterUserCredentials(base);
    const profile = await client.getAccessProfile({ ...base, roleName: "clusterUser" });
    expect(admin.kubeconfigs?.[0]?.name).toBe("credentialName1");
    expect(user.kubeconfigs).toHaveLength(1);
    expect(profile.properties?.kubeConfig).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listClusterAdminCredential")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/listClusterUserCredential")).toBe(true);
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/accessProfiles/clusterUser/listCredential")).toBe(true);
  });

  test("resetAadProfile and getUpgradeProfile hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/upgradeProfiles/default")
        ? json({
            properties: {
              controlPlaneProfile: { kubernetesVersion: "1.7.7", osType: "Linux" },
              agentPoolProfiles: [],
            },
          })
        : new Response(null, { status: 202 })
    );
    const client = new ManagedClustersClient({ fetch });
    const base = { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" };
    await client.resetAadProfile({ ...base, body: { clientAppID: "a", serverAppID: "b" } });
    const upgrade = await client.getUpgradeProfile(base);
    expect(upgrade.properties.controlPlaneProfile.kubernetesVersion).toBe("1.7.7");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/resetAADProfile")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/upgradeProfiles/default")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(CLUSTER_LIST)
    );
    const client = new ManagedClustersClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listManagedClusters({ subscriptionId: "subid1" })).resolves.toEqual(CLUSTER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the Azure error body", async () => {
    const errorBody = { error: { code: "Unavailable", message: "try later" } };
    const { fetch, calls } = mockFetch(() => json(errorBody, 503));
    const client = new ManagedClustersClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listManagedClustersByResourceGroup({ subscriptionId: "subid1", resourceGroupName: "rg1" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(errorBody);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new ManagedClustersClient({ fetch, maxRetries: 3 });
    await expect(
      client.getManagedCluster({ subscriptionId: "s", resourceGroupName: "rg", resourceName: "c" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ManagedClustersClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new ManagedClustersClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerService/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.listManagedClusters({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const client = new ManagedClustersClient({ fetch, accessToken: "a\r\nX-Evil: 1", maxRetries: 0 });
    await expect(client.listManagedClusters({ subscriptionId: "subid1" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new ManagedClustersClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterAdminCredential"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("managed_clusters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const tools = createMcpTools(new ManagedClustersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_list");
    if (!tool) {
      throw new Error("managed_clusters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLUSTER_LIST));
  });

  test("managed_clusters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized", message: "denied" } }, 401));
    const server = createMcpServer(new ManagedClustersClient({ fetch }));
    const invalid = await server.callTool("managed_clusters_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_clusters_get", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(failure.content[0]?.text).toContain("denied");
  });

  test("managed_clusters_create_or_update forwards the body, unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const server = createMcpServer(new ManagedClustersClient({ fetch }));
    const ok = await server.callTool("managed_clusters_create_or_update", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: { location: "location1", tags: { tier: "production" } },
    });
    expect(ok.isError).toBeUndefined();
    const parsed = JSON.parse(ok.content[0]?.text ?? "{}") as ManagedCluster;
    expect(parsed.name).toBe("clustername1");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "location1",
      tags: { tier: "production" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("managed_clusters_delete handler serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const tools = createMcpTools(new ManagedClustersClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_delete");
    if (!tool) {
      throw new Error("managed_clusters_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
