import { describe, expect, test } from "bun:test";
import {
  ApiError,
  BatchAIClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  ClustersCreateInput,
  JobsListInput,
  MCP_TOOLS,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const CLUSTER = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/clusters/demo_cluster",
  name: "demo_cluster",
  type: "Microsoft.BatchAI/Clusters",
  location: "eastus",
  properties: {
    vmSize: "STANDARD_NC6",
    provisioningState: "succeeded",
    allocationState: "steady",
    currentNodeCount: 1,
  },
};

const JOB = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/jobs/demo_job",
  name: "demo_job",
  type: "Microsoft.BatchAI/Jobs",
  location: "eastus",
  properties: {
    cluster: { id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/clusters/demo_cluster" },
    nodeCount: 1,
    stdOutErrPathPrefix: "$AZ_BATCHAI_MOUNT_ROOT/azfiles",
    executionState: "running",
  },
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
  test("SDK_ENDPOINTS covers all 22 BatchAI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.BatchAI/operations")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/clusters")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.BatchAI/locations/{location}/usages")).toBe(
      true
    );
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/clusters/{clusterName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/terminate"
      )
    ).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(22);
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
    expect(findTool("batchai_jobs_terminate")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs/{jobName}/terminate"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.BatchAI/jobs", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/jobs");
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

describe("BatchAIClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.BatchAI/clusters/read" }], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.BatchAI/clusters/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.BatchAI/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01");
  });

  test("listClusters forwards $filter, $select and maxresults", async () => {
    const mock = makeFetch([jsonResponse({ value: [CLUSTER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listClusters({
      subscriptionId: "sub-1",
      filter: "properties/vmSize eq 'STANDARD_NC6'",
      select: "properties",
      maxResults: 10,
    });

    expect(result?.value?.[0]?.name).toBe("demo_cluster");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.BatchAI/clusters");
    expect(url.searchParams.get("$filter")).toBe("properties/vmSize eq 'STANDARD_NC6'");
    expect(url.searchParams.get("$select")).toBe("properties");
    expect(url.searchParams.get("maxresults")).toBe("10");
  });

  test("listUsages resolves the location path parameter", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ unit: "Count", currentValue: 1, limit: 20, name: { value: "Clusters" } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({ subscriptionId: "sub-1", location: "eastus" });

    expect(result?.value?.[0]?.limit).toBe(20);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.BatchAI/locations/eastus/usages"
    );
  });

  test("createCluster PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER, 200)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      location: "eastus",
      properties: { vmSize: "STANDARD_NC6", userAccountSettings: { adminUserName: "admin" } },
    };
    const result = await client.createCluster({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      clusterName: "demo_cluster",
      body,
    });

    expect(result?.name).toBe("demo_cluster");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/clusters/demo_cluster"
    );
  });

  test("updateCluster issues a PATCH with the update body", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const client = new BatchAIClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.updateCluster({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      clusterName: "demo_cluster",
      body: { properties: { scaleSettings: { manual: { targetNodeCount: 2 } } } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("deleteCluster accepts a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteCluster({ subscriptionId: "sub-1", resourceGroupName: "rg", clusterName: "demo_cluster" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getCluster returns cluster properties", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCluster({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      clusterName: "demo_cluster",
    });

    expect(result?.properties?.provisioningState).toBe("succeeded");
  });

  test("listClusterRemoteLoginInformation posts and returns node ports", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ ipAddress: "13.84.190.124", nodeId: "tvm-1", port: 50000 }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listClusterRemoteLoginInformation({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      clusterName: "demo_cluster",
    });

    expect(result?.value?.[0]?.port).toBe(50000);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/clusters/demo_cluster/listRemoteLoginInformation"
    );
  });

  test("getFileServer and createFileServer round-trip through the client", async () => {
    const fileServer = { name: "demo_nfs", properties: { provisioningState: "succeeded" } };
    const mock = makeFetch([jsonResponse(fileServer), jsonResponse(fileServer)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg", fileServerName: "demo_nfs" };

    expect((await client.getFileServer(scope))?.name).toBe("demo_nfs");
    await client.createFileServer({
      ...scope,
      body: { location: "eastus", properties: undefined },
    });

    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[1]?.method).toBe("PUT");
    expect(mock.calls[1]?.body).toBe(JSON.stringify({ location: "eastus" }));
  });

  test("deleteFileServer accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteFileServer({ subscriptionId: "sub-1", resourceGroupName: "rg", fileServerName: "demo_nfs" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("createJob PUTs the job body and returns the job", async () => {
    const mock = makeFetch([jsonResponse(JOB, 202)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createJob({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      jobName: "demo_job",
      body: {
        location: "eastus",
        properties: {
          cluster: { id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.BatchAI/clusters/demo_cluster" },
          nodeCount: 1,
          stdOutErrPathPrefix: "$AZ_BATCHAI_MOUNT_ROOT/azfiles",
        },
      },
    });

    expect(result?.name).toBe("demo_job");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("getJob and listJobsByResourceGroup hit the job endpoints", async () => {
    const mock = makeFetch([jsonResponse(JOB), jsonResponse({ value: [JOB] })]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg", jobName: "demo_job" };

    expect((await client.getJob(scope))?.properties?.executionState).toBe("running");
    const list = await client.listJobsByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "rg" });
    expect(list?.value?.length).toBe(1);
  });

  test("listOutputFiles posts the output directory query parameters", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "stdout.txt", isDirectory: false, properties: { contentLength: 32 } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOutputFiles({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      jobName: "demo_job",
      outputdirectoryid: "stdouterr",
      directory: ".",
      linkexpiryinminutes: 60,
      maxResults: 100,
    });

    expect(result?.value?.[0]?.name).toBe("stdout.txt");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("outputdirectoryid")).toBe("stdouterr");
    expect(url.searchParams.get("directory")).toBe(".");
    expect(url.searchParams.get("linkexpiryinminutes")).toBe("60");
    expect(url.searchParams.get("maxresults")).toBe("100");
  });

  test("listJobRemoteLoginInformation and terminateJob post to job sub-routes", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ ipAddress: "10.0.0.1", nodeId: "n1", port: 22 }] }), emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg", jobName: "demo_job" };

    const info = await client.listJobRemoteLoginInformation(scope);
    expect(info?.value?.[0]?.ipAddress).toBe("10.0.0.1");
    await client.terminateJob(scope);

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/listRemoteLoginInformation");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/terminate");
  });

  test("listJobs uses the configured subscription id when omitted from params", async () => {
    const mock = makeFetch([jsonResponse({ value: [JOB] })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: "sub-9" });
    await client.listJobs({ subscriptionId: "" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/subscriptions/sub-9/providers/Microsoft.BatchAI/jobs");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getCluster({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      clusterName: "demo_cluster",
    });

    expect(result?.name).toBe("demo_cluster");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listClusters({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });

  test("aborts on timeout and surfaces the abort error", async () => {
    const slowFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => resolve(jsonResponse({})), 50);
      });
    const client = createClient({
      fetch: slowFetch as typeof globalThis.fetch,
      timeoutMs: 1,
      maxRetries: 0,
      baseDelayMs: 1,
    });

    await expect(client.listOperations()).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("batchai_clusters_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [CLUSTER] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "batchai_clusters_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1", maxResults: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("maxresults")).toBe("5");
  });

  test("batchai_clusters_create handler sends the cluster body", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "batchai_clusters_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      clusterName: "demo_cluster",
      body: { location: "eastus", properties: { vmSize: "STANDARD_NC6", userAccountSettings: { adminUserName: "admin" } } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("STANDARD_NC6");
  });

  test("batchai_clusters_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "batchai_clusters_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      clusterName: "demo_cluster",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("batchai_jobs_terminate handler posts and reports termination", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "batchai_jobs_terminate");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg", jobName: "demo_job" });
    expect(result).toEqual({ terminated: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("batchai_jobs_get handler returns the job entity", async () => {
    const mock = makeFetch([jsonResponse(JOB)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "batchai_jobs_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg", jobName: "demo_job" });
    expect(result).toEqual(JOB);
  });

  test("batchai_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "batchai_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("batchai_usage_list handler resolves the location", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "batchai_usage_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    await entry.handler({ subscriptionId: "sub-1", location: "westus" });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.BatchAI/locations/westus/usages"
    );
  });
});

describe("Zod schemas", () => {
  test("JobsListInput rejects unknown properties", () => {
    expect(JobsListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("JobsListInput rejects an empty subscription id", () => {
    expect(JobsListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ClustersCreateInput requires a location on the body", () => {
    expect(
      ClustersCreateInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", clusterName: "c", body: {} }).success
    ).toBe(false);
    expect(
      ClustersCreateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        clusterName: "c",
        body: { location: "eastus" },
      }).success
    ).toBe(true);
  });
});
