import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Workspace,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "myResourceGroup";
const WORKSPACE_NAME = "testworkspace";
const WORKSPACE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearning/workspaces/${WORKSPACE_NAME}`;
const WORKSPACE: Workspace = {
  id: WORKSPACE_PATH,
  location: "East US",
  name: WORKSPACE_NAME,
  properties: {
    ownerEmail: "abc@microsoft.com",
    studioEndpoint: "https://studioapi.azureml.net",
    userStorageAccountId:
      "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/myResourceGroup/providers/Microsoft.Storage/storageAccounts/teststorage",
    workspaceId: "00000000-1111-2222-3333-444444444444",
    workspaceState: "Enabled",
    workspaceType: "PaidStandard",
  },
  sku: { name: "Enterprise", tier: "Enterprise" },
  tags: { tagKey1: "TagValue1" },
  type: "Microsoft.MachineLearning/workspaces",
};
const WORKSPACE_LIST = { value: [WORKSPACE] };
const WORKSPACE_KEYS = { primaryToken: "primary-mock", secondaryToken: "secondary-mock" };
const OPERATIONS = {
  value: [
    {
      display: { provider: "Microsoft Machine Learning", resource: "workspaces", operation: "read" },
      name: "Microsoft.MachineLearning/workspaces/read",
    },
  ],
};

interface Recorded {
  url: URL;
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
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const WORKSPACE_PARAMS = { resourceGroupName: RESOURCE_GROUP, workspaceName: WORKSPACE_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(9);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(9);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toContain("Workspaces_ResyncStorageKeys");
  });
});

describe("OrchidClient", () => {
  test("listOperations requests the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.name).toBe("Microsoft.MachineLearning/workspaces/read");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.MachineLearning/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listWorkspaces and listWorkspacesByResourceGroup hit their subscription paths", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listWorkspaces();
    const grouped = await client.listWorkspacesByResourceGroup(RESOURCE_GROUP);
    expect(all.value?.[0]?.name).toBe(WORKSPACE_NAME);
    expect(grouped.value?.[0]?.location).toBe("East US");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.MachineLearning/workspaces`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearning/workspaces`
    );
    expect(calls[1]?.url.searchParams.get("api-version")).toBe("2019-10-01");
  });

  test("getWorkspace interpolates path params and createOrUpdateWorkspace sends the PUT body", async () => {
    const { fetch, calls } = mockFetch((_url, init) => json(WORKSPACE, init?.method === "PUT" ? 201 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getWorkspace(WORKSPACE_PARAMS);
    expect(fetched.name).toBe(WORKSPACE_NAME);
    const created = await client.createOrUpdateWorkspace(WORKSPACE_PARAMS, {
      location: "East US",
      properties: { ownerEmail: "abc@microsoft.com", userStorageAccountId: "sa" },
      sku: { name: "Enterprise" },
    });
    expect(created.sku?.name).toBe("Enterprise");
    expect(calls[0]?.url.pathname).toBe(WORKSPACE_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "East US",
      properties: { ownerEmail: "abc@microsoft.com", userStorageAccountId: "sa" },
      sku: { name: "Enterprise" },
    });
  });

  test("updateWorkspace uses PATCH and deleteWorkspace tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WORKSPACE, 202)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateWorkspace(WORKSPACE_PARAMS, { tags: { Category: "Marketing" } });
    expect(updated.location).toBe("East US");
    const deleted = await client.deleteWorkspace(WORKSPACE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { Category: "Marketing" } });
  });

  test("listWorkspaceKeys and resyncStorageKeys post to their workspace sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listWorkspaceKeys") ? json(WORKSPACE_KEYS) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.listWorkspaceKeys(WORKSPACE_PARAMS);
    expect(keys.primaryToken).toBe("primary-mock");
    await client.resyncStorageKeys(WORKSPACE_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WORKSPACE_PATH}/listWorkspaceKeys`,
      `${WORKSPACE_PATH}/resyncStorageKeys`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["POST", "POST"]);
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(WORKSPACE)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getWorkspace(WORKSPACE_PARAMS)).resolves.toEqual(WORKSPACE);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getWorkspace(WORKSPACE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(WORKSPACE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getWorkspace(WORKSPACE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("workspaces_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(WORKSPACE));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "workspaces_get");
    if (!tool) {
      throw new Error("workspaces_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(WORKSPACE));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("workspaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workspaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(WORKSPACE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, workspaceName: WORKSPACE_NAME };
    const created = await server.callTool("workspaces_create_or_update", {
      ...base,
      workspace: { location: "East US", sku: { name: "Enterprise", tier: "Enterprise" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(WORKSPACE_NAME);
    const updated = await server.callTool("workspaces_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("workspaces_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("key, resync and listing tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listWorkspaceKeys")) return json(WORKSPACE_KEYS);
      if (url.pathname.endsWith("/resyncStorageKeys")) return new Response(null, { status: 200 });
      if (url.pathname === "/providers/Microsoft.MachineLearning/operations") return json(OPERATIONS);
      return json(WORKSPACE_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, workspaceName: WORKSPACE_NAME };
    await server.callTool("workspaces_list_workspace_keys", base);
    await server.callTool("workspaces_resync_storage_keys", base);
    await server.callTool("workspaces_list", { subscriptionId: SUB_ID });
    await server.callTool("workspaces_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    await server.callTool("operations_list", {});
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${WORKSPACE_PATH}/listWorkspaceKeys`,
      `${WORKSPACE_PATH}/resyncStorageKeys`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.MachineLearning/workspaces`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearning/workspaces`,
      "/providers/Microsoft.MachineLearning/operations",
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
