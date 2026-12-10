import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCOUNT,
  ACCOUNT_LIST,
  ACCOUNT_NAME,
  ACCOUNT_PATH,
  API_VERSION,
  LOCATION,
  OPERATIONS,
  PROJECT,
  PROJECT_LIST,
  PROJECT_NAME,
  PROJECT_PATH,
  RESOURCE_GROUP,
  SUB_ID,
  WORKSPACE,
  WORKSPACE_LIST,
  WORKSPACE_NAME,
  WORKSPACE_PATH,
} from "./fixtures";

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

const ACCOUNT_PARAMS = { resourceGroupName: RESOURCE_GROUP, accountName: ACCOUNT_NAME } as const;
const WORKSPACE_PARAMS = { ...ACCOUNT_PARAMS, workspaceName: WORKSPACE_NAME } as const;
const PROJECT_PARAMS = { ...WORKSPACE_PARAMS, projectName: PROJECT_NAME } as const;
const PROJECTS_COLLECTION_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningExperimentation/accounts/${ACCOUNT_NAME}/workspaces${WORKSPACE_NAME}/projects`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /providers/Microsoft.MachineLearningExperimentation/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.MachineLearningExperimentation/accounts",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces{workspaceName}/projects",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearningExperimentation/accounts/{accountName}/workspaces/{workspaceName}/projects/{projectName}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(17);
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value?.[0]?.display?.resource).toBe("accounts");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.MachineLearningExperimentation/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listAccounts and listAccountsByResourceGroup scope the listing", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listAccounts();
    expect(all.value).toHaveLength(1);
    const scoped = await client.listAccountsByResourceGroup(RESOURCE_GROUP);
    expect(scoped.value?.[0]?.name).toBe(ACCOUNT_NAME);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.MachineLearningExperimentation/accounts`
    );
    expect(calls[1]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningExperimentation/accounts`
    );
  });

  test("account CRUD uses the right verbs and JSON bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const got = await client.getAccount(ACCOUNT_PARAMS);
    expect(got.properties?.seats).toBe("2");
    const created = await client.createOrUpdateAccount(ACCOUNT_PARAMS, ACCOUNT);
    expect(created.location).toBe(LOCATION);
    const updated = await client.updateAccount(ACCOUNT_PARAMS, { tags: { a: "b" } });
    expect(updated.name).toBe(ACCOUNT_NAME);
    const deleted = await client.deleteAccount(ACCOUNT_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === ACCOUNT_PATH)).toBe(true);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
  });

  test("workspace operations target the nested workspace path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      return url.pathname.endsWith("/workspaces") ? json(WORKSPACE_LIST) : json(WORKSPACE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listWorkspaces(ACCOUNT_PARAMS);
    expect(listed.value?.[0]?.name).toBe(WORKSPACE_NAME);
    await client.getWorkspace(WORKSPACE_PARAMS);
    await client.createOrUpdateWorkspace(WORKSPACE_PARAMS, WORKSPACE);
    await client.updateWorkspace(WORKSPACE_PARAMS, { properties: { friendlyName: "renamed" } });
    await client.deleteWorkspace(WORKSPACE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET /subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.MachineLearningExperimentation/accounts/${ACCOUNT_NAME}/workspaces`,
      `GET ${WORKSPACE_PATH}`,
      `PUT ${WORKSPACE_PATH}`,
      `PATCH ${WORKSPACE_PATH}`,
      `DELETE ${WORKSPACE_PATH}`,
    ]);
    expect(JSON.parse(calls[3]?.body ?? "{}")).toEqual({ properties: { friendlyName: "renamed" } });
  });

  test("project operations cover the upstream list-by-workspace path and CRUD", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      return url.pathname.endsWith("/projects") ? json(PROJECT_LIST) : json(PROJECT);
    });
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const listed = await client.listProjects(WORKSPACE_PARAMS);
    expect(listed.value?.[0]?.properties?.gitrepo).toBe("https://github.com/example/repo");
    await client.getProject(PROJECT_PARAMS);
    await client.createOrUpdateProject(PROJECT_PARAMS, PROJECT);
    await client.updateProject(PROJECT_PARAMS, { properties: { description: "new" } });
    await client.deleteProject(PROJECT_PARAMS);
    // The upstream document defines the collection path as `workspaces{workspaceName}/projects`.
    expect(calls[0]?.url.pathname).toBe(PROJECTS_COLLECTION_PATH);
    expect(calls.slice(1).every((call) => call.url.pathname === PROJECT_PATH)).toBe(true);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json(ACCOUNT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getAccount(ACCOUNT_PARAMS)).resolves.toEqual(ACCOUNT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAccounts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getAccount(ACCOUNT_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAccounts()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/accounts")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAccounts({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCOUNT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getAccount(ACCOUNT_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("accounts_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ACCOUNT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "accounts_list");
    if (!tool) {
      throw new Error("accounts_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACCOUNT_LIST));
  });

  test("accounts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound", message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("accounts_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: "ab",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("accounts_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      accountName: ACCOUNT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("account create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(ACCOUNT)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, ...ACCOUNT_PARAMS };
    const created = await server.callTool("accounts_create_or_update", { ...base, account: ACCOUNT });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(ACCOUNT_NAME);
    const updated = await server.callTool("accounts_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("accounts_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("workspace and project tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/projects")) return json(PROJECT_LIST);
      if (url.pathname.includes("/projects/")) return json(PROJECT);
      if (url.pathname.endsWith("/workspaces")) return json(WORKSPACE_LIST);
      return json(WORKSPACE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const workspaceBase = { subscriptionId: SUB_ID, ...WORKSPACE_PARAMS };
    const projectBase = { subscriptionId: SUB_ID, ...PROJECT_PARAMS };
    const workspaces = await server.callTool("workspaces_list_by_accounts", {
      subscriptionId: SUB_ID,
      ...ACCOUNT_PARAMS,
    });
    expect(workspaces.isError).toBeUndefined();
    const workspace = await server.callTool("workspaces_get", workspaceBase);
    expect(JSON.parse(workspace.content[0]?.text ?? "{}").name).toBe(WORKSPACE_NAME);
    const projects = await server.callTool("projects_list_by_workspace", workspaceBase);
    expect(projects.isError).toBeUndefined();
    const project = await server.callTool("projects_get", projectBase);
    expect(JSON.parse(project.content[0]?.text ?? "{}").name).toBe(PROJECT_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${ACCOUNT_PATH}/workspaces`,
      WORKSPACE_PATH,
      PROJECTS_COLLECTION_PATH,
      PROJECT_PATH,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
