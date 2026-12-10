import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ManagedClustersClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ManagedClustersCreateOrUpdateInput,
  ManagedClustersGetInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const MANAGED_CLUSTER = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1",
  location: "location1",
  name: "clustername1",
  properties: {
    agentPoolProfiles: [
      {
        count: 1,
        dnsPrefix: "agentpool1dnsPrefix",
        fqdn: "agentpool1fqdn",
        name: "agentpool1",
        osType: "Linux",
        ports: [1],
        storageProfile: "ManagedDisks",
        vmSize: "Standard_D2_v2",
      },
    ],
    dnsPrefix: "dnsprefix1",
    fqdn: "dnsprefix1-123456.abc.location1.azmk8s.io",
    kubernetesVersion: "1.7.7",
    linuxProfile: { adminUsername: "azureuser", ssh: { publicKeys: [{ keyData: "keydata" }] } },
    provisioningState: "Succeeded",
    servicePrincipalProfile: { clientId: "clientid" },
  },
  tags: { archv2: "", tier: "production" },
  type: "Microsoft.ContainerService/ManagedClusters",
};

const ACCESS_PROFILE = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1/accessProfiles/clusterUser",
  location: "location1",
  name: "clusterUser",
  properties: { kubeConfig: "a3ViZUNvbmZpZzE=" },
  type: "Microsoft.ContainerService/ManagedClusters/AccessProfiles",
};

const UPGRADE_PROFILE = {
  id: "/subscriptions/subid1/resourcegroups/rg1/providers/Microsoft.ContainerService/managedClusters/clustername1/upgradeprofiles/default",
  name: "default",
  properties: {
    agentPoolProfiles: [{ kubernetesVersion: "1.7.7", name: "agent", osType: "Linux", upgrades: ["1.8.1"] }],
    controlPlaneProfile: { kubernetesVersion: "1.7.7", name: "master", osType: "Linux", upgrades: ["1.8.1"] },
  },
  type: "Microsoft.ContainerService/managedClusters/upgradeprofiles",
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

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 8 managed cluster operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters")).toBe(
      true
    );
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/accessProfiles/{roleName}/listCredential"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}/upgradeProfiles/default"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("managed_clusters_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}"
    );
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

describe("ManagedClustersClient", () => {
  test("list calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [MANAGED_CLUSTER], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.list({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("clustername1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.ContainerService/managedClusters");
    expect(url.searchParams.get("api-version")).toBe("2017-08-31");
  });

  test("listByResourceGroup scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [MANAGED_CLUSTER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("delete accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.delete({ subscriptionId: "sub-1", resourceGroupName: "rg1", resourceName: "cluster1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1"
    );
  });

  test("get returns the managed cluster details", async () => {
    const mock = makeFetch([jsonResponse(MANAGED_CLUSTER)]);
    const client = new ManagedClustersClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.get({ subscriptionId: "sub-1", resourceGroupName: "rg1", resourceName: "cluster1" });

    expect(result?.properties?.kubernetesVersion).toBe("1.7.7");
    expect(result?.tags?.tier).toBe("production");
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1"
    );
  });

  test("createOrUpdate PUTs the JSON body and accepts 201", async () => {
    const mock = makeFetch([jsonResponse(MANAGED_CLUSTER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { location: "location1", properties: { dnsPrefix: "dnsprefix1" } };
    const result = await client.createOrUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      resourceName: "cluster1",
      body,
    });

    expect(result?.name).toBe("clustername1");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("getAccessProfiles performs a GET on the accessProfiles path", async () => {
    const mock = makeFetch([jsonResponse(ACCESS_PROFILE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAccessProfiles({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      resourceName: "cluster1",
      roleName: "clusterUser",
    });

    expect(result?.properties?.kubeConfig).toBe("a3ViZUNvbmZpZzE=");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1/accessProfiles/clusterUser"
    );
  });

  test("getAccessProfile performs a POST on listCredential", async () => {
    const mock = makeFetch([jsonResponse(ACCESS_PROFILE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getAccessProfile({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      resourceName: "cluster1",
      roleName: "clusterUser",
    });

    expect(result?.name).toBe("clusterUser");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1/accessProfiles/clusterUser/listCredential"
    );
  });

  test("getUpgradeProfile returns the upgrade profile", async () => {
    const mock = makeFetch([jsonResponse(UPGRADE_PROFILE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getUpgradeProfile({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      resourceName: "cluster1",
    });

    expect(result?.properties?.controlPlaneProfile?.kubernetesVersion).toBe("1.7.7");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1/upgradeProfiles/default"
    );
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [MANAGED_CLUSTER] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.list({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.list({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.list({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
  });

  test("rejects a path traversal attempt in a path parameter", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.get({ subscriptionId: "sub-1", resourceGroupName: "..", resourceName: "cluster1" })
    ).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("managed_clusters_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [MANAGED_CLUSTER] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "managed_clusters_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("managed_clusters_create_or_update handler sends the cluster body", async () => {
    const mock = makeFetch([jsonResponse(MANAGED_CLUSTER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "managed_clusters_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      resourceName: "cluster1",
      body: { location: "location1", tags: { tier: "production" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("production");
  });

  test("managed_clusters_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "managed_clusters_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg1", resourceName: "cluster1" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("managed_clusters_get_access_profile handler posts listCredential", async () => {
    const mock = makeFetch([jsonResponse(ACCESS_PROFILE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "managed_clusters_get_access_profile");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      resourceName: "cluster1",
      roleName: "clusterUser",
    });
    expect(result).toEqual(ACCESS_PROFILE);
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("managed_clusters_get_upgrade_profile handler returns the profile", async () => {
    const mock = makeFetch([jsonResponse(UPGRADE_PROFILE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "managed_clusters_get_upgrade_profile");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg1", resourceName: "cluster1" });
    expect(result).toEqual(UPGRADE_PROFILE);
  });
});

describe("Zod schemas", () => {
  test("ManagedClustersGetInput rejects unknown properties", () => {
    expect(
      ManagedClustersGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", resourceName: "c", extra: 1 })
        .success
    ).toBe(false);
  });

  test("ManagedClustersGetInput rejects an empty resource name", () => {
    expect(
      ManagedClustersGetInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", resourceName: "" }).success
    ).toBe(false);
  });

  test("ManagedClustersCreateOrUpdateInput requires the body and a location", () => {
    expect(
      ManagedClustersCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "c",
      }).success
    ).toBe(false);
    expect(
      ManagedClustersCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "c",
        body: {},
      }).success
    ).toBe(false);
    expect(
      ManagedClustersCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        resourceName: "c",
        body: { location: "location1" },
      }).success
    ).toBe(true);
  });
});
