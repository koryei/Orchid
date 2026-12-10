import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Cluster,
  type ClusterListResult,
  type ClusterResourceParams,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  id: "/subscriptions/sub/resourcegroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster",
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
    upgradeMode: "Manual",
  },
  type: "Microsoft.ServiceFabric/clusters",
};

const CLUSTER_PARAMS: ClusterResourceParams = {
  subscriptionId: "sub",
  resourceGroupName: "resRg",
  clusterName: "myCluster",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(11);
    expect(keys).toContain("GET /providers/Microsoft.ServiceFabric/operations");
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/clusters");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/clusterVersions/{clusterVersion}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.ServiceFabric/locations/{location}/environments/{environment}/clusterVersions/{clusterVersion}"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters"
    );
    for (const method of ["DELETE", "GET", "PATCH", "PUT"]) {
      expect(keys).toContain(
        `${method} /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ServiceFabric/clusters/{clusterName}`
      );
    }
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = {
      value: [{ name: "Microsoft.ServiceFabric/clusters/read", display: { provider: "Microsoft ServiceFabric" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.ServiceFabric/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("clustersListByResourceGroup interpolates and encodes path params", async () => {
    const payload: ClusterListResult = { value: [CLUSTER] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.clustersListByResourceGroup({
      subscriptionId: "sub id",
      resourceGroupName: "res/Rg",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourcegroups/res%2FRg/providers/Microsoft.ServiceFabric/clusters"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-02-01");
  });

  test("cluster version queries build the location and environment paths", async () => {
    const payload = { value: [{ name: "6.1.480.9494", properties: { environment: "Windows" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await client.clusterVersionsList({ subscriptionId: "sub", location: "eastus" });
    await client.clusterVersionsGet({
      subscriptionId: "sub",
      location: "eastus",
      clusterVersion: "6.1.480.9494",
    });
    await client.clusterVersionsListByEnvironment({
      subscriptionId: "sub",
      location: "eastus",
      environment: "Windows",
    });
    await client.clusterVersionsGetByEnvironment({
      subscriptionId: "sub",
      location: "eastus",
      environment: "Linux",
      clusterVersion: "6.1.187.1",
    });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/clusterVersions",
      "/subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/clusterVersions/6.1.480.9494",
      "/subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/environments/Windows/clusterVersions",
      "/subscriptions/sub/providers/Microsoft.ServiceFabric/locations/eastus/environments/Linux/clusterVersions/6.1.187.1",
    ]);
  });

  test("clustersGet uses GET on the cluster path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.clustersGet(CLUSTER_PARAMS);
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/resRg/providers/Microsoft.ServiceFabric/clusters/myCluster"
    );
  });

  test("clustersCreate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersCreate(CLUSTER_PARAMS, CLUSTER);
    expect(result.name).toBe("myCluster");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("clustersUpdate issues PATCH with the update body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 202));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersUpdate(CLUSTER_PARAMS, { tags: { a: "b" } });
    expect(result.properties?.reliabilityLevel).toBe("Silver");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("clustersDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersDelete(CLUSTER_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clustersGet(CLUSTER_PARAMS)).resolves.toEqual(CLUSTER);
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
    const { fetch, calls } = mockFetch(() => json({ error: { code: "400" } }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.clustersList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.ServiceFabric/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.clustersList({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF sequences injected into header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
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
    expect(MCP_TOOLS).toHaveLength(11);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(11);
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
    const payload = { value: [{ name: "Microsoft.ServiceFabric/clusters/write" }] };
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
    const { fetch } = mockFetch(() => json({ error: { code: "401" } }, 401));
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

  test("clusters_list_by_resource_group returns serialized data and unknown tools error", async () => {
    const payload: ClusterListResult = { value: [CLUSTER] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("clusters_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "resRg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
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

  test("clusters_create handler forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 200));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "clusters_create");
    if (!tool) {
      throw new Error("clusters_create tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "resRg",
      clusterName: "myCluster",
      body: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });
});
