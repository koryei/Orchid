import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ComputeResource,
  type FetchLike,
  type ListWorkspaceKeysResult,
  type Workspace,
  type WorkspaceListResult,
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

const WORKSPACE: Workspace = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/ws",
  location: "eastus2euap",
  name: "ws",
  properties: { friendlyName: "HelloName", provisioningState: "Succeeded" },
  type: "Microsoft.MachineLearningServices/workspaces",
};

const COMPUTE: ComputeResource = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/ws/computes/c1",
  location: "eastus",
  name: "c1",
  properties: { computeType: "AmlCompute", provisioningState: "Succeeded" },
  type: "Microsoft.MachineLearningServices/workspaces/computes",
};

const WORKSPACE_KEYS: ListWorkspaceKeysResult = {
  appInsightsInstrumentationKey: "00000000-0000-0000-0000-000000000000",
  userStorageKey: "storage-key",
  userStorageResourceId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sa",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(18);
    expect(keys).toContain("GET /providers/Microsoft.MachineLearningServices/operations");
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/usages"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/locations/{location}/vmSizes"
    );
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningServices/workspaces"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}/listNodes"
    );
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.MachineLearningServices/workspaces/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MachineLearningServices/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-11-19");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("usagesList and virtualMachineSizesList interpolate encoded location params", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.usagesList({ subscriptionId: "sub id", location: "eastus" });
    await client.virtualMachineSizesList({ subscriptionId: "sub id", location: "eastus" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.MachineLearningServices/locations/eastus/usages"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub%20id/providers/Microsoft.MachineLearningServices/locations/eastus/vmSizes"
    );
  });

  test("workspacesListBySubscription and workspacesListByResourceGroup forward the skip token", async () => {
    const payload: WorkspaceListResult = { nextLink: "next", value: [WORKSPACE] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await client.workspacesListBySubscription({ subscriptionId: "sub", skipToken: "tok" });
    await client.workspacesListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.MachineLearningServices/workspaces"
    );
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$skiptoken")).toBe("tok");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces"
    );
    expect(new URL(calls[1]?.url ?? "").searchParams.has("$skiptoken")).toBe(false);
  });

  test("workspacesGet sends the bearer token and returns the workspace", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.workspacesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
    });
    expect(result).toEqual(WORKSPACE);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/ws"
    );
  });

  test("workspacesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.workspacesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      body: { location: "eastus2euap" },
    });
    expect(result.name).toBe("ws");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus2euap" });
  });

  test("workspacesUpdate issues PATCH and workspacesDelete tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(WORKSPACE) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.workspacesUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      body: { properties: { friendlyName: "New" } },
    });
    const deleted = await client.workspacesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(deleted).toBeUndefined();
  });

  test("machineLearningComputeListByWorkspace and Get hit the compute paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [COMPUTE] }) : json(COMPUTE)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.machineLearningComputeListByWorkspace({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
    });
    const single = await client.machineLearningComputeGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "c1",
    });
    expect(list.value?.[0]?.name).toBe("c1");
    expect(single.properties?.computeType).toBe("AmlCompute");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearningServices/workspaces/ws/computes/c1"
    );
  });

  test("machineLearningComputeDelete sends underlyingResourceAction", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch });
    await client.machineLearningComputeDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "c1",
      underlyingResourceAction: "Detach",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("DELETE");
    expect(url.searchParams.get("underlyingResourceAction")).toBe("Detach");
  });

  test("compute listKeys/listNodes and workspace listKeys/resyncKeys use POST", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call < 4 ? json(call === 1 ? { computeType: "AKS" } : call === 2 ? { computeType: "AmlCompute" } : WORKSPACE_KEYS) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.machineLearningComputeListKeys({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "c1",
    });
    await client.machineLearningComputeListNodes({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "c1",
    });
    await client.workspacesListKeys({ subscriptionId: "sub", resourceGroupName: "rg", workspaceName: "ws" });
    await client.workspacesResyncKeys({ subscriptionId: "sub", resourceGroupName: "rg", workspaceName: "ws" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toEndWith("/computes/c1/listKeys");
    expect(new URL(calls[1]?.url ?? "").pathname).toEndWith("/computes/c1/listNodes");
    expect(new URL(calls[2]?.url ?? "").pathname).toEndWith("/workspaces/ws/listKeys");
    expect(new URL(calls[3]?.url ?? "").pathname).toEndWith("/workspaces/ws/resyncKeys");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COMPUTE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.machineLearningComputeGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        workspaceName: "ws",
        computeName: "c1",
      })
    ).resolves.toEqual(COMPUTE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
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
    expect(() => client.buildUrl("/providers/Microsoft.MachineLearningServices/operations")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      client.workspacesGet({ subscriptionId: "", resourceGroupName: "rg", workspaceName: "ws" })
    ).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    expect(keys).toHaveLength(18);
    expect(new Set(keys).size).toBe(18);
    expect(keys).toContain("GET /providers/Microsoft.MachineLearningServices/operations");
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningServices/workspaces/{workspaceName}/computes/{computeName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.MachineLearningServices/workspaces/read" }] };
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

  test("workspaces_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workspaces_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("workspaces_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      workspaceName: "ws",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("workspaces_create_or_update returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(WORKSPACE)).fetch }));
    const ok = await server.callTool("workspaces_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      body: { location: "eastus2euap" },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(WORKSPACE));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(18);
  });

  test("machine_learning_compute_delete requires underlyingResourceAction", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "machine_learning_compute_delete");
    if (!tool) {
      throw new Error("machine_learning_compute_delete tool missing");
    }
    const invalid = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "c1",
    });
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
      computeName: "c1",
      underlyingResourceAction: "Delete",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("workspaces_list_keys handler serializes the key payload", async () => {
    const { fetch } = mockFetch(() => json(WORKSPACE_KEYS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workspaces_list_keys", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      workspaceName: "ws",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WORKSPACE_KEYS));
  });
});
