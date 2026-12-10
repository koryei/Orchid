import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CredentialResults,
  type FetchLike,
  type ManagedCluster,
  type ManagedClusterAccessProfile,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const CLUSTER: ManagedCluster = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1",
  location: "location1",
  name: "clustername1",
  properties: {
    dnsPrefix: "dnsprefix1",
    kubernetesVersion: "1.9.6",
    provisioningState: "Succeeded",
  },
  tags: { tier: "production" },
  type: "Microsoft.ContainerService/ManagedClusters",
};

const CREDENTIALS: CredentialResults = {
  kubeconfigs: [{ name: "credentialName1", value: "credentialValue1" }],
};

const ACCESS_PROFILE: ManagedClusterAccessProfile = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/c1/accessProfiles/clusterUser",
  location: "location1",
  name: "clusterUser",
  properties: { kubeConfig: "a3ViZWNvbmZpZzogMQ==" },
  type: "Microsoft.ContainerService/ManagedClusters/AccessProfiles",
};

const CLUSTER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(13);
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters"
    );
    expect(keys).toContain(`DELETE ${CLUSTER_PATH}`);
    expect(keys).toContain(`GET ${CLUSTER_PATH}`);
    expect(keys).toContain(`PATCH ${CLUSTER_PATH}`);
    expect(keys).toContain(`PUT ${CLUSTER_PATH}`);
    expect(keys).toContain(`POST ${CLUSTER_PATH}/accessProfiles/{roleName}/listCredential`);
    expect(keys).toContain(`POST ${CLUSTER_PATH}/listClusterAdminCredential`);
    expect(keys).toContain(`POST ${CLUSTER_PATH}/listClusterUserCredential`);
    expect(keys).toContain(`POST ${CLUSTER_PATH}/resetAADProfile`);
    expect(keys).toContain(`POST ${CLUSTER_PATH}/resetServicePrincipalProfile`);
    expect(keys).toContain(`GET ${CLUSTER_PATH}/upgradeProfiles/default`);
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

  test("managedClustersList and managedClustersListByResourceGroup encode path params", async () => {
    const listed = { value: [CLUSTER] };
    const { fetch, calls } = mockFetch(() => json(listed));
    const client = createClient({ fetch });
    const all = await client.managedClustersList({ subscriptionId: "sub id" });
    expect(all).toEqual(listed);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.ContainerService/managedClusters"
    );
    const grouped = await client.managedClustersListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg 1",
    });
    expect(grouped).toEqual(listed);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("managedClustersGet sends GET with the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.managedClustersGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1"
    );
  });

  test("managedClustersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: CLUSTER,
    });
    expect(result.location).toBe("location1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("managedClustersUpdateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersUpdateTags({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: { tags: { archv3: "", tier: "testing" } },
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { archv3: "", tier: "testing" } });
  });

  test("managedClustersDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("credential endpoints post to their dedicated paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("/accessProfiles/") ? ACCESS_PROFILE : CREDENTIALS)
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg1", resourceName: "cluster1" };
    expect(await client.managedClustersListClusterAdminCredentials(params)).toEqual(CREDENTIALS);
    expect(await client.managedClustersListClusterUserCredentials(params)).toEqual(CREDENTIALS);
    const access = await client.managedClustersGetAccessProfile({ ...params, roleName: "clusterUser" });
    expect(access).toEqual(ACCESS_PROFILE);
    expect(access.properties?.kubeConfig).toBe("a3ViZWNvbmZpZzogMQ==");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1/listClusterAdminCredential",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1/listClusterUserCredential",
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1/accessProfiles/clusterUser/listCredential",
    ]);
    expect(calls.every((call) => call.method === "POST")).toBe(true);
  });

  test("resetAADProfile and resetServicePrincipalProfile post JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    const base = { subscriptionId: "sub", resourceGroupName: "rg1", resourceName: "cluster1" };
    await client.managedClustersResetAADProfile({
      ...base,
      body: { clientAppID: "client", serverAppID: "server" },
    });
    await client.managedClustersResetServicePrincipalProfile({ ...base, body: { clientId: "clientid" } });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientAppID: "client", serverAppID: "server" });
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/resetServicePrincipalProfile")).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ clientId: "clientid" });
  });

  test("managedClustersGetUpgradeProfile reads the default upgrade profile", async () => {
    const payload = {
      id: "profile-id",
      name: "default",
      properties: {
        agentPoolProfiles: [{ kubernetesVersion: "1.7.7", name: "agent", osType: "Linux", upgrades: ["1.8.1"] }],
        controlPlaneProfile: { kubernetesVersion: "1.7.7", name: "master", osType: "Linux" },
      },
      type: "Microsoft.ContainerService/managedClusters/upgradeprofiles",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersGetUpgradeProfile({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result.properties?.controlPlaneProfile?.name).toBe("master");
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
    const local = new OrchidClient();
    expect(() =>
      local.managedClustersGet({ subscriptionId: "", resourceGroupName: "rg", resourceName: "c" })
    ).toThrow("Missing required path parameter");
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
    expect(new Set(keys).size).toBe(13);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain(`PUT ${CLUSTER_PATH}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerService/managedClusters/write" }] };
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
      resourceGroupName: "rg1",
      resourceName: "c1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update handler forwards the body and serializes the cluster", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("managed_clusters_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: { location: "location1", tags: { tier: "production" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CLUSTER));
    expect(calls[0]?.method).toBe("PUT");
    expect(server.listTools()).toHaveLength(13);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("managed_clusters_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_delete");
    if (!tool) {
      throw new Error("managed_clusters_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      resourceName: "c1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("credential tool handlers return the kubeconfig payload", async () => {
    const { fetch } = mockFetch((url) =>
      json(url.pathname.includes("/accessProfiles/") ? ACCESS_PROFILE : CREDENTIALS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const expectations: readonly [string, unknown, Record<string, unknown>][] = [
      [
        "managed_clusters_list_cluster_admin_credentials",
        CREDENTIALS,
        { subscriptionId: "s", resourceGroupName: "rg", resourceName: "c" },
      ],
      [
        "managed_clusters_list_cluster_user_credentials",
        CREDENTIALS,
        { subscriptionId: "s", resourceGroupName: "rg", resourceName: "c" },
      ],
      [
        "managed_clusters_get_access_profile",
        ACCESS_PROFILE,
        { subscriptionId: "s", resourceGroupName: "rg", resourceName: "c", roleName: "clusterUser" },
      ],
    ];
    for (const [name, expected, input] of expectations) {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        throw new Error(`${name} tool missing`);
      }
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify(expected));
    }
  });
});
