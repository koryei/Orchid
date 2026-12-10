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
  MachineLearningComputeDeleteInput,
  UsagesListInput,
  WorkspacesCreateOrUpdateInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const WORKSPACE = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.MachineLearningServices/workspaces/ws-1",
  location: "eastus2euap",
  name: "ws-1",
  type: "Microsoft.MachineLearningServices/workspaces",
  properties: {
    creationTime: "2017-03-01T23:14:37.0707808Z",
    description: "test description",
    friendlyName: "HelloName",
    provisioningState: "Succeeded",
  },
};

const COMPUTE = {
  id: "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.MachineLearningServices/workspaces/ws-1/computes/compute123",
  location: "eastus",
  name: "compute123",
  type: "Microsoft.MachineLearningServices/workspaces/computes",
  properties: {
    computeType: "AKS",
    description: "some compute",
    provisioningState: "Succeeded",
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
  test("SDK_ENDPOINTS covers all 18 Machine Learning Services operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(18);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.MachineLearningServices/operations")).toBe(true);
    expect(
      keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes"
      )
    ).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces")).toBe(
      true
    );
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listKeys"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/resyncKeys"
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
    expect(findTool("aml_workspaces_get")?.operationId).toBe("Workspaces_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages", {
        subscriptionId: "sub-1",
        location: "eastus",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.MachineLearningServices/locations/eastus/usages");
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
    expect(url.searchParams.get("api-version")).toBe("2019-05-01");
  });

  test("listUsages forwards expandChildren and skip token", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ currentValue: 7, limit: 100 }], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listUsages({
      subscriptionId: "sub-1",
      location: "eastus",
      expandChildren: "true",
      skipToken: "token-1",
    });

    expect(result?.value?.[0]?.currentValue).toBe(7);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.MachineLearningServices/locations/eastus/usages");
    expect(url.searchParams.get("expandChildren")).toBe("true");
    expect(url.searchParams.get("$skiptoken")).toBe("token-1");
  });

  test("listVmSizes returns the VM size list", async () => {
    const mock = makeFetch([jsonResponse({ amlCompute: [{ name: "Standard_F2s_v2", vCPUs: 2 }] })]);
    const client = new MachineLearningClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.listVmSizes({ subscriptionId: "sub-1", location: "eastus" });

    expect(result?.amlCompute?.[0]?.name).toBe("Standard_F2s_v2");
    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
  });

  test("listWorkspacesByResourceGroup forwards the skip token", async () => {
    const mock = makeFetch([jsonResponse({ value: [WORKSPACE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWorkspacesByResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      skipToken: "tok",
    });

    expect(result?.value?.[0]?.properties?.friendlyName).toBe("HelloName");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$skiptoken")).toBe("tok");
  });

  test("listWorkspacesBySubscription hits the subscription scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [WORKSPACE] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWorkspacesBySubscription({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.MachineLearningServices/workspaces"
    );
  });

  test("getWorkspace returns the workspace document", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWorkspace({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
    });

    expect(result?.name).toBe("ws-1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.MachineLearningServices/workspaces/ws-1"
    );
  });

  test("createOrUpdateWorkspace PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { location: "eastus", properties: { friendlyName: "HelloName" } };
    const result = await client.createOrUpdateWorkspace({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      body,
    });

    expect(result?.location).toBe("eastus2euap");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("updateWorkspace PATCHes the update parameters", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateWorkspace({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      body: { properties: { friendlyName: "New friendly name" } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("New friendly name");
  });

  test("deleteWorkspace accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteWorkspace({ subscriptionId: "sub-1", resourceGroupName: "rg-1", workspaceName: "ws-1" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("listComputes returns the paginated compute list", async () => {
    const mock = makeFetch([jsonResponse({ value: [COMPUTE], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listComputes({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
    });

    expect(result?.value?.[0]?.name).toBe("compute123");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.MachineLearningServices/workspaces/ws-1/computes"
    );
  });

  test("deleteCompute forwards underlyingResourceAction", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteCompute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
      underlyingResourceAction: "Detach",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("underlyingResourceAction")).toBe("Detach");
  });

  test("getCompute returns the compute resource", async () => {
    const mock = makeFetch([jsonResponse(COMPUTE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getCompute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
    });

    expect(result?.properties?.computeType).toBe("AKS");
  });

  test("updateCompute PATCHes scale settings", async () => {
    const mock = makeFetch([jsonResponse(COMPUTE)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateCompute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
      body: { properties: { scaleSettings: { maxNodeCount: 1, minNodeCount: 0 } } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("maxNodeCount");
  });

  test("createOrUpdateCompute PUTs the compute definition", async () => {
    const mock = makeFetch([jsonResponse(COMPUTE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateCompute({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
      body: { location: "eastus", properties: { computeType: "AKS" } },
    });

    expect(result?.name).toBe("compute123");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("listComputeKeys posts to listKeys", async () => {
    const mock = makeFetch([jsonResponse({ computeType: "AKS", adminKubeConfig: "cfg" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listComputeKeys({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
    });

    expect(result?.computeType).toBe("AKS");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/computes/compute123/listKeys");
  });

  test("listComputeNodes posts to listNodes", async () => {
    const mock = makeFetch([jsonResponse({ computeType: "AmlCompute", nodes: [{ ipAddress: "13.84.190.124", port: 50000 }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listComputeNodes({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
    });

    expect(result?.nodes?.[0]?.port).toBe(50000);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/computes/compute123/listNodes");
  });

  test("listWorkspaceKeys returns the workspace key bundle", async () => {
    const mock = makeFetch([jsonResponse({ userStorageKey: "key", containerRegistryCredentials: { username: "u" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWorkspaceKeys({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
    });

    expect(result?.userStorageKey).toBe("key");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/workspaces/ws-1/listKeys");
  });

  test("resyncWorkspaceKeys posts to resyncKeys", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.resyncWorkspaceKeys({ subscriptionId: "sub-1", resourceGroupName: "rg-1", workspaceName: "ws-1" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toEndWith("/workspaces/ws-1/resyncKeys");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [WORKSPACE] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listWorkspacesBySubscription({ subscriptionId: "sub-1" });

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

  test("rejects an empty workspace name before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.getWorkspace({ subscriptionId: "sub-1", resourceGroupName: "rg-1", workspaceName: "" })
    ).rejects.toThrow("workspaceName is required");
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
  test("aml_workspaces_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "aml_workspaces_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
  });

  test("aml_workspaces_create_or_update handler sends the workspace body", async () => {
    const mock = makeFetch([jsonResponse(WORKSPACE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "aml_workspaces_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      body: { location: "eastus", properties: { friendlyName: "HelloName" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("HelloName");
  });

  test("aml_computes_delete handler resolves a 202", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "aml_computes_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
      underlyingResourceAction: "Delete",
    });
    expect(result).toEqual({ deleted: true, underlyingResourceAction: "Delete" });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("aml_computes_list_keys handler returns the secrets bundle", async () => {
    const mock = makeFetch([jsonResponse({ computeType: "AKS", imagePullSecretName: "secret" })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "aml_computes_list_keys");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
      computeName: "compute123",
    });
    expect(result).toEqual({ computeType: "AKS", imagePullSecretName: "secret" });
  });

  test("aml_workspaces_resync_keys handler reports the resync", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "aml_workspaces_resync_keys");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      workspaceName: "ws-1",
    });
    expect(result).toEqual({ resynced: true });
  });

  test("aml_usages_list handler forwards the location", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ currentValue: 7 }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "aml_usages_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", location: "eastus" });
    expect(result).toEqual({ value: [{ currentValue: 7 }] });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toContain("/locations/eastus/usages");
  });

  test("aml_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "aml_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    expect(await entry.handler({})).toEqual({ value: [{ name: "op" }] });
  });
});

describe("Zod schemas", () => {
  test("UsagesListInput rejects unknown properties", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "eastus", unexpected: true }).success).toBe(false);
  });

  test("UsagesListInput rejects an empty location", () => {
    expect(UsagesListInput.safeParse({ subscriptionId: "s", location: "" }).success).toBe(false);
  });

  test("WorkspacesCreateOrUpdateInput requires the body", () => {
    expect(
      WorkspacesCreateOrUpdateInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", workspaceName: "ws" })
        .success
    ).toBe(false);
    expect(
      WorkspacesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        workspaceName: "ws",
        body: { location: "eastus" },
      }).success
    ).toBe(true);
  });

  test("MachineLearningComputeDeleteInput restricts underlyingResourceAction", () => {
    const base = { subscriptionId: "s", resourceGroupName: "rg", workspaceName: "ws", computeName: "c" };
    expect(MachineLearningComputeDeleteInput.safeParse({ ...base, underlyingResourceAction: "Delete" }).success).toBe(
      true
    );
    expect(MachineLearningComputeDeleteInput.safeParse({ ...base, underlyingResourceAction: "Remove" }).success).toBe(
      false
    );
  });
});
