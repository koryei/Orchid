import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Cluster,
  type ClusterCodeVersionsListResult,
  type ClusterListResult,
  type ClusterUpdateParameters,
  type FetchLike,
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

const CLUSTER: Cluster = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ServiceFabric/clusters/myCluster",
  location: "eastus",
  name: "myCluster",
  properties: {
    managementEndpoint: "https://myCluster.eastus.cloudapp.azure.com:19080",
    nodeTypes: [
      {
        clientConnectionEndpointPort: 19000,
        httpGatewayEndpointPort: 19007,
        isPrimary: true,
        name: "nt1vm",
        vmInstanceCount: 5,
      },
    ],
    reliabilityLevel: "Silver",
  },
  type: "Microsoft.ServiceFabric/clusters",
};

const CLUSTER_LIST: ClusterListResult = { nextLink: "", value: [CLUSTER] };

const VERSIONS: ClusterCodeVersionsListResult = {
  value: [
    {
      id: "subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/environments/Windows/clusterVersions/6.1.480.9494",
      name: "6.1.480.9494",
      properties: { codeVersion: "6.1.480.9494", environment: "Windows" },
      type: "Microsoft.ServiceFabric/locations/environments/clusterVersions",
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.ServiceFabric/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.ServiceFabric/clusters/read", origin: "user" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("clustersList interpolates and encodes the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    const result = await client.clustersList({ subscriptionId: "sub id" });
    expect(result).toEqual(CLUSTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.ServiceFabric/clusters");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
  });

  test("clusterVersionsGet targets the location-scoped version path", async () => {
    const { fetch, calls } = mockFetch(() => json(VERSIONS));
    const client = new OrchidClient({ fetch });
    const result = await client.clusterVersionsGet({
      subscriptionId: "sub",
      location: "eastus",
      clusterVersion: "6.1.480.9494",
    });
    expect(result).toEqual(VERSIONS);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/clusterVersions/6.1.480.9494"
    );
  });

  test("clusterVersionsListByEnvironment and GetByEnvironment build the environment path", async () => {
    const { fetch, calls } = mockFetch(() => json(VERSIONS));
    const client = new OrchidClient({ fetch });
    await client.clusterVersionsListByEnvironment({ subscriptionId: "sub", location: "eastus", environment: "Linux" });
    await client.clusterVersionsGetByEnvironment({
      subscriptionId: "sub",
      location: "eastus",
      environment: "Windows",
      clusterVersion: "6.1.480.9494",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/environments/Linux/clusterVersions"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/environments/Windows/clusterVersions/6.1.480.9494"
    );
  });

  test("clustersGet sends the bearer token and reads the cluster", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.clustersGet({
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster"
    );
  });

  test("clustersCreate issues PUT with the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersCreate({
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
      body: CLUSTER,
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("clustersUpdate issues PATCH with update parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    const body: ClusterUpdateParameters = { tags: { a: "b" }, properties: { reliabilityLevel: "Bronze" } };
    await client.clustersUpdate({
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
      body,
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("clustersDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersDelete({
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("clustersListByResourceGroup keeps the lowercase resourcegroups segment", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch });
    await client.clustersListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "resRg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourcegroups/resRg/providers/Microsoft.ServiceFabric/clusters"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.clustersGet({ subscriptionId: "sub", resourceGroupName: "resRg", clusterName: "myCluster" })
    ).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "503", message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400", message: "bad" } }, 400));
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
    expect(() => client.buildUrl("/providers/Microsoft.ServiceFabric/operations")).toThrow("Unsupported protocol");
    expect(() => client.clustersList({ subscriptionId: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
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
    expect(keys).toHaveLength(11);
    expect(keys).toContain("GET /providers/Microsoft.ServiceFabric/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.ServiceFabric/register/action" }] };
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

  test("clusters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("clusters_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("clusters_get", {
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("clusters_create forwards the typed body and serializes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("clusters_create", {
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
      body: CLUSTER,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CLUSTER));
    expect(calls[0]?.method).toBe("PUT");
  });

  test("clusters_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "clusters_delete");
    if (!tool) {
      throw new Error("clusters_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("cluster_versions_get_by_environment returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(VERSIONS)).fetch }));
    const ok = await server.callTool("cluster_versions_get_by_environment", {
      subscriptionId: "sub",
      location: "eastus",
      environment: "Windows",
      clusterVersion: "6.1.480.9494",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(VERSIONS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
