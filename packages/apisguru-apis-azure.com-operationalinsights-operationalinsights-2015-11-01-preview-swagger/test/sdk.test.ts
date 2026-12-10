import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUB = "00000000-0000-0000-0000-00000000000";
const RG = "oiautorest6685";
const WS = "AzTest2170";

const WORKSPACE: Workspace = {
  id: `/subscriptions/${SUB}/resourcegroups/${RG}/providers/microsoft.operationalinsights/workspaces/${WS}`,
  location: "australiasoutheast",
  name: WS,
  properties: {
    customerId: "bc089d7b-485c-4aff-a71e-c00f362d8d2f",
    provisioningState: "Succeeded",
    retentionInDays: 30,
    sku: { name: "pernode" },
    source: "Azure",
  },
  tags: { tag1: "val1" },
  type: "Microsoft.OperationalInsights/workspaces",
};

const WORKSPACE_LIST: WorkspaceListResult = { value: [WORKSPACE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.OperationalInsights/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.OperationalInsights/workspaces",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}",
      "PATCH /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources/{dataSourceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources/{dataSourceName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/dataSources/{dataSourceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/intelligencePacks",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/intelligencePacks/{intelligencePackName}/Disable",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/intelligencePacks/{intelligencePackName}/Enable",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices",
      "DELETE /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices/{linkedServiceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices/{linkedServiceName}",
      "PUT /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/linkedServices/{linkedServiceName}",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/managementGroups",
      "POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/sharedKeys",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/usages",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getWorkspace builds the ARM path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getWorkspace({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    expect(result).toEqual(WORKSPACE);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.OperationalInsights/workspaces/${WS}`
    );
    expect(url.searchParams.get("api-version")).toBe("2015-11-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listWorkspaces returns the workspace collection", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE_LIST));
    const client = createClient({ fetch });
    const result = await client.listWorkspaces({ subscriptionId: SUB });
    expect(result.value?.length).toBe(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.OperationalInsights/workspaces`
    );
  });

  test("createOrUpdateWorkspace sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateWorkspace({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
      body: { location: "australiasoutheast", properties: { sku: { name: "PerNode" } } },
    });
    expect(result.name).toBe(WS);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "australiasoutheast",
      properties: { sku: { name: "PerNode" } },
    });
  });

  test("updateWorkspace issues PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    const client = new OrchidClient({ fetch });
    await client.updateWorkspace({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
      body: { properties: { retentionInDays: 30 } },
    });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteWorkspace tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteWorkspace({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listDataSources sends $filter and $skiptoken", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    await client.listDataSources({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
      filter: "kind='WindowsEvent'",
      skiptoken: "AzTestDSWE7191",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/dataSources")).toBe(true);
    expect(url.searchParams.get("$filter")).toBe("kind='WindowsEvent'");
    expect(url.searchParams.get("$skiptoken")).toBe("AzTestDSWE7191");
  });

  test("createOrUpdateDataSource encodes the data source name", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "WindowsEvent", properties: {} }));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateDataSource({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
      dataSourceName: "Az Test/DS",
      body: { kind: "WindowsEvent", properties: { eventLogName: "windowsEvent1" } },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/dataSources/Az%20Test%2FDS")).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("shared keys and intelligence pack toggles use POST", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/sharedKeys")
        ? json({ primarySharedKey: "primary", secondarySharedKey: "secondary" })
        : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS };
    const keys = await client.getSharedKeys(params);
    expect(keys.primarySharedKey).toBe("primary");
    await client.enableIntelligencePack({ ...params, intelligencePackName: "ChangeTracking" });
    await client.disableIntelligencePack({ ...params, intelligencePackName: "ChangeTracking" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/intelligencePacks/ChangeTracking/Enable")).toBe(
      true
    );
    expect(
      new URL(calls[2]?.url ?? "").pathname.endsWith("/intelligencePacks/ChangeTracking/Disable")
    ).toBe(true);
  });

  test("listUsages and listIntelligencePacks decode JSON arrays", async () => {
    const { fetch } = mockFetch((url) =>
      url.pathname.endsWith("/usages")
        ? json({ value: [{ currentValue: 0, limit: 524288000, unit: "Bytes" }] })
        : json([{ displayName: "Log Management", enabled: true, name: "LogManagement" }])
    );
    const client = new OrchidClient({ fetch });
    const params = { subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS };
    const usages = await client.listUsages(params);
    expect(usages.value?.[0]?.unit).toBe("Bytes");
    const packs = await client.listIntelligencePacks(params);
    expect(packs[0]?.name).toBe("LogManagement");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(WORKSPACE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkspaces({ subscriptionId: SUB })).resolves.toEqual(WORKSPACE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getWorkspace({ subscriptionId: SUB, resourceGroupName: RG, workspaceName: WS })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.OperationalInsights/operations")).toThrow(
      "Unsupported protocol"
    );
    const ok = new OrchidClient();
    expect(() =>
      ok.getWorkspace({ subscriptionId: "", resourceGroupName: RG, workspaceName: WS })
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
    await expect(client.listOperations({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(21);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(21);
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.OperationalInsights/workspaces/{workspaceName}/sharedKeys");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("workspaces_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WORKSPACE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_get");
    if (!tool) {
      throw new Error("workspaces_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WORKSPACE));
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("workspaces_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("workspaces_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tool serialises the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workspaces_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      workspaceName: WS,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(21);
  });
});
