import { describe, expect, it, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const CLUSTER: ManagedCluster = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1",
  location: "location1",
  name: "clustername1",
  tags: { tier: "production" },
  type: "Microsoft.ContainerService/ManagedClusters",
  properties: {
    dnsPrefix: "dnsprefix1",
    enableRBAC: false,
    kubernetesVersion: "1.9.6",
    maxAgentPools: 1,
    provisioningState: "Succeeded",
  },
};

const CLUSTER_LIST: ManagedClusterListResult = {
  value: [CLUSTER],
  nextLink: "https://management.azure.com/next",
};

const CLUSTER_BASE = {
  subscriptionId: "subid1",
  resourceGroupName: "rg1",
  resourceName: "clustername1",
};

const CLUSTER_PATH =
  "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ContainerService/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/agentPools/{agentPoolName}/upgradeProfiles/default",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/availableAgentPoolVersions",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterAdminCredential",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/listClusterUserCredential",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetAADProfile",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/resetServicePrincipalProfile",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerService/managedClusters/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managedClustersList hits the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    const result = await client.managedClustersList({ subscriptionId: "subid1" });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("managedClustersListByResourceGroup encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    await client.managedClustersListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "my resource group",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/my%20resource%20group/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("managedClustersGet uses GET on the cluster path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.managedClustersGet(CLUSTER_BASE);
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_PATH);
  });

  test("managedClustersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersCreateOrUpdate(CLUSTER_BASE, CLUSTER);
    expect(result.name).toBe("clustername1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("managedClustersUpdateTags issues PATCH with only the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersUpdateTags(CLUSTER_BASE, { tags: { archv3: "" } });
    expect(result.tags).toEqual({ tier: "production" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { archv3: "" } });
  });

  test("managedClustersDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersDelete(CLUSTER_BASE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("credential and access profile calls use POST on their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listCredential")
        ? json({ properties: { kubeConfig: "YQ==" }, location: "location1" })
        : json({ kubeconfigs: [{ name: "clusterUser", value: "YQ==" }] })
    );
    const client = new OrchidClient({ fetch });
    const profile = await client.managedClustersGetAccessProfile({ ...CLUSTER_BASE, roleName: "clusterUser" });
    expect(profile.properties?.kubeConfig).toBe("YQ==");
    const admin = await client.managedClustersListClusterAdminCredentials(CLUSTER_BASE);
    expect(admin.kubeconfigs?.[0]?.name).toBe("clusterUser");
    const user = await client.managedClustersListClusterUserCredentials(CLUSTER_BASE);
    expect(user.kubeconfigs).toHaveLength(1);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/accessProfiles/clusterUser/listCredential`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/listClusterAdminCredential`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/listClusterUserCredential`);
  });

  test("reset profile operations post their bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.managedClustersResetAADProfile(CLUSTER_BASE, { clientAppID: "c", serverAppID: "s" });
    await client.managedClustersResetServicePrincipalProfile(CLUSTER_BASE, { clientId: "c" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientAppID: "c", serverAppID: "s" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ clientId: "c" });
  });

  test("agent pool operations cover list, get, put, delete and upgrade profile", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/upgradeProfiles/default")) {
        return json({ properties: { kubernetesVersion: "1.12.8", osType: "Linux" } });
      }
      if (url.pathname.endsWith("/availableAgentPoolVersions")) {
        return json({ properties: { agentPoolVersions: [{ kubernetesVersion: "1.12.8" }] } });
      }
      if (url.pathname.endsWith("/agentPools")) {
        return json({ value: [{ name: "agentpool1" }] });
      }
      if (url.pathname.endsWith("/agentPools/agentpool1")) {
        return json({ name: "agentpool1" });
      }
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    const poolParams = { ...CLUSTER_BASE, agentPoolName: "agentpool1" };

    const list = await client.agentPoolsList(CLUSTER_BASE);
    expect(list.value?.[0]?.name).toBe("agentpool1");
    const got = await client.agentPoolsGet(poolParams);
    expect(got.name).toBe("agentpool1");
    const created = await client.agentPoolsCreateOrUpdate(poolParams, { properties: { count: 3 } });
    expect(created.name).toBe("agentpool1");
    const upgrade = await client.agentPoolsGetUpgradeProfile(poolParams);
    expect(upgrade.properties.osType).toBe("Linux");
    const versions = await client.agentPoolsGetAvailableAgentPoolVersions(CLUSTER_BASE);
    expect(versions.properties.agentPoolVersions).toHaveLength(1);
    expect(await client.agentPoolsDelete(poolParams)).toBeUndefined();

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "GET", "GET", "DELETE"]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { count: 3 } });
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/agentPools/agentpool1/upgradeProfiles/default`
    );
  });

  test("managed cluster upgrade profile is read from the upgradeProfiles sub-path", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ properties: { agentPoolProfiles: [], controlPlaneProfile: {} } })
    );
    const client = new OrchidClient({ fetch });
    await client.managedClustersGetUpgradeProfile(CLUSTER_BASE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/upgradeProfiles/default`);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.managedClustersGet(CLUSTER_BASE)).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.managedClustersList({ subscriptionId: "subid1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.managedClustersGet(CLUSTER_BASE)).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.managedClustersList({ subscriptionId: "subid1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerService/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.managedClustersGet({ ...CLUSTER_BASE, resourceName: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlfClient = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    return expect(crlfClient.operationsList()).rejects.toThrow("Invalid CRLF sequence");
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
      client.managedClustersList({ subscriptionId: "subid1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(19);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("managed_clusters_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_list");
    if (!tool) {
      throw new Error("managed_clusters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLUSTER_LIST));
  });

  test("managed_clusters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_clusters_get", { subscriptionId: "subid1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_clusters_get", CLUSTER_BASE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("managed_clusters_create_or_update sends the body and serializes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("managed_clusters_create_or_update", {
      ...CLUSTER_BASE,
      body: { location: "location1", properties: { dnsPrefix: "dnsprefix1" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CLUSTER));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "location1",
      properties: { dnsPrefix: "dnsprefix1" },
    });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });

  test("tag update and delete handlers run the SDK methods", async () => {
    const updated = mockFetch(() => json(CLUSTER));
    const tools = createMcpTools(new OrchidClient({ fetch: updated.fetch }));
    const updateTool = tools.find((entry) => entry.name === "managed_clusters_update_tags");
    if (!updateTool) {
      throw new Error("managed_clusters_update_tags tool missing");
    }
    const updateResult = await updateTool.handler({ ...CLUSTER_BASE, body: { tags: { a: "b" } } });
    expect(updateResult.isError).toBeUndefined();
    expect(updated.calls[0]?.method).toBe("PATCH");

    const deleted = mockFetch(() => new Response(null, { status: 204 }));
    const deleteTool = createMcpTools(new OrchidClient({ fetch: deleted.fetch })).find(
      (entry) => entry.name === "managed_clusters_delete"
    );
    if (!deleteTool) {
      throw new Error("managed_clusters_delete tool missing");
    }
    const deleteResult = await deleteTool.handler(CLUSTER_BASE);
    expect(deleteResult.isError).toBeUndefined();
    expect(deleteResult.content[0]?.text).toBe("null");
    expect(deleted.calls[0]?.method).toBe("DELETE");
  });

  it("agent pool tools validate their bodies and call the SDK", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/upgradeProfiles/default")
        ? json({ properties: { kubernetesVersion: "1.12.8", osType: "Windows" } })
        : json({ name: "agentpool1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("agent_pools_create_or_update", {
      ...CLUSTER_BASE,
      agentPoolName: "agentpool1",
      body: { properties: { osType: "Solaris" } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");

    const created = await server.callTool("agent_pools_create_or_update", {
      ...CLUSTER_BASE,
      agentPoolName: "agentpool1",
      body: { properties: { count: 3 } },
    });
    expect(created.isError).toBeUndefined();
    expect(created.content[0]?.text).toBe(JSON.stringify({ name: "agentpool1" }));

    const upgrade = await server.callTool("agent_pools_get_upgrade_profile", {
      ...CLUSTER_BASE,
      agentPoolName: "agentpool1",
    });
    expect(upgrade.isError).toBeUndefined();
    expect(upgrade.content[0]?.text).toBe(
      JSON.stringify({ properties: { kubernetesVersion: "1.12.8", osType: "Windows" } })
    );
    expect(calls).toHaveLength(2);
  });
});
