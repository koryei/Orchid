import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AuthorizationClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  PermissionsListForResourceGroupInput,
  RoleDefinitionsCreateOrUpdateInput,
  RoleDefinitionsListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const ROLE_DEFINITION = {
  id: "/subscriptions/subID/providers/Microsoft.Authorization/roleDefinitions/roleDefinitionId",
  name: "roleDefinitionId",
  type: "Microsoft.Authorization/roleDefinitions",
  properties: {
    assignableScopes: ["/subscriptions/subId"],
    description: "Role description",
    permissions: [{ actions: ["action"], dataActions: ["dataAction"], notActions: [], notDataActions: [] }],
    roleName: "Role name",
    type: "roletype",
  },
};

const PERMISSION_RESULT = {
  nextLink: "https://management.azure.com/next",
  value: [{ actions: ["Microsoft.Authorization/*/read"], notActions: [] }],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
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
  test("SDK_ENDPOINTS covers all 7 operations of the spec", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/Microsoft.Authorization/permissions"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/permissions"
      )
    ).toBe(true);
    expect(keys.has("GET /{scope}/providers/Microsoft.Authorization/roleDefinitions")).toBe(true);
    expect(keys.has("DELETE /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}")).toBe(true);
    expect(keys.has("GET /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}")).toBe(true);
    expect(keys.has("PUT /{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}")).toBe(true);
    expect(keys.has("GET /{roleId}")).toBe(true);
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
    expect(findTool("authorization_role_definitions_list")?.path).toBe(
      "/{scope}/providers/Microsoft.Authorization/roleDefinitions"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath(
        "/{scope}/providers/Microsoft.Authorization/roleDefinitions/{roleDefinitionId}",
        { scope: "/subscriptions/sub-1", roleDefinitionId: "role-1" },
        ["scope"]
      )
    ).toBe("/subscriptions/sub-1/providers/Microsoft.Authorization/roleDefinitions/role-1");
  });

  test("buildPath encodes parameters that are not in the skip list", () => {
    expect(buildPath("/{scope}", { scope: "a/b" })).toBe("/a%2Fb");
  });

  test("buildPath collapses duplicate slashes", () => {
    expect(buildPath("/subscriptions/{subscriptionId}//providers", { subscriptionId: "sub-1" })).toBe(
      "/subscriptions/sub-1/providers"
    );
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal and CRLF injection", () => {
    expect(sanitizePathParam("resource-group")).toBe("resource-group");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });

  test("sanitizePathParam encodes a single segment when slashes are not allowed", () => {
    expect(sanitizePathParam("a/b")).toBe("a%2Fb");
  });
});

