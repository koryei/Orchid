import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type CheckUpdateResponse,
  type FetchLike,
  type OperationalizationCluster,
  type OperationalizationClusterCredentials,
  type PaginatedOperationalizationClustersList,
  type UpdateSystemResponse,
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

const CLUSTER: OperationalizationCluster = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningCompute/operationalizationClusters/myCluster",
  location: "West US",
  name: "myCluster",
  properties: {
    clusterType: "ACS",
    containerService: {
      agentCount: 2,
      agentVmSize: "Standard_D2_v2",
      orchestratorType: "Kubernetes",
      orchestratorProperties: { servicePrincipal: { clientId: "cid", secret: "sec" } },
      systemServices: ["Scoring", "Batch"],
    },
    provisioningState: "Succeeded",
  },
  tags: { key1: "alpha" },
  type: "Microsoft.MachineLearningCompute/operationalizationClusters",
};

const CLUSTER_LIST: PaginatedOperationalizationClustersList = {
  nextLink: "https://the.next/link",
  value: [CLUSTER],
};

const CREDENTIALS: OperationalizationClusterCredentials = {
  containerRegistry: { loginServer: "mycluster.azurecr.io", password: "pw" },
  storageAccount: { primaryKey: "pk", resourceId: "storage-id" },
};

const CHECK_UPDATE: CheckUpdateResponse = { updatesAvailable: "Yes" };

const UPDATE_SYSTEM: UpdateSystemResponse = {
  updateStartedOn: "2017-05-04T07:12:28.191Z",
  updateCompletedOn: "2017-05-04T07:13:28.191Z",
  updateStatus: "Completed",
};

const CLUSTER_BASE =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningCompute/operationalizationClusters/myCluster";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.MachineLearningCompute/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningCompute/operationalizationClusters",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/checkUpdate",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/listKeys",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/updateSystem",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAvailableOperations hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.MachineLearningCompute/register/action" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listAvailableOperations();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MachineLearningCompute/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listBySubscriptionId interpolates and encodes the subscription id plus skiptoken", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = createClient({ fetch });
    const result = await client.listBySubscriptionId({ subscriptionId: "sub id", skiptoken: "tok" });
    expect(result).toEqual(CLUSTER_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.MachineLearningCompute/operationalizationClusters"
    );
    expect(url.searchParams.get("$skiptoken")).toBe("tok");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01-preview");
  });

  test("listByResourceGroup builds the resource group collection path", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningCompute/operationalizationClusters"
    );
  });

  test("get uses GET on the cluster path and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.get({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      clusterName: "myCluster",
    });
    expect(result).toEqual(CLUSTER);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_BASE);
  });

  test("createOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      clusterName: "myCluster",
      parameters: CLUSTER,
    });
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(CLUSTER);
  });

  test("update issues PATCH with only tags", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch });
    await client.update({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      clusterName: "myCluster",
      parameters: { tags: { key1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
  });

  test("delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.delete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      clusterName: "myCluster",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("checkUpdate, listKeys and updateSystem POST to their action paths", async () => {
    const payloads: unknown[] = [CHECK_UPDATE, CREDENTIALS, UPDATE_SYSTEM];
    const { fetch, calls } = mockFetch((_url, _init, call) => json(payloads[call - 1]));
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: "sub", resourceGroupName: "rg", clusterName: "myCluster" };
    expect(await client.checkUpdate(params)).toEqual(CHECK_UPDATE);
    expect(await client.listKeys(params)).toEqual(CREDENTIALS);
    expect(await client.updateSystem(params)).toEqual(UPDATE_SYSTEM);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${CLUSTER_BASE}/checkUpdate`,
      `${CLUSTER_BASE}/listKeys`,
      `${CLUSTER_BASE}/updateSystem`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: "sub", resourceGroupName: "rg", clusterName: "myCluster" })
    ).resolves.toEqual(CLUSTER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAvailableOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listAvailableOperations()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAvailableOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/providers/Microsoft.MachineLearningCompute/operations")
    ).toThrow("Unsupported protocol");
    expect(() =>
      client.get({ subscriptionId: "", resourceGroupName: "rg", clusterName: "myCluster" })
    ).toThrow("Missing required path parameter");
  });

  test("blocks CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CLUSTER));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Evil: 1" });
    await expect(client.listAvailableOperations()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAvailableOperations({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain("GET /providers/Microsoft.MachineLearningCompute/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningCompute/operationalizationClusters/{clusterName}/listKeys"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_available_operations handler executes the SDK call", async () => {
    const payload = {
      value: [{ name: "Microsoft.MachineLearningCompute/operationalizationClusters/read" }],
    };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find(
      (entry) => entry.name === "machine_learning_compute_list_available_operations"
    );
    if (!tool) {
      throw new Error("list_available_operations tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("cluster get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("operationalization_clusters_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("operationalization_clusters_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      clusterName: "myCluster",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_by_resource_group returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(CLUSTER_LIST)).fetch })
    );
    const ok = await server.callTool("operationalization_clusters_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(CLUSTER_LIST));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operationalization_clusters_delete");
    if (!tool) {
      throw new Error("delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      clusterName: "myCluster",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("create_or_update handler sends the PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("operationalization_clusters_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      clusterName: "myCluster",
      parameters: {
        location: "West US",
        tags: { key1: "alpha" },
        properties: {
          clusterType: "ACS",
          containerService: {
            orchestratorType: "Kubernetes",
            orchestratorProperties: { servicePrincipal: { clientId: "cid", secret: "sec" } },
          },
        },
      },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CLUSTER));
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "West US",
      tags: { key1: "alpha" },
      properties: {
        clusterType: "ACS",
        containerService: {
          orchestratorType: "Kubernetes",
          orchestratorProperties: { servicePrincipal: { clientId: "cid", secret: "sec" } },
        },
      },
    });
  });
});
