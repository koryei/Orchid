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

const SUB = "subid1";
const RG = "rg1";
const CLUSTER = "clustername1";
const POOL = "agentpool1";
const CLUSTER_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.ContainerService/managedClusters/${CLUSTER}`;
const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(21);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.ContainerService/managedClusters");
    expect(keys).toContain(`PUT ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}/agentPools`);
    expect(keys).toContain(`PUT ${CLUSTER_TEMPLATE}/agentPools/{agentPoolName}`);
    expect(keys).toContain(`POST ${CLUSTER_TEMPLATE}/accessProfiles/{roleName}/listCredential`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}/availableAgentPoolVersions`);
    expect(keys).toContain(`POST ${CLUSTER_TEMPLATE}/resetAADProfile`);
    expect(keys).toContain(`POST ${CLUSTER_TEMPLATE}/resetServicePrincipalProfile`);
    expect(keys).toContain(`POST ${CLUSTER_TEMPLATE}/rotateClusterCertificates`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}/upgradeProfiles/default`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("has unique operation ids", () => {
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and decodes the response", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerService/managedClusters/read", origin: "user" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listOperations();
    expect(result).toEqual(payload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/providers/Microsoft.ContainerService/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getManagedCluster interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER, location: "eastus" }));
    const client = createClient({ fetch });
    const cluster = await client.getManagedCluster(SUB, RG, CLUSTER);
    expect(cluster.name).toBe(CLUSTER);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_BASE);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateManagedCluster sends a JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER }, 201));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const created = await client.createOrUpdateManagedCluster(SUB, RG, CLUSTER, {
      location: "eastus",
      tags: { tier: "production" },
    });
    expect(created.name).toBe(CLUSTER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus", tags: { tier: "production" } });
  });

  test("deleteManagedCluster tolerates empty 204 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteManagedCluster(SUB, RG, CLUSTER)).resolves.toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_BASE);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("agent pool operations hit nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/upgradeProfiles/default")
        ? json({ properties: { kubernetesVersion: "1.12.8", osType: "Linux" } })
        : json({ value: [{ name: POOL }] })
    );
    const client = new OrchidClient({ fetch });
    const pools = await client.listAgentPools(SUB, RG, CLUSTER);
    expect(pools.value?.[0]?.name).toBe(POOL);
    const upgrade = await client.getAgentPoolUpgradeProfile(SUB, RG, CLUSTER, POOL);
    expect(upgrade.properties?.kubernetesVersion).toBe("1.12.8");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_BASE}/agentPools`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_BASE}/agentPools/${POOL}/upgradeProfiles/default`);
  });

  test("credential operations use POST without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({ kubeconfigs: [{ name: "clusterUser", value: "abc" }] }));
    const client = new OrchidClient({ fetch });
    const creds = await client.listClusterAdminCredentials(SUB, RG, CLUSTER);
    expect(creds.kubeconfigs?.[0]?.name).toBe("clusterUser");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_BASE}/listClusterAdminCredential`);
  });

  test("resetAadProfile posts the AAD payload", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.resetAadProfile(SUB, RG, CLUSTER, { clientAppID: "c", serverAppID: "s" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ clientAppID: "c", serverAppID: "s" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ value: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ContainerService/operations")).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => httpClient.getManagedCluster("", RG, CLUSTER)).toThrow("Missing path parameter: subscriptionId");
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("managed_clusters_get handler forwards validated path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: CLUSTER }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("managed_clusters_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_BASE);
  });

  test("managed_clusters_get handler rejects invalid input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("managed_clusters_get", { subscriptionId: SUB });
    expect(result.isError).toBe(true);
  });

  test("agent_pools_create_or_update handler sends the pool body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POOL }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("agent_pools_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      resourceName: CLUSTER,
      agentPoolName: POOL,
      body: { properties: { count: 3, vmSize: "Standard_DS1_v2" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { count: 3, vmSize: "Standard_DS1_v2" } });
  });

  test("HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("managed_clusters_list", { subscriptionId: SUB });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-azure.com-containerservice-managedclusters-2019-10-01-swagger");
  });
});