describe("AuthorizationClient", () => {
  test("listPermissionsForResourceGroup calls the resource group permissions endpoint", async () => {
    const mock = makeFetch([jsonResponse(PERMISSION_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listPermissionsForResourceGroup({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
    });

    expect(result?.value?.[0]?.actions?.[0]).toBe("Microsoft.Authorization/*/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.Authorization/permissions"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
  });

  test("listPermissionsForResource keeps the structured parent resource path", async () => {
    const mock = makeFetch([jsonResponse(PERMISSION_RESULT)]);
    const client = createClient({ fetch: mock.fetch });
    await client.listPermissionsForResource({
      subscriptionId: "sub-1",
      resourceGroupName: "rg-1",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "/virtualMachines/vm-1",
      resourceType: "extensions",
      resourceName: "ext-1",
    });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourcegroups/rg-1/providers/Microsoft.Compute/virtualMachines/vm-1/extensions/ext-1/providers/Microsoft.Authorization/permissions"
    );
  });

  test("listRoleDefinitions forwards $filter", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROLE_DEFINITION] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRoleDefinitions({
      scope: "/subscriptions/sub-1",
      filter: "atScopeAndBelow()",
    });

    expect(result?.value?.[0]?.properties?.roleName).toBe("Role name");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("atScopeAndBelow()");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Authorization/roleDefinitions");
  });

  test("getRoleDefinition requests a single definition", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRoleDefinition({
      scope: "/subscriptions/sub-1",
      roleDefinitionId: "role-1",
    });

    expect(result?.name).toBe("roleDefinitionId");
    expect(mock.calls[0]?.method).toBe("GET");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/roleDefinitions/role-1"
    );
  });

  test("createOrUpdateRoleDefinition PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { properties: { roleName: "Role name", type: "roletype" } };
    const result = await client.createOrUpdateRoleDefinition({
      scope: "/subscriptions/sub-1",
      roleDefinitionId: "role-1",
      body,
    });

    expect(result?.type).toBe("Microsoft.Authorization/roleDefinitions");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("deleteRoleDefinition issues a DELETE", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.deleteRoleDefinition({
      scope: "/subscriptions/sub-1",
      roleDefinitionId: "role-1",
    });

    expect(result?.id).toContain("roleDefinitionId");
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getRoleDefinitionById uses the role id as the whole path", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION)]);
    const client = new AuthorizationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.getRoleDefinitionById({
      roleId: "/subscriptions/sub-1/providers/Microsoft.Authorization/roleDefinitions/role-1",
    });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/subscriptions/sub-1/providers/Microsoft.Authorization/roleDefinitions/role-1");
    expect(url.searchParams.get("api-version")).toBe("2018-01-01-preview");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(ROLE_DEFINITION),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getRoleDefinition({ scope: "/subscriptions/sub-1", roleDefinitionId: "role-1" });

    expect(result?.name).toBe("roleDefinitionId");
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
      client.getRoleDefinition({ scope: "/subscriptions/sub-1", roleDefinitionId: "role-1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getRoleDefinition({ scope: "/subscriptions/sub-1", roleDefinitionId: "role-1" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listRoleDefinitions({ scope: "/subscriptions/sub-1" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(
      client.listPermissionsForResourceGroup({ subscriptionId: "", resourceGroupName: "rg-1" })
    ).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listRoleDefinitions({ scope: "/subscriptions/sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listRoleDefinitions({ scope: "/subscriptions/sub-1" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("authorization_role_definitions_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [ROLE_DEFINITION] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "authorization_role_definitions_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ scope: "/subscriptions/sub-1", filter: "atScope()" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("$filter")).toBe("atScope()");
  });

  test("authorization_role_definitions_create_or_update handler sends the role definition body", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "authorization_role_definitions_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      scope: "/subscriptions/sub-1",
      roleDefinitionId: "role-1",
      body: { properties: { roleName: "Role name" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Role name");
  });

  test("authorization_role_definitions_delete handler reports the deletion", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "authorization_role_definitions_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "/subscriptions/sub-1", roleDefinitionId: "role-1" });
    expect(result).toEqual({ deleted: true, roleDefinition: ROLE_DEFINITION });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("authorization_permissions_list_for_resource_group handler returns the permission list", async () => {
    const mock = makeFetch([jsonResponse(PERMISSION_RESULT)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "authorization_permissions_list_for_resource_group");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg-1" });
    expect(result).toEqual(PERMISSION_RESULT);
  });

  test("authorization_role_definitions_get_by_id handler resolves the role id path", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "authorization_role_definitions_get_by_id");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ roleId: "/providers/Microsoft.Authorization/roleDefinitions/role-1" });
    expect(result).toEqual(ROLE_DEFINITION);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Authorization/roleDefinitions/role-1"
    );
  });

  test("authorization_role_definitions_get handler returns a single definition", async () => {
    const mock = makeFetch([jsonResponse(ROLE_DEFINITION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "authorization_role_definitions_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ scope: "/subscriptions/sub-1", roleDefinitionId: "role-1" });
    expect(result).toEqual(ROLE_DEFINITION);
  });
});

describe("Zod schemas", () => {
  test("RoleDefinitionsListInput rejects unknown properties", () => {
    expect(RoleDefinitionsListInput.safeParse({ scope: "/s", unexpected: true }).success).toBe(false);
  });

  test("RoleDefinitionsListInput rejects an empty scope", () => {
    expect(RoleDefinitionsListInput.safeParse({ scope: "" }).success).toBe(false);
  });

  test("PermissionsListForResourceGroupInput requires both identifiers", () => {
    expect(PermissionsListForResourceGroupInput.safeParse({ subscriptionId: "s" }).success).toBe(false);
    expect(
      PermissionsListForResourceGroupInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg" }).success
    ).toBe(true);
  });

  test("RoleDefinitionsCreateOrUpdateInput requires the body", () => {
    expect(
      RoleDefinitionsCreateOrUpdateInput.safeParse({ scope: "/s", roleDefinitionId: "r" }).success
    ).toBe(false);
    expect(
      RoleDefinitionsCreateOrUpdateInput.safeParse({
        scope: "/s",
        roleDefinitionId: "r",
        body: { properties: { roleName: "Role name" } },
      }).success
    ).toBe(true);
  });
});
