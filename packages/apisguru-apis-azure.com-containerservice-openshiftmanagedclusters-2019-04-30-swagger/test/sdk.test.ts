import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type OpenShiftManagedCluster,
  type OpenShiftManagedClusterAADIdentityProvider,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "rg1";
const CLUSTER_NAME = "clustername1";
const CLUSTER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/openShiftManagedClusters/${CLUSTER_NAME}`;
const AAD_PROVIDER: OpenShiftManagedClusterAADIdentityProvider = {
  kind: "AADIdentityProvider",
  clientId: "clientId",
  tenantId: "tenantId",
};
const CLUSTER: OpenShiftManagedCluster = {
  id: CLUSTER_PATH,
  location: "location1",
  name: CLUSTER_NAME,
  properties: {
    agentPoolProfiles: [
      { count: 2, name: "infra", osType: "Linux", role: "infra", subnetCidr: "10.0.0.0/24", vmSize: "Standard_D4s_v3" },
    ],
    authProfile: { identityProviders: [{ name: "Azure AD", provider: AAD_PROVIDER }] },
    masterPoolProfile: { count: 3, subnetCidr: "10.0.0.0/24", vmSize: "Standard_D4s_v3" },
    networkProfile: { vnetCidr: "10.0.0.0/8" },
    openShiftVersion: "v3.11",
    provisioningState: "Succeeded",
    routerProfiles: [{ name: "default" }],
  },
  tags: { tier: "production" },
  type: "Microsoft.ContainerService/OpenShiftManagedClusters",
};
const CLUSTER_LIST = { value: [CLUSTER] };

interface Recorded {
  url: URL;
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
      url,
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

const CLUSTER_PARAMS = { resourceGroupName: RESOURCE_GROUP, resourceName: CLUSTER_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(6);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(6);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(6);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("OpenShiftManagedClusters_CreateOrUpdate");
    expect(SDK_ENDPOINTS.map((entry) => entry.method).sort()).toEqual([
      "DELETE",
      "GET",
      "GET",
      "GET",
      "PATCH",
      "PUT",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listClusters requests the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listClusters();
    expect(result.value?.[0]?.name).toBe(CLUSTER_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-04-30");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listClustersByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listClustersByResourceGroup(RESOURCE_GROUP);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/openShiftManagedClusters`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-04-30");
  });

  test("getCluster uses the fully interpolated cluster path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const cluster = await client.getCluster(CLUSTER_PARAMS);
    expect(cluster.properties?.openShiftVersion).toBe("v3.11");
    expect(calls[0]?.url.pathname).toBe(CLUSTER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateCluster sends the PUT body and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body: OpenShiftManagedCluster = {
      location: "location1",
      properties: { openShiftVersion: "v3.11" },
    };
    const created = await client.createOrUpdateCluster(CLUSTER_PARAMS, body);
    expect(created.name).toBe(CLUSTER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateClusterTags uses PATCH and deleteCluster tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateClusterTags(CLUSTER_PARAMS, { tags: { tier: "testing" } });
    expect(updated.tags).toEqual({ tier: "production" });
    const deleted = await client.deleteCluster(CLUSTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tier: "testing" } });
  });

  test("deleteCluster accepts 202 Accepted with an empty body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteCluster(CLUSTER_PARAMS)).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getCluster(CLUSTER_PARAMS)).resolves.toEqual(CLUSTER);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ error: { code: "ServiceUnavailable" } }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listClusters().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceUnavailable" } });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getCluster(CLUSTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listClusters()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getCluster(CLUSTER_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("open_shift_managed_clusters_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "open_shift_managed_clusters_get");
    if (!tool) {
      throw new Error("open_shift_managed_clusters_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: CLUSTER_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLUSTER));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("open_shift_managed_clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("open_shift_managed_clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      resourceName: CLUSTER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update tags and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, resourceName: CLUSTER_NAME };
    const created = await server.callTool("open_shift_managed_clusters_create_or_update", {
      ...base,
      parameters: { location: "location1", properties: { openShiftVersion: "v3.11" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CLUSTER_NAME);
    const updated = await server.callTool("open_shift_managed_clusters_update_tags", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("open_shift_managed_clusters_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("listing tools dispatch to the subscription and resource group endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("open_shift_managed_clusters_list", { subscriptionId: SUB_ID });
    await server.callTool("open_shift_managed_clusters_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.ContainerService/openShiftManagedClusters`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ContainerService/openShiftManagedClusters`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
