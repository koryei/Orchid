import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MachineLearningClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  MachineLearningComputeListByWorkspaceInput,
  WorkspacesCreateOrUpdateInput,
  WorkspacesUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const WORKSPACE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/ws",
  location: "eastus2euap",
  name: "ws",
  type: "Microsoft.MachineLearningServices/workspaces",
  sku: { name: "Enterprise", tier: "Enterprise" },
  properties: {
    friendlyName: "HelloName",
    description: "test description",
    provisioningState: "Succeeded",
  },
};

const COMPUTE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/ws/computes/compute123",
  location: "eastus",
  name: "compute123",
  type: "Microsoft.MachineLearningServices/workspaces/computes",
  properties: { computeType: "AmlCompute", provisioningState: "Succeeded" },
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
  test("SDK_ENDPOINTS covers all 22 Machine Learning Services operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.MachineLearningServices/operations")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/Quotas")
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/updateQuotas"
      )
    ).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages")
    ).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes")
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces")).toBe(
      true
    );
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces/skus")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces"
      )
    ).toBe(true);
    const workspacePath =
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}";
    for (const method of ["DELETE", "GET", "PATCH", "PUT"]) {
      expect(keys.has(`${method} ${workspacePath}`)).toBe(true);
    }
    const computePath = `${workspacePath}/computes/{computeName}`;
    expect(keys.has(`GET ${workspacePath}/computes`)).toBe(true);
    for (const method of ["DELETE", "GET", "PATCH", "PUT"]) {
      expect(keys.has(`${method} ${computePath}`)).toBe(true);
    }
    expect(keys.has(`POST ${computePath}/listKeys`)).toBe(true);
    expect(keys.has(`POST ${computePath}/listNodes`)).toBe(true);
    expect(keys.has(`GET ${workspacePath}/features`)).toBe(true);
    expect(keys.has(`POST ${workspacePath}/listKeys`)).toBe(true);
    expect(keys.has(`POST ${workspacePath}/resyncKeys`)).toBe(true);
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
    expect(findTool("machinelearning_workspaces_get")?.path).toContain("/workspaces/{workspaceName}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and keeps slashes between segments", () => {
    expect(sanitizePathParam("/subscriptions/abc/resourceGroups/rg")).toBe(
      "/subscriptions/abc/resourceGroups/rg"
    );
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("MachineLearningClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.MachineLearningServices/workspaces/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.MachineLearningServices/workspaces/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MachineLearningServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2019-11-01");
  });

  test("listQuotas resolves the location path", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ id: "/subscriptions/sub-1/quotas/Standard_D", limit: 48 }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listQuotas({ subscriptionId: "sub-1", location: "eastus" });

    expect(result?.value?.[0]?.limit).toBe(48);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.MachineLearningServices/locations/eastus/Quotas"
    );
  });

  test("updateQuotas POSTs the quota body", async () => {
    const body = { value: [{ id: "/quotas/x", limit: 100, unit: "Count" as const }] };
    const mock = makeFetch([jsonResponse({ value: [{ id: "/quotas/x", limit: 100, status: "Success" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateQuotas({ subscriptionId: "sub-1", location: "eastus", body });

    expect(result?.value?.[0]?.status).toBe("Success");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.MachineLearningServices/locations/eastus/updateQuotas"
    );
  });

  test("listUsages and listVmSizes hit their location endpoints", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ currentValue: 7, limit: 100, unit: "Count" }] }),
      jsonResponse({ amlCompute: [{ name: "Standard_D2_v2", vCPUs: 2, memoryGB: 7 }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const usages = await client.listUsages({ subscriptionId: "sub-1", location: "eastus" });
    const sizes = await client.listVmSizes({ subscriptionId: "sub-1", location: "eastus" });

    expect(usages?.value?.[0]?.currentValue).toBe(7);
    expect(sizes?.amlCompute?.[0]?.vCPUs).toBe(2);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/locations/eastus/usages");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/locations/eastus/vmSizes");
  });

  test("listWorkspacesBySubscription forwards $skiptoken", async () => {
    const mock = makeFetch([jsonResponse({ value: [WORKSPACE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWorkspacesBySubscription({ subscriptionId: "sub-1", skipToken: "token-1" });

    expect(result?.value?.[0]?.name).toBe("ws");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.MachineLearningServices/workspaces");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
  });

  test("listSkus and listWorkspacesByResourceGroup hit the expected paths", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "Basic", tier: "Basic" }] }),
      jsonResponse({ value: [WORKSPACE] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const skus = await client.listSkus({ subscriptionId: "sub-1" });
    const workspaces = await client.listWorkspacesByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
    });

    expect(skus?.value?.[0]?.tier).toBe("Basic");
    expect(workspaces?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.MachineLearningServices/workspaces/skus"
    );
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces"
    );
  });

  test("getWorkspace returns the workspace envelope", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE)]);
    const client = new MachineLearningClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.getWorkspace({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
    });

    expect(result?.properties?.friendlyName).toBe("HelloName");
    expect(mock.calls[0]?.url).toStartWith(
      "https://example.test/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/ws"
    );
  });

  test("createOrUpdateWorkspace PUTs the JSON body", async () => {
    const body = { location: "eastus", properties: { friendlyName: "HelloName" } };
    const mock = makeFetch([jsonResponse(WORKSPACE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateWorkspace({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      body,
    });

    expect(result?.name).toBe("ws");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateWorkspace PATCHes the update body", async () => {
    const mock = makeFetch([jsonResponse({ ...WORKSPACE, properties: { friendlyName: "New friendly name" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateWorkspace({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      body: { properties: { friendlyName: "New friendly name" } },
    });

    expect(result?.properties?.friendlyName).toBe("New friendly name");
    expect(mock.calls[0]?.method).toBe("PATCH");
  });

  test("deleteWorkspace accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteWorkspace({ subscriptionId: "sub-1", resourceGroupName: "rg", workspaceName: "ws" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listComputes forwards $skiptoken on the computes path", async () => {
    const mock = makeFetch([jsonResponse({ value: [COMPUTE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listComputes({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      skipToken: "tok",
    });

    expect(result?.value?.[0]?.name).toBe("compute123");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toEndWith("/workspaces/ws/computes");
    expect(url.searchParams.get("$skiptoken")).toBe("tok");
  });

  test("deleteCompute sends underlyingResourceAction", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteCompute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "compute123",
      underlyingResourceAction: "Delete",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("underlyingResourceAction")).toBe("Delete");
  });

  test("getCompute and updateCompute target the compute path", async () => {
    const mock = makeFetch([jsonResponse(COMPUTE), jsonResponse(COMPUTE)]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "compute123",
    };
    const got = await client.getCompute(scope);
    const updated = await client.updateCompute({ ...scope, body: { properties: { scaleSettings: { maxNodeCount: 2 } } } });

    expect(got?.properties?.computeType).toBe("AmlCompute");
    expect(updated?.name).toBe("compute123");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[1]?.method).toBe("PATCH");
  });

  test("createOrUpdateCompute PUTs the compute payload", async () => {
    const body = { location: "eastus", properties: { computeType: "AKS" as const } };
    const mock = makeFetch([jsonResponse(COMPUTE, 200)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateCompute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "compute123",
      body,
    });

    expect(result?.name).toBe("compute123");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("listComputeKeys and listComputeNodes POST to nested resources", async () => {
    const mock = makeFetch([
      jsonResponse({ computeType: "AKS", adminKubeConfig: "admin", userKubeConfig: "user" }),
      jsonResponse({ computeType: "AmlCompute", nodes: [{ nodeId: "node-1", port: 50000 }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "compute123",
    };
    const keys = await client.listComputeKeys(scope);
    const nodes = await client.listComputeNodes(scope);

    expect(keys?.computeType).toBe("AKS");
    expect(nodes?.nodes?.[0]?.port).toBe(50000);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/computes/compute123/listKeys");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toEndWith("/computes/compute123/listNodes");
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("listWorkspaceFeatures, listWorkspaceKeys and resyncWorkspaceKeys work", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ id: "feature-1", displayName: "Feature" }] }),
      jsonResponse({ userStorageKey: "key", appInsightsInstrumentationKey: "ai" }),
      emptyResponse(200),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "rg", workspaceName: "ws" };
    const features = await client.listWorkspaceFeatures(scope);
    const keys = await client.listWorkspaceKeys(scope);
    await client.resyncWorkspaceKeys(scope);

    expect(features?.value?.[0]?.id).toBe("feature-1");
    expect(keys?.userStorageKey).toBe("key");
    expect(new URL(mock.calls[2]?.url ?? "").pathname).toEndWith("/workspaces/ws/resyncKeys");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(WORKSPACE)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getWorkspace({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
    });

    expect(result?.name).toBe("ws");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.getWorkspace({ subscriptionId: "sub-1", resourceGroupName: "rg", workspaceName: "ws" })
    ).rejects.toBeInstanceOf(ApiError);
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

    await expect(
      client.getWorkspace({ subscriptionId: "", resourceGroupName: "rg", workspaceName: "ws" })
    ).rejects.toThrow("subscriptionId is required");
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
});

describe("MCP tool handlers", () => {
  test("machinelearning_workspaces_create_or_update handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE, 200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "machinelearning_workspaces_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      body: { location: "eastus", properties: { friendlyName: "HelloName" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("machinelearning_workspaces_get handler returns the workspace", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "machinelearning_workspaces_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg", workspaceName: "ws" });
    expect(result).toEqual(WORKSPACE);
  });

  test("machinelearning_computes_list_keys handler returns secrets", async () => {
    const mock = makeFetch([jsonResponse({ computeType: "AKS", imagePullSecretName: "secret" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "machinelearning_computes_list_keys");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "compute123",
    });
    expect(result).toEqual({ computeType: "AKS", imagePullSecretName: "secret" });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("machinelearning_workspaces_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "machinelearning_workspaces_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg", workspaceName: "ws" });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("machinelearning_computes_update handler sends the scale settings body", async () => {
    const mock = makeFetch([jsonResponse(COMPUTE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "machinelearning_computes_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "compute123",
      body: { properties: { scaleSettings: { maxNodeCount: 3 } } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("maxNodeCount");
  });
});

describe("Zod schemas", () => {
  test("WorkspacesCreateOrUpdateInput rejects unknown properties", () => {
    expect(
      WorkspacesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        workspaceName: "ws",
        body: {},
        unexpected: true,
      }).success
    ).toBe(false);
  });

  test("MachineLearningComputeListByWorkspaceInput rejects an empty workspace name", () => {
    expect(
      MachineLearningComputeListByWorkspaceInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        workspaceName: "",
      }).success
    ).toBe(false);
  });

  test("WorkspacesUpdateInput requires a body", () => {
    expect(
      WorkspacesUpdateInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", workspaceName: "ws" }).success
    ).toBe(false);
    expect(
      WorkspacesUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        workspaceName: "ws",
        body: { properties: { friendlyName: "n" } },
      }).success
    ).toBe(true);
  });
});
