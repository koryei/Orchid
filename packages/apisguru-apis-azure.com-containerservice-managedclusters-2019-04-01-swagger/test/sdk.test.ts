import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ContainerServiceClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  AgentPoolsCreateOrUpdateInput,
  MCP_TOOLS,
  ManagedClustersListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CLUSTER = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ContainerService/managedClusters/cluster-1",
  location: "eastus",
  name: "cluster-1",
  type: "Microsoft.ContainerService/ManagedClusters",
  properties: {
    dnsPrefix: "dnsprefix1",
    kubernetesVersion: "1.9.6",
    provisioningState: "Succeeded",
  },
};

const AGENT_POOL = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ContainerService/managedClusters/cluster-1/agentPools/agentpool1",
  location: "eastus",
  name: "agentpool1",
  properties: { count: 3, maxPods: 110, osType: "Linux", vmSize: "Standard_DS1_v2" },
};

const CREDENTIALS = {
  kubeconfigs: [{ name: "credentialName1", value: "credentialValue1" }],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", resourceName: "cluster-1" };
const CLUSTER_PATH =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ContainerService/managedClusters/cluster-1";
const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 17 managed cluster operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(17);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.ContainerService/operations")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters"
      )
    ).toBe(true);
    expect(keys.has(`DELETE ${CLUSTER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`GET ${CLUSTER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PATCH ${CLUSTER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`PUT ${CLUSTER_TEMPLATE}`)).toBe(true);
    expect(keys.has(`POST ${CLUSTER_TEMPLATE}/accessProfiles/{roleName}/listCredential`)).toBe(true);
    expect(keys.has(`GET ${CLUSTER_TEMPLATE}/agentPools`)).toBe(true);
    expect(keys.has(`GET ${CLUSTER_TEMPLATE}/upgradeProfiles/default`)).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
    expect(findTool("containerservice_agent_pools_list")?.path).toBe(`${CLUSTER_TEMPLATE}/agentPools`);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.ContainerService/managedClusters");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe("/subscriptions/abc/resourceGroups/rg");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("ContainerServiceClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.ContainerService/managedClusters/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.ContainerService/managedClusters/read");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("listManagedClusters scopes to the subscription", async () => {
    const mock = makeFetch([jsonResponse({ value: [CLUSTER], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listManagedClusters({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("cluster-1");
    expect(result?.nextLink).toBe("next");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("listManagedClustersByResourceGroup scopes to subscription and resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [CLUSTER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listManagedClustersByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("getManagedCluster returns the cluster details", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getManagedCluster(scope);

    expect(result?.properties?.kubernetesVersion).toBe("1.9.6");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(CLUSTER_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
  });

  test("createOrUpdateManagedCluster PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateManagedCluster({
      ...scope,
      body: { location: "eastus", properties: { dnsPrefix: "dnsprefix1" } },
    });

    expect(result?.location).toBe("eastus");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ location: "eastus", properties: { dnsPrefix: "dnsprefix1" } }));
  });

  test("updateManagedClusterTags PATCHes the tags object", async () => {
    const mock = makeFetch([jsonResponse({ ...CLUSTER, tags: { tier: "testing" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateManagedClusterTags({ ...scope, body: { tags: { tier: "testing" } } });

    expect(result?.tags?.tier).toBe("testing");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ tags: { tier: "testing" } }));
  });

  test("deleteManagedCluster accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteManagedCluster(scope);

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(CLUSTER_PATH);
  });

  test("getAccessProfile posts to the listCredential path with the role name", async () => {
    const mock = makeFetch([jsonResponse({ properties: { kubeConfig: "a2ViZWNvbmZpZw==" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAccessProfile({ ...scope, roleName: "clusterUser" });

    expect(result?.properties?.kubeConfig).toBe("a2ViZWNvbmZpZw==");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/accessProfiles/clusterUser/listCredential`
    );
  });

  test("listAgentPools returns the agent pool list", async () => {
    const mock = makeFetch([jsonResponse({ value: [AGENT_POOL] })]);
    const client = new ContainerServiceClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listAgentPools(scope);

    expect(result?.value?.[0]?.name).toBe("agentpool1");
    expect(mock.calls[0]?.url).toStartWith(`https://example.test${CLUSTER_PATH}/agentPools`);
  });

  test("getAgentPool and createOrUpdateAgentPool hit the agent pool path", async () => {
    const mock = makeFetch([jsonResponse(AGENT_POOL), jsonResponse(AGENT_POOL, 200)]);
    const client = createClient({ fetch: mock.fetch });
    const poolScope = { ...scope, agentPoolName: "agentpool1" };

    const fetched = await client.getAgentPool(poolScope);
    expect(fetched?.properties?.count).toBe(3);

    const created = await client.createOrUpdateAgentPool({
      ...poolScope,
      body: { location: "eastus", properties: { count: 3, vmSize: "Standard_DS1_v2" } },
    });
    expect(created?.name).toBe("agentpool1");
    expect(mock.calls[1]?.method).toBe("PUT");
    expect(mock.calls[1]?.body).toContain("Standard_DS1_v2");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/agentPools/agentpool1`);
  });

  test("deleteAgentPool accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteAgentPool({ ...scope, agentPoolName: "agentpool1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listClusterAdminCredentials and listClusterUserCredentials return kubeconfigs", async () => {
    const mock = makeFetch([jsonResponse(CREDENTIALS), jsonResponse(CREDENTIALS)]);
    const client = createClient({ fetch: mock.fetch });

    const admin = await client.listClusterAdminCredentials(scope);
    const user = await client.listClusterUserCredentials(scope);

    expect(admin?.kubeconfigs?.[0]?.name).toBe("credentialName1");
    expect(user?.kubeconfigs?.[0]?.value).toBe("credentialValue1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/listClusterAdminCredential`);
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/listClusterUserCredential`);
  });

  test("resetAadProfile and resetServicePrincipalProfile POST their bodies", async () => {
    const mock = makeFetch([emptyResponse(202), emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });

    await client.resetAadProfile({ ...scope, body: { clientAppID: "client", serverAppID: "server" } });
    await client.resetServicePrincipalProfile({ ...scope, body: { clientId: "client" } });

    expect(mock.calls[0]?.body).toBe(JSON.stringify({ clientAppID: "client", serverAppID: "server" }));
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/resetAADProfile`);
    expect(mock.calls[1]?.body).toBe(JSON.stringify({ clientId: "client" }));
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/resetServicePrincipalProfile`);
  });

  test("getUpgradeProfile returns the upgrade profile", async () => {
    const mock = makeFetch([
      jsonResponse({
        name: "default",
        properties: {
          agentPoolProfiles: [{ kubernetesVersion: "1.7.7", osType: "Linux" }],
          controlPlaneProfile: { kubernetesVersion: "1.7.7", osType: "Linux" },
        },
      }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getUpgradeProfile(scope);

    expect(result?.properties.controlPlaneProfile.kubernetesVersion).toBe("1.7.7");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/upgradeProfiles/default`);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getManagedCluster(scope);

    expect(result?.name).toBe("cluster-1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.getManagedCluster(scope)).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listManagedClusters({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });
});

describe("MCP tool handlers", () => {
  test("containerservice_managed_clusters_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [CLUSTER] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("containerservice_agent_pools_create_or_update handler sends the agent pool body", async () => {
    const mock = makeFetch([jsonResponse(AGENT_POOL)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_agent_pools_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      ...scope,
      agentPoolName: "agentpool1",
      body: { location: "eastus", properties: { count: 3, vmSize: "Standard_DS1_v2" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Standard_DS1_v2");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/agentPools/agentpool1`);
  });

  test("containerservice_managed_clusters_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("containerservice_agent_pools_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_agent_pools_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, agentPoolName: "agentpool1" });
    expect(result).toEqual({ deleted: true });
  });

  test("containerservice_managed_clusters_get handler returns the managed cluster", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual(CLUSTER);
  });

  test("containerservice_managed_clusters_create_or_update handler PUTs the cluster body", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      ...scope,
      body: { location: "eastus", properties: { dnsPrefix: "dnsprefix1" } },
    });
    expect(result).toEqual(CLUSTER);
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("containerservice_managed_clusters_update_tags handler PATCHes tags", async () => {
    const mock = makeFetch([jsonResponse({ ...CLUSTER, tags: { tier: "testing" } })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_update_tags");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, body: { tags: { tier: "testing" } } });
    expect(result).toBeDefined();
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("containerservice_managed_clusters_get_access_profile handler posts the role", async () => {
    const mock = makeFetch([jsonResponse({ properties: { kubeConfig: "abc" } })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_get_access_profile");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, roleName: "clusterUser" });
    expect(result).toEqual({ properties: { kubeConfig: "abc" } });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/accessProfiles/clusterUser/listCredential`);
  });

  test("containerservice_managed_clusters_list_cluster_admin_credential handler returns kubeconfigs", async () => {
    const mock = makeFetch([jsonResponse(CREDENTIALS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "containerservice_managed_clusters_list_cluster_admin_credential"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual(CREDENTIALS);
  });

  test("containerservice_managed_clusters_list_cluster_user_credential handler returns kubeconfigs", async () => {
    const mock = makeFetch([jsonResponse(CREDENTIALS)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "containerservice_managed_clusters_list_cluster_user_credential"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual(CREDENTIALS);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/listClusterUserCredential`);
  });

  test("containerservice_managed_clusters_reset_aad_profile handler posts and reports acceptance", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_reset_aad_profile");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, body: { clientAppID: "client", serverAppID: "server" } });
    expect(result).toEqual({ accepted: true });
    expect(mock.calls[0]?.body).toContain("server");
  });

  test("containerservice_managed_clusters_reset_service_principal_profile handler posts and reports acceptance", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find(
      (tool) => tool.name === "containerservice_managed_clusters_reset_service_principal_profile"
    );
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, body: { clientId: "client" } });
    expect(result).toEqual({ accepted: true });
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ clientId: "client" }));
  });

  test("containerservice_agent_pools_list handler returns the agent pools", async () => {
    const mock = makeFetch([jsonResponse({ value: [AGENT_POOL] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_agent_pools_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toEqual({ value: [AGENT_POOL] });
  });

  test("containerservice_agent_pools_get handler returns the agent pool", async () => {
    const mock = makeFetch([jsonResponse(AGENT_POOL)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_agent_pools_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ ...scope, agentPoolName: "agentpool1" });
    expect(result).toEqual(AGENT_POOL);
  });

  test("containerservice_managed_clusters_get_upgrade_profile handler returns the upgrade profile", async () => {
    const mock = makeFetch([
      jsonResponse({
        properties: {
          agentPoolProfiles: [{ kubernetesVersion: "1.7.7", osType: "Linux" }],
          controlPlaneProfile: { kubernetesVersion: "1.7.7", osType: "Linux" },
        },
      }),
    ]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_get_upgrade_profile");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler(scope);
    expect(result).toBeDefined();
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/upgradeProfiles/default`);
  });

  test("containerservice_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("containerservice_managed_clusters_list_by_resource_group handler scopes to the group", async () => {
    const mock = makeFetch([jsonResponse({ value: [CLUSTER] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "containerservice_managed_clusters_list_by_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(result).toEqual({ value: [CLUSTER] });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain("/resourceGroups/rg-1/");
  });
});

describe("Zod schemas", () => {
  test("ManagedClustersListInput rejects unknown properties", () => {
    expect(ManagedClustersListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("ManagedClustersListInput rejects an empty subscription id", () => {
    expect(ManagedClustersListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("AgentPoolsCreateOrUpdateInput requires the body", () => {
    expect(AgentPoolsCreateOrUpdateInput.safeParse({ ...scope, agentPoolName: "agentpool1" }).success).toBe(false);
    expect(
      AgentPoolsCreateOrUpdateInput.safeParse({
        ...scope,
        agentPoolName: "agentpool1",
        body: { location: "eastus", properties: { count: 3, vmSize: "Standard_DS1_v2" } },
      }).success
    ).toBe(true);
  });

  test("resource name schema enforces the 63 character limit", () => {
    const longName = "a".repeat(64);
    expect(
      findTool("containerservice_managed_clusters_get")?.inputSchema.safeParse({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        resourceName: longName,
      }).success
    ).toBe(false);
  });
});
