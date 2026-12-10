import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AuthorizationClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type RoleAssignmentCreateParameters,
  type RoleDefinition,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const SCOPE = `/subscriptions/${SUBSCRIPTION}`;
const ROLE_ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/roleAssignments/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee`;
const ROLE_ASSIGNMENT_NAME = "aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee";
const ROLE_DEFINITION_ID = "bbbbbbbb-cccc-dddd-eeee-ffffffffffff";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /providers/Microsoft.Authorization/elevateAccess",
      "GET /providers/Microsoft.Authorization/providerOperations",
      "GET /providers/Microsoft.Authorization/providerOperations/{resourceProviderNamespace}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/roleAssignments",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/roleAssignments",
      "DELETE /{roleAssignmentId}",
      "GET /{roleAssignmentId}",
      "PUT /{roleAssignmentId}",
      "GET /{scope}/providers/Microsoft.Authorization/roleAssignments",
      "DELETE /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      "GET /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      "PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}",
      "GET /{scope}/providers/Microsoft.Authorization/roleDefinitions",
      "DELETE /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      "GET /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
      "PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("AuthorizationClient", () => {
  test("listRoleAssignments targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: ROLE_ASSIGNMENT_ID, name: ROLE_ASSIGNMENT_NAME }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new AuthorizationClient({ fetch, token: "secret-token" });
    const result = await client.listRoleAssignments(SUBSCRIPTION, { filter: "atScope()" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/roleAssignments`);
    expect(url.searchParams.get("api-version")).toBe("2015-07-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("role assignment create by id sends a JSON body and returns the created assignment", async () => {
    const body: RoleAssignmentCreateParameters = {
      properties: { principalId: "principal", roleDefinitionId: ROLE_DEFINITION_ID },
    };
    const created = { id: ROLE_ASSIGNMENT_ID, properties: { scope: SCOPE } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createRoleAssignmentById(ROLE_ASSIGNMENT_ID, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ROLE_ASSIGNMENT_ID);
  });

  test("role definition createOrUpdate and delete resolve correctly", async () => {
    const definition: RoleDefinition = {
      properties: { roleName: "Reader", assignableScopes: [SCOPE], permissions: [{ actions: ["*/read"] }] },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(definition, 201) : json(definition)
    );
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdateRoleDefinition(SCOPE, ROLE_DEFINITION_ID, definition)
    ).resolves.toEqual(definition);
    await expect(client.deleteRoleDefinition(SCOPE, ROLE_DEFINITION_ID)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.Authorization/roleDefinitions/${ROLE_DEFINITION_ID}`
    );
  });

  test("listPermissionsForResource keeps multi-segment parentResourcePath and resourceType", async () => {
    const payload = { value: [{ actions: ["Microsoft.Compute/virtualMachines/read"] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listPermissionsForResource(
      SUBSCRIPTION,
      "rg1",
      "Microsoft.Compute",
      "virtualMachines",
      "vm",
      "vm1"
    );
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/rg1/providers/Microsoft.Compute/virtualMachines/vm/vm1/providers/Microsoft.Authorization/permissions`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const definitions = { value: [{ name: "Reader" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(definitions)
    );
    const client = new AuthorizationClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listRoleDefinitions(SCOPE)).resolves.toEqual(definitions);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new AuthorizationClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listProviderOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new AuthorizationClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getRoleAssignmentById("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new AuthorizationClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.elevateAccess()).rejects.toThrow("Malformed JSON response");

    expect(() => new AuthorizationClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("provider_operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Authorization" }] }));
    const tools = createMcpTools(new AuthorizationClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "provider_operations_list");
    if (!tool) {
      throw new Error("provider_operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"Microsoft.Authorization\"}]}");
  });

  test("role_assignments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new AuthorizationClient({ fetch }));
    const invalid = await server.callTool("role_assignments_get", { scope: "", roleAssignmentName: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("role_assignments_get", {
      scope: SCOPE,
      roleAssignmentName: ROLE_ASSIGNMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("role_assignments_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: ROLE_ASSIGNMENT_ID }, 201));
    const server = createMcpServer(new AuthorizationClient({ fetch }));
    const result = await server.callTool("role_assignments_create", {
      scope: SCOPE,
      roleAssignmentName: ROLE_ASSIGNMENT_NAME,
      body: { properties: { principalId: "principal", roleDefinitionId: ROLE_DEFINITION_ID } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { principalId: "principal", roleDefinitionId: ROLE_DEFINITION_ID },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(19);
  });
});
