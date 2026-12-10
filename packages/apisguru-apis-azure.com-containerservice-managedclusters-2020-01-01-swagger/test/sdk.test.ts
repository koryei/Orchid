import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const CLUSTER = "clustername1";
const POOL = "agentpool1";
const CLUSTER_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${CLUSTER}`;
const REF = { subscriptionId: SUB, resourceGroupName: RG, resourceName: CLUSTER };

describe("SDK endpoint manifest", () => {
  test("covers all 21 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(21);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "POST", "PATCH", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain(`GET ${CLUSTER_BASE.replace(SUB, "{subscriptionId}").replace(RG, "{resourceGroupName}").replace(CLUSTER, "{resourceName}")}/upgradeProfiles/default`);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
  });
});

describe("OrchidClient", () => {
  test("operationsList sends api-version and decodes the payload", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerService/managedClusters/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.operationsList()).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managedClustersGet and managedClustersListByResourceGroup build ARM paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER, location: "eastus" }));
    const client = createClient({ fetch, subscriptionId: SUB });
    const cluster = await client.managedClustersGet({ resourceGroupName: RG, resourceName: CLUSTER });
    expect(cluster.name).toBe(CLUSTER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_BASE);
    await client.managedClustersListByResourceGroup(RG);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters`
    );
    await client.managedClustersList();
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.ContainerService/managedClusters`
    );
  });

  test("managedClustersUpdateTags PATCHes the JSON body", async () => {
    const body = { tags: { tier: "production" } };
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER, tags: body.tags }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.managedClustersUpdateTags(REF, body);
    expect(result.tags).toEqual({ tier: "production" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_BASE);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("managedClustersCreateOrUpdate PUTs and accepts 201", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER, location: "eastus" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.managedClustersCreateOrUpdate(REF, { location: "eastus" });
    expect(created.location).toBe("eastus");
    expect(calls[0]?.method).toBe("PUT");
  });

  test("agent pool operations address the nested pool path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/agentPools")
        ? json({ value: [{ name: POOL }] })
        : json({ name: POOL, properties: { count: 3 } })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const pools = await client.agentPoolsList(REF);
    expect(pools.value?.[0]?.name).toBe(POOL);
    const pool = await client.agentPoolsGet({ ...REF, agentPoolName: POOL });
    expect(pool.properties?.count).toBe(3);
    await client.agentPoolsCreateOrUpdate({ ...REF, agentPoolName: POOL }, { properties: { count: 3 } });
    await client.agentPoolsGetUpgradeProfile({ ...REF, agentPoolName: POOL });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_BASE}/agentPools/${POOL}`);
    expect(calls[2]?.method).toBe("PUT");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${CLUSTER_BASE}/agentPools/${POOL}/upgradeProfiles/default`);
  });

  test("credential and access profile helpers POST to the cluster", async () => {
    const { fetch, calls } = mockFetch(() => json({ kubeconfigs: [{ name: "clusterUser", value: "abc" }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const admin = await client.managedClustersListClusterAdminCredentials(REF);
    expect(admin.kubeconfigs?.[0]?.name).toBe("clusterUser");
    await client.managedClustersListClusterUserCredentials(REF);
    await client.managedClustersListClusterMonitoringUserCredentials(REF);
    await client.managedClustersGetAccessProfile(REF, "clusterUser");
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${CLUSTER_BASE}/accessProfiles/clusterUser/listCredential`);
  });

  test("accepted and empty responses resolve to undefined", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 202 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.managedClustersDelete(REF)).resolves.toBeUndefined();
    await expect(client.agentPoolsDelete({ ...REF, agentPoolName: POOL })).resolves.toBeUndefined();
    await expect(client.managedClustersRotateClusterCertificates(REF)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("reset helpers POST their request bodies", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.managedClustersResetAADProfile(REF, { clientAppID: "c", serverAppID: "s" });
    await client.managedClustersResetServicePrincipalProfile(REF, { clientId: "c" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_BASE}/resetAADProfile`);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ clientId: "c" });
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, unsafe path params and missing subscription ids", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers/Microsoft.ContainerService/operations")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.managedClustersList()).toThrow("subscriptionId");
    expect(() =>
      client.managedClustersGet({ subscriptionId: SUB, resourceGroupName: "rg1/../x", resourceName: CLUSTER })
    ).toThrow("Unsafe path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("managed_clusters_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_clusters_get");
    if (!tool) {
      throw new Error("managed_clusters_get tool missing");
    }
    const result = await tool.handler(REF);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: CLUSTER }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_BASE);
  });

  test("agent_pools_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("agent_pools_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("agent_pools_create_or_update", {
      resourceGroupName: RG,
      resourceName: CLUSTER,
      agentPoolName: POOL,
      body: { properties: { count: 3 } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
