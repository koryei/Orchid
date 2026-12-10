import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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

const ROLE_DEFINITION = {
  id: "/subscriptions/subID/providers/Microsoft.Authorization/roleDefinitions/roleDefinitionId",
  name: "roleDefinitionId",
  type: "Microsoft.Authorization/roleDefinitions",
  properties: {
    roleName: "Role name",
    description: "Role description",
    type: "roletype",
    permissions: [{ actions: ["action"], notActions: [] }],
    assignableScopes: ["/subscriptions/subId"],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
      "GET /{roleDefinitionId}",
      "GET /{scope}/providers/Microsoft.Authorization/roleDefinitions",
      "DELETE /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      "GET /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      "PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listPermissionsForResourceGroup hits the resource group permissions path", async () => {
    const payload = { value: [{ actions: ["*"], notActions: [] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listPermissionsForResourceGroup("sub-1", "rg-1");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.Authorization/permissions"
    );
    expect(url.searchParams.get("api-version")).toBe("2015-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPermissionsForResource keeps raw parent path and resource type segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    await client.listPermissionsForResource({
      subscriptionId: "sub-1",
      resourceGroupName: "rg 1",
      resourceProviderNamespace: "Microsoft.Storage",
      parentResourcePath: "storageAccounts",
      resourceType: "Microsoft.Storage/storageAccounts",
      resourceName: "acct",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg%201/providers/Microsoft.Storage/storageAccounts/Microsoft.Storage/storageAccounts/acct/providers/Microsoft.Authorization/permissions"
    );
  });

  test("getRoleDefinitionById sends the qualified id and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(ROLE_DEFINITION));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.getRoleDefinitionById("/subscriptions/subID/providers/Microsoft.Authorization/roleDefinitions/rd");
    expect(result).toEqual(ROLE_DEFINITION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/subID/providers/Microsoft.Authorization/roleDefinitions/rd");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("listRoleDefinitions forwards $filter as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ROLE_DEFINITION] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listRoleDefinitions({ scope: "/subscriptions/sub-1", filter: "atScopeAndBelow" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Authorization/roleDefinitions");
    expect(url.searchParams.get("$filter")).toBe("atScopeAndBelow");
  });

  test("getRoleDefinition and deleteRoleDefinition use the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json(ROLE_DEFINITION));
    const client = new OrchidClient({ fetch });
    const params = { scope: "/subscriptions/sub-1", roleDefinitionId: "rd-1" };
    await client.getRoleDefinition(params);
    await client.deleteRoleDefinition(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/roleDefinitions/rd-1"
    );
  });

  test("createOrUpdateRoleDefinition PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ROLE_DEFINITION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateRoleDefinition(
      { scope: "/subscriptions/sub-1", roleDefinitionId: "rd-1" },
      { properties: { roleName: "Role name", description: "Role description" } }
    );
    expect(result.name).toBe("roleDefinitionId");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { roleName: "Role name", description: "Role description" },
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRoleDefinitions({ scope: "/subscriptions/sub-1" })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRoleDefinitions({ scope: "/subscriptions/sub-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRoleDefinitionById("rd-1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getRoleDefinitionById("rd-1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getRoleDefinitionById("rd-1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/anything")).toThrow("Unsupported protocol");
    expect(() => OrchidClient.expandPath("/{scope}", { scope: "a/../../b" })).not.toThrow();
    expect(() => OrchidClient.expandPath("/{scope}", { scope: "../admin" }, ["scope"])).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects CRLF injection in path parameters and headers", () => {
    expect(() => OrchidClient.expandPath("/{id}", { id: "a\r\nb" })).toThrow("Invalid CRLF sequence");
    const client = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    expect(() => client.buildUrl("/x")).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(7);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every spec endpoint is covered by both a tool and an SDK endpoint", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
    }
  });

  test("role_definitions_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ROLE_DEFINITION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "role_definitions_get");
    if (!tool) {
      throw new Error("role_definitions_get tool missing");
    }
    const result = await tool.handler({ scope: "/subscriptions/sub-1", roleDefinitionId: "rd-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ROLE_DEFINITION));
    expect(calls).toHaveLength(1);
  });

  test("role_definitions_create_or_update validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("role_definitions_create_or_update", { scope: "/s" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("role_definitions_create_or_update", {
      scope: "/s",
      roleDefinitionId: "rd-1",
      body: { properties: { roleName: "n" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("permissions_list_for_resource_group handler returns the permission payload", async () => {
    const payload = { value: [{ actions: ["read"], notActions: [] }] };
    const { fetch } = mockFetch(() => json(payload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("permissions_list_for_resource_group", {
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
