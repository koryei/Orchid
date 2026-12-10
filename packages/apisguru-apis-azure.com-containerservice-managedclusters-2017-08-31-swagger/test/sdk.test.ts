import { describe, expect, test } from "bun:test";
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
  properties: {
    agentPoolProfiles: [{ count: 1, name: "agentpool1", vmSize: "Standard_D2_v2" }],
    dnsPrefix: "dnsprefix1",
    kubernetesVersion: "1.7.7",
  },
  tags: { tier: "production" },
  type: "Microsoft.ContainerService/ManagedClusters",
};

const CLUSTER_LIST: ManagedClusterListResult = { value: [CLUSTER] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listManagedClusters sends api-version and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listManagedClusters({ subscriptionId: "subid1" });
    expect(result).toEqual(CLUSTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid1/providers/Microsoft.ContainerService/managedClusters"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-08-31");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listManagedClustersByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    await client.listManagedClustersByResourceGroup({ subscriptionId: "subid1", resourceGroupName: "rg 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid1/resourceGroups/rg%201/providers/Microsoft.ContainerService/managedClusters"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("getManagedCluster targets a single cluster", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const result = await client.getManagedCluster({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result.name).toBe("clustername1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1"
    );
  });

  test("createOrUpdateManagedCluster issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateManagedCluster({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: CLUSTER,
    });
    expect(result.location).toBe("location1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("deleteManagedCluster accepts 202 and 204 responses", async () => {
    const accepted = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch: accepted.fetch });
    await client.deleteManagedCluster({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(accepted.calls[0]?.method).toBe("DELETE");

    const noContent = mockFetch(() => new Response(null, { status: 204 }));
    await createClient({ fetch: noContent.fetch }).deleteManagedCluster({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(noContent.calls).toHaveLength(1);
  });

  test("access profile operations use GET and POST listCredential", async () => {
    const profile = {
      id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1/accessProfiles/clusterUser",
      location: "location1",
      name: "clusterUser",
      properties: { kubeConfig: "kubeConfig1" },
      type: "Microsoft.ContainerService/ManagedClusters/AccessProfiles",
    };
    const { fetch, calls } = mockFetch(() => json(profile));
    const client = new OrchidClient({ fetch });
    const params = {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      roleName: "clusterUser",
    };
    const viaGet = await client.getAccessProfiles(params);
    const viaPost = await client.getAccessProfile(params);
    expect(viaGet.properties?.kubeConfig).toBe("kubeConfig1");
    expect(viaPost.name).toBe("clusterUser");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/accessProfiles/clusterUser")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/accessProfiles/clusterUser/listCredential")).toBe(true);
  });

  test("getUpgradeProfile returns control plane and agent pool upgrades", async () => {
    const upgrade = {
      id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1/upgradeprofiles/default",
      name: "default",
      properties: {
        agentPoolProfiles: [
          { kubernetesVersion: "1.7.7", name: "agent", osType: "Linux", upgrades: ["1.8.1"] },
        ],
        controlPlaneProfile: {
          kubernetesVersion: "1.7.7",
          name: "master",
          osType: "Linux",
          upgrades: ["1.8.1"],
        },
      },
      type: "Microsoft.ContainerService/managedClusters/upgradeprofiles",
    };
    const { fetch, calls } = mockFetch(() => json(upgrade));
    const client = new OrchidClient({ fetch });
    const result = await client.getUpgradeProfile({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result.properties.controlPlaneProfile.upgrades).toEqual(["1.8.1"]);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/upgradeProfiles/default")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listManagedClusters({ subscriptionId: "subid1" })).resolves.toEqual(CLUSTER_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listManagedClusters({ subscriptionId: "subid1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getManagedCluster({ subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "missing" })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listManagedClusters({ subscriptionId: "subid1" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    expect(() =>
      client.getManagedCluster({ subscriptionId: "subid1", resourceGroupName: "rg1", resourceName: "" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Trace": "a\r\nX-Evil: 1" },
    });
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
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listManagedClusters({ subscriptionId: "subid1", signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(8);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential");
    expect(keys).toContain("DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("managed_clusters_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_list");
    if (!tool) {
      throw new Error("managed_clusters_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLUSTER_LIST));
    expect(calls).toHaveLength(1);
  });

  test("managed_clusters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_clusters_get", { subscriptionId: "subid1" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_clusters_get", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("managed_clusters_create_or_update forwards the body, unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("managed_clusters_create_or_update", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
      body: CLUSTER,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });

  test("managed_clusters_delete handler serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("managed_clusters_delete", {
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("managed_clusters_get_upgrade_profile returns the upgrade profile text", async () => {
    const upgrade = {
      name: "default",
      properties: {
        agentPoolProfiles: [{ kubernetesVersion: "1.7.7", osType: "Linux", upgrades: ["1.8.1"] }],
        controlPlaneProfile: { kubernetesVersion: "1.7.7", osType: "Linux", upgrades: ["1.8.1"] },
      },
    };
    const { fetch } = mockFetch(() => json(upgrade));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_get_upgrade_profile");
    if (!tool) {
      throw new Error("managed_clusters_get_upgrade_profile tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid1",
      resourceGroupName: "rg1",
      resourceName: "clustername1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(upgrade);
  });
});
