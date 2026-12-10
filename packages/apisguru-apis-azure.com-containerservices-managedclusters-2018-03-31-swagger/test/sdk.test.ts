import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CredentialResults,
  type FetchLike,
  type ManagedCluster,
  type ManagedClusterListResult,
  type ManagedClusterUpgradeProfile,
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

const CLUSTER: ManagedCluster = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1",
  location: "location1",
  name: "clustername1",
  properties: {
    dnsPrefix: "dnsprefix1",
    enableRBAC: false,
    kubernetesVersion: "1.9.6",
    provisioningState: "Succeeded",
    servicePrincipalProfile: { clientId: "clientid" },
  },
  tags: { archv2: "", tier: "production" },
  type: "Microsoft.ContainerService/ManagedClusters",
};

const CLUSTER_LIST: ManagedClusterListResult = { value: [CLUSTER] };

const CREDENTIALS: CredentialResults = {
  kubeconfigs: [{ name: "credentialName1", value: "credentialValue1" }],
};

const UPGRADE_PROFILE: ManagedClusterUpgradeProfile = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1/upgradeprofiles/default",
  name: "default",
  properties: {
    agentPoolProfiles: [{ kubernetesVersion: "1.7.7", name: "agent", osType: "Linux", upgrades: ["1.8.1"] }],
    controlPlaneProfile: {
      kubernetesVersion: "1.7.7",
      name: "master",
      osType: "Linux",
      upgrades: ["1.8.1"],
    },
  },
  type: "Microsoft.ContainerService/managedClusters/upgradeprofiles",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerService/managedClusters/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-31");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managedClustersList encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    const result = await client.managedClustersList({ subscriptionId: "sub id" });
    expect(result).toEqual(CLUSTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.ContainerService/managedClusters");
    expect(url.searchParams.get("api-version")).toBe("2018-03-31");
  });

  test("managedClustersListByResourceGroup scopes to the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    await client.managedClustersListByResourceGroup({ subscriptionId: "subid1", resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("managedClustersGet uses GET on the item path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.managedClustersGet({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1"
    );
  });

  test("managedClustersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CLUSTER, properties: { ...CLUSTER.properties, provisioningState: "Creating" } }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersCreateOrUpdate(
      { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" },
      CLUSTER
    );
    expect(result.properties?.provisioningState).toBe("Creating");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("managedClustersUpdateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CLUSTER, tags: { tier: "testing" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersUpdateTags(
      { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" },
      { tags: { tier: "testing" } }
    );
    expect(result.tags).toEqual({ tier: "testing" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tier: "testing" } });
  });

  test("managedClustersDelete issues DELETE and tolerates an empty 202 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersDelete({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("managedClustersGetAccessProfile posts to the role-specific credential path", async () => {
    const { fetch, calls } = mockFetch(() => json({ properties: { kubeConfig: "a2ViZQ==" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersGetAccessProfile({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      roleName: "clusterUser",
    });
    expect(result.properties?.kubeConfig).toBe("a2ViZQ==");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1/accessProfiles/clusterUser/listCredential"
    );
  });

  test("listClusterAdminCredentials and listClusterUserCredentials return kubeconfigs", async () => {
    const { fetch, calls } = mockFetch(() => json(CREDENTIALS));
    const client = new OrchidClient({ fetch });
    const admin = await client.managedClustersListClusterAdminCredentials({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    const user = await client.managedClustersListClusterUserCredentials({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(admin).toEqual(CREDENTIALS);
    expect(user).toEqual(CREDENTIALS);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listClusterAdminCredential")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/listClusterUserCredential")).toBe(true);
  });

  test("resetAADProfile and resetServicePrincipalProfile post their bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    await client.managedClustersResetAADProfile(
      { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" },
      { clientAppID: "client", serverAppID: "server" }
    );
    await client.managedClustersResetServicePrincipalProfile(
      { subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "clustername1" },
      { clientId: "clientid", secret: "secret" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/resetAADProfile")).toBe(true);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientAppID: "client", serverAppID: "server" });
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/resetServicePrincipalProfile")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ clientId: "clientid", secret: "secret" });
  });

  test("managedClustersGetUpgradeProfile reads the default upgrade profile", async () => {
    const { fetch, calls } = mockFetch(() => json(UPGRADE_PROFILE));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersGetUpgradeProfile({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result).toEqual(UPGRADE_PROFILE);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/upgradeProfiles/default")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.managedClustersGet({ subscriptionId: "s", resourceGroupName: "rg", resourceName: "c" })
    ).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerService/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.managedClustersGet({ subscriptionId: "", resourceGroupName: "rg", resourceName: "c" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, headers: { "X-Custom": "value\r\nInjected: 1" } });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(13);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerService/managedClusters/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("managed_clusters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_clusters_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_clusters_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      resourceName: "c",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("managed_clusters_list returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(CLUSTER_LIST)).fetch }));
    const ok = await server.callTool("managed_clusters_list", { subscriptionId: "subid1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CLUSTER_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });

  test("managed_clusters_create_or_update forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_create_or_update");
    if (!tool) {
      throw new Error("managed_clusters_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("managed_clusters_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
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
