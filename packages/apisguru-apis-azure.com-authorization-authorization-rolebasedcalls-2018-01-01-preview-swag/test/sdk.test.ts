import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ASSIGNMENT,
  ASSIGNMENT_LIST,
  DEFINITION,
  DEFINITION_LIST,
  PERMISSIONS,
  PROVIDER,
  PROVIDER_LIST,
  RESOURCE_GROUP,
  ROLE_ID,
  SCOPE,
  SUB_ID,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const RESOURCE_PARAMS = {
  resourceGroupName: RESOURCE_GROUP,
  resourceProviderNamespace: "Microsoft.Storage",
  parentResourcePath: "",
  resourceType: "storageAccounts",
  resourceName: "acct1",
} as const;

const SUB_ASSIGNMENTS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Authorization/roleAssignments`;
const SCOPE_ASSIGNMENTS_PATH = `${SCOPE}/providers/Microsoft.Authorization/roleAssignments`;
const SCOPE_DEFINITIONS_PATH = `${SCOPE}/providers/Microsoft.Authorization/roleDefinitions`;
const RESOURCE_BASE_PATH = `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Storage/storageAccounts/acct1/providers/Microsoft.Authorization`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(19);
    expect(new Set(keys).size).toBe(19);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(19);
    expect(keys).toContain("GET /providers/Microsoft.Authorization/providerOperations");
    expect(keys).toContain("DELETE /{roleId}");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}");
    expect(keys).toContain("GET /{roleId}?disambiguation_dummy");
  });
});

describe("OrchidClient", () => {
  test("listRoleAssignments hits the subscription path with api-version, filter and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listRoleAssignments({ filter: "atScope()" });
    expect(result).toEqual(ASSIGNMENT_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUB_ASSIGNMENTS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-01-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("atScope()");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("provider operations metadata methods pass $expand and interpolate the namespace", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("providerOperations") ? PROVIDER_LIST : PROVIDER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listProviderOperationsMetadata();
    expect(all.value?.[0]?.name).toBe("Microsoft.Authorization");
    const one = await client.getProviderOperationsMetadata("Microsoft.Authorization", { expand: "resourceTypes" });
    expect(one.displayName).toBe("Microsoft Authorization");
    expect(calls[1]?.url.pathname).toBe("/providers/Microsoft.Authorization/providerOperations/Microsoft.Authorization");
    expect(calls[1]?.url.searchParams.get("$expand")).toBe("resourceTypes");
  });

  test("permissions listings target the resource group and resource paths", async () => {
    const { fetch, calls } = mockFetch(() => json(PERMISSIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const group = await client.listPermissionsForResourceGroup(RESOURCE_GROUP);
    expect(group.value?.[0]?.actions).toEqual(["*/read"]);
    const resource = await client.listPermissionsForResource(RESOURCE_PARAMS);
    expect(resource.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Authorization/permissions`
    );
    expect(calls[1]?.url.pathname).toBe(`${RESOURCE_BASE_PATH}/permissions`);
  });

  test("role assignment CRUD by fully qualified ID round-trips through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) => (init?.method === "PUT" ? json(ASSIGNMENT, 201) : json(ASSIGNMENT)));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getRoleAssignmentById(ROLE_ID);
    expect(fetched.name).toBe("assignment-guid");
    const created = await client.createRoleAssignmentById(ROLE_ID, { properties: { principalId: "p-1" } });
    expect(created.properties?.principalId).toBe("p-1");
    const deleted = await client.deleteRoleAssignmentById(ROLE_ID);
    expect(deleted.id).toBe(ASSIGNMENT.id);
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ properties: { principalId: "p-1" } });
  });

  test("scope-based role assignment endpoints use the scope path segments", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listRoleAssignmentsForScope(SCOPE);
    await client.getRoleAssignment(SCOPE, "assignment-guid");
    await client.createRoleAssignment(SCOPE, "assignment-guid", { properties: { principalId: "p-2" } });
    await client.deleteRoleAssignment(SCOPE, "assignment-guid");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SCOPE_ASSIGNMENTS_PATH}`,
      `GET ${SCOPE_ASSIGNMENTS_PATH}/assignment-guid`,
      `PUT ${SCOPE_ASSIGNMENTS_PATH}/assignment-guid`,
      `DELETE ${SCOPE_ASSIGNMENTS_PATH}/assignment-guid`,
    ]);
  });

  test("role definition endpoints cover list, get, create-or-update and delete", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("roleDefinitions") ? json(DEFINITION_LIST) : json(DEFINITION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listRoleDefinitions(SCOPE);
    expect(list.value?.[0]?.properties?.roleName).toBe("Reader");
    await client.getRoleDefinition(SCOPE, "def-guid");
    await client.createOrUpdateRoleDefinition(SCOPE, "def-guid", { properties: { roleName: "Reader" } });
    await client.deleteRoleDefinition(SCOPE, "def-guid");
    await client.getRoleDefinitionById(ROLE_ID);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE", "GET"]);
    expect(calls[0]?.url.pathname).toBe(SCOPE_DEFINITIONS_PATH);
    expect(calls[1]?.url.pathname).toBe(`${SCOPE_DEFINITIONS_PATH}/def-guid`);
    expect(calls[4]?.url.pathname).toBe(ROLE_ID);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(ASSIGNMENT)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRoleAssignment(SCOPE, "assignment-guid")).resolves.toEqual(ASSIGNMENT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRoleAssignments().catch((err: unknown) => err);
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
    await expect(client.getRoleDefinition(SCOPE, "def-guid")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRoleAssignments()).rejects.toThrow("Malformed JSON response");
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
    expect(() => client.buildUrl("/{scope}/x", { scope: "a\r\nInjected: 1" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/{scope}/x", { scope: "../../etc/passwd" })).toThrow("Unsafe path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/roleAssignments")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences injected through configured headers", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listRoleAssignments()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRoleAssignments({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getRoleAssignment(SCOPE, "assignment-guid");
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

  test("role_assignments_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(ASSIGNMENT_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "role_assignments_list");
    if (!tool) {
      throw new Error("role_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASSIGNMENT_LIST));
  });

  test("role_assignments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("role_assignments_get", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("role_assignments_get", {
      scope: SCOPE,
      roleAssignmentName: "assignment-guid",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("role assignment create/delete and definition tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const created = await server.callTool("role_assignments_create", {
      scope: SCOPE,
      roleAssignmentName: "assignment-guid",
      parameters: { properties: { principalId: "p-1", roleDefinitionId: "def-guid" } },
    });
    expect(created.isError).toBeUndefined();
    const deleted = await server.callTool("role_assignments_delete", {
      scope: SCOPE,
      roleAssignmentName: "assignment-guid",
    });
    expect(deleted.isError).toBeUndefined();
    const definitions = await server.callTool("role_definitions_create_or_update", {
      scope: SCOPE,
      roleDefinitionId: "def-guid",
      parameters: { properties: { roleName: "Reader" } },
    });
    expect(definitions.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE", "PUT"]);
    expect(calls[2]?.url.pathname).toBe(`${SCOPE_DEFINITIONS_PATH}/def-guid`);
  });

  test("permissions and provider metadata tools hit their documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("providerOperations") ? PROVIDER_LIST : PERMISSIONS)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("provider_operations_metadata_list", {});
    await server.callTool("permissions_list_for_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    await server.callTool("permissions_list_for_resource", {
      subscriptionId: SUB_ID,
      ...RESOURCE_PARAMS,
    });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      "/providers/Microsoft.Authorization/providerOperations",
      `/subscriptions/${SUB_ID}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Authorization/permissions`,
      `${RESOURCE_BASE_PATH}/permissions`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
