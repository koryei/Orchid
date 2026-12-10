import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AgentPool,
  type CredentialResults,
  type FetchLike,
  type ManagedCluster,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const CLUSTER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ContainerService/managedClusters/{resourceName}";

const CLUSTER_PATH =
  "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1";

const CLUSTER: ManagedCluster = {
  id: CLUSTER_PATH,
  location: "location1",
  name: "cluster1",
  properties: { dnsPrefix: "dnsprefix1", kubernetesVersion: "1.9.6", provisioningState: "Succeeded" },
  tags: { tier: "production" },
  type: "Microsoft.ContainerService/ManagedClusters",
};

const AGENT_POOL: AgentPool = {
  id: `${CLUSTER_PATH}/agentPools/agentpool1`,
  name: "agentpool1",
  properties: { count: 3, maxPods: 110, osType: "Linux", provisioningState: "Succeeded" },
  type: "Microsoft.ContainerService/managedClusters/agentPools",
};

const CREDENTIALS: CredentialResults = {
  kubeconfigs: [{ name: "clusterUser", value: "Y29uZmln" }],
};

const CLUSTER_INPUT = {
  subscriptionId: "sub1",
  resourceGroupName: "rg1",
  resourceName: "cluster1",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("GET /providers/Microsoft.ContainerService/operations");
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`PUT ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${CLUSTER_TEMPLATE}`);
    expect(keys).toContain(`POST ${CLUSTER_TEMPLATE}/accessProfiles/{roleName}/listCredential`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}/agentPools/{agentPoolName}/upgradeProfiles/default`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}/upgradeProfiles/default`);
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
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("managedClustersList and listByResourceGroup target the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [CLUSTER] }));
    const client = createClient({ fetch });
    await client.managedClustersList({ subscriptionId: "sub1" });
    await client.managedClustersListByResourceGroup({ subscriptionId: "sub1", resourceGroupName: "rg1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub1/providers/Microsoft.ContainerService/managedClusters"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub1/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters"
    );
  });

  test("managedClustersGet encodes path params and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.managedClustersGet({
      subscriptionId: "sub 1",
      resourceGroupName: "rg1",
      resourceName: "cluster1",
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%201/resourceGroups/rg1/providers/Microsoft.ContainerService/managedClusters/cluster1"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("managedClustersCreateOrUpdate sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersCreateOrUpdate({ ...CLUSTER_INPUT, body: CLUSTER });
    expect(result.name).toBe("cluster1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("managedClustersUpdateTags issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const result = await client.managedClustersUpdateTags({
      ...CLUSTER_INPUT,
      body: { tags: { tier: "testing" } },
    });
    expect(result.tags).toEqual({ tier: "production" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tier: "testing" } });
  });

  test("managedClustersDelete tolerates an empty 202 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await expect(client.managedClustersDelete(CLUSTER_INPUT)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("agent pool operations use the nested agent pool path", async () => {
    const { fetch, calls } = mockFetch(() => json(AGENT_POOL));
    const client = new OrchidClient({ fetch });
    const params = { ...CLUSTER_INPUT, agentPoolName: "agentpool1" };
    expect(await client.agentPoolsGet(params)).toEqual(AGENT_POOL);
    expect(await client.agentPoolsCreateOrUpdate({ ...params, body: AGENT_POOL })).toEqual(AGENT_POOL);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/agentPools/agentpool1`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
  });

  test("credential list operations POST to the documented endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(CREDENTIALS));
    const client = new OrchidClient({ fetch });
    expect(await client.managedClustersListClusterAdminCredentials(CLUSTER_INPUT)).toEqual(CREDENTIALS);
    expect(await client.managedClustersListClusterUserCredentials(CLUSTER_INPUT)).toEqual(CREDENTIALS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/listClusterAdminCredential`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/listClusterUserCredential`);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[1]?.method).toBe("POST");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.managedClustersGet(CLUSTER_INPUT)).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "404", message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.managedClustersGet(CLUSTER_INPUT)).rejects.toThrow("HTTP 404");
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
    expect(() =>
      client.managedClustersGet({ subscriptionId: "", resourceGroupName: "rg1", resourceName: "c" })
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
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain(`POST ${CLUSTER_TEMPLATE}/resetAADProfile`);
    expect(keys).toContain(`GET ${CLUSTER_TEMPLATE}/availableAgentPoolVersions`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ContainerService/operations/read" }] };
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
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("managed_clusters_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("managed_clusters_get", CLUSTER_INPUT);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create-or-update cluster tool forwards a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("managed_clusters_create_or_update", {
      ...CLUSTER_INPUT,
      body: CLUSTER,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CLUSTER));
    expect(calls[0]?.method).toBe("PUT");
    const badBody = await server.callTool("managed_clusters_create_or_update", {
      ...CLUSTER_INPUT,
      body: { properties: { unknownField: true } },
    });
    expect(badBody.isError).toBe(true);
    expect(server.listTools()).toHaveLength(20);
  });

  test("delete agent pool handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "agent_pools_delete");
    if (!tool) {
      throw new Error("agent_pools_delete tool missing");
    }
    const result = await tool.handler({ ...CLUSTER_INPUT, agentPoolName: "agentpool1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/agentPools/agentpool1`);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(unknown.content[0]?.text).toContain("Unknown tool");
  });
});
