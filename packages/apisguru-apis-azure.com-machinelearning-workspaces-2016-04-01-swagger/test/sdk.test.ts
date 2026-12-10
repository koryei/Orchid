import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Workspace,
  type WorkspaceKeysResponse,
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

const WORKSPACE: Workspace = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearning/workspaces/ws",
  location: "East US",
  name: "ws",
  properties: {
    creationTime: "2017-03-01T23:14:37.0707808Z",
    keyVaultIdentifierId: "kvid",
    ownerEmail: "abc@microsoft.com",
    studioEndpoint: "https://studioapi.azureml.net",
    userStorageAccountId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Storage/storageAccounts/sa",
    workspaceId: "00000000-1111-2222-3333-444444444444",
    workspaceState: "Enabled",
    workspaceType: "PaidStandard",
  },
  tags: { tagKey1: "TagValue1" },
  type: "Microsoft.MachineLearning/workspaces",
};

const WORKSPACE_LIST: WorkspaceListResult = { value: [WORKSPACE] };

const KEYS: WorkspaceKeysResponse = { primaryToken: "primary", secondaryToken: "secondary" };

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", workspaceName: "ws" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/workspaces/{workspaceName}/resyncStorageKeys"
    );
    expect(keys).toContain("GET /providers/Microsoft.MachineLearning/operations");
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("OrchidClient", () => {
  test("listOperations sends api-version and the bearer token", async () => {
    const payload = { value: [{ name: "Microsoft.MachineLearning/workspaces/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.MachineLearning/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-04-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listWorkspaces encodes the subscription path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE_LIST));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.listWorkspaces({ subscriptionId: "sub/one" });
    expect(result).toEqual(WORKSPACE_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%2Fone/providers/Microsoft.MachineLearning/workspaces");
  });

  test("listWorkspacesByResourceGroup builds the resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listWorkspacesByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "my rg",
    });
    expect(result.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/my%20rg/providers/Microsoft.MachineLearning/workspaces"
    );
  });

  test("getWorkspace requests the workspace resource", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    const client = new OrchidClient({ fetch });
    const result = await client.getWorkspace(SCOPE);
    expect(result).toEqual(WORKSPACE);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.MachineLearning/workspaces/ws"
    );
  });

  test("createOrUpdateWorkspace issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateWorkspace({
      ...SCOPE,
      body: { location: "East US", properties: { ownerEmail: "abc@microsoft.com" } },
    });
    expect(result.name).toBe("ws");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(
      JSON.stringify({ location: "East US", properties: { ownerEmail: "abc@microsoft.com" } })
    );
  });

  test("updateWorkspace issues PATCH with update parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    const client = new OrchidClient({ fetch });
    await client.updateWorkspace({
      ...SCOPE,
      body: { tags: { tagKey1: "TagValue1" }, properties: { workspaceState: "Disabled" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.body).toContain("\"workspaceState\":\"Disabled\"");
  });

  test("deleteWorkspace tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteWorkspace(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listWorkspaceKeys posts and returns the authorization keys", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.listWorkspaceKeys(SCOPE);
    expect(result).toEqual(KEYS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/listWorkspaceKeys")).toBe(true);
  });

  test("resyncStorageKeys posts and resolves undefined for an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.resyncStorageKeys(SCOPE);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/resyncStorageKeys")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(WORKSPACE_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listWorkspaces({ subscriptionId: "sub" })).resolves.toEqual(WORKSPACE_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getWorkspace(SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.MachineLearning/operations")).toThrow(
      "Unsupported protocol"
    );
    const http = new OrchidClient();
    expect(() => http.getWorkspace({ ...SCOPE, workspaceName: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(WORKSPACE_LIST));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence");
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
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("workspaces_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WORKSPACE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_list");
    if (!tool) {
      throw new Error("workspaces_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WORKSPACE_LIST));
  });

  test("workspaces_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workspaces_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("workspaces_get", SCOPE);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("workspaces_create_or_update rejects a body without location", async () => {
    const { fetch } = mockFetch(() => json(WORKSPACE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("workspaces_create_or_update", {
      ...SCOPE,
      body: { properties: { ownerEmail: "abc@microsoft.com" } },
    });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("body.location");
    const ok = await server.callTool("workspaces_create_or_update", {
      ...SCOPE,
      body: { location: "East US", properties: { ownerEmail: "abc@microsoft.com" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(WORKSPACE));
  });

  test("workspaces_list_workspace_keys returns the tokens, unknown tools error", async () => {
    const { fetch } = mockFetch(() => json(KEYS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("workspaces_list_workspace_keys", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}")).toEqual(KEYS);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("workspaces_delete serialises the empty result as null", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workspaces_delete");
    if (!tool) {
      throw new Error("workspaces_delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("workspaces_resync_storage_keys posts to the resync path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("workspaces_resync_storage_keys", SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/resyncStorageKeys")).toBe(true);
  });
});
