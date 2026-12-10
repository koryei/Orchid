import { describe, expect, it } from "bun:test";
import {
  AuthorizationManagementClient,
  ApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  type RequestOptions,
} from "../src/index.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

interface MockResponse {
  status?: number;
  body?: unknown;
}

function createMockFetch(responses: MockResponse[]): { fetch: typeof fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  let index = 0;
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = responses[index] ?? { status: 200, body: {} };
    index += 1;
    const status = next.status ?? 200;
    return new Response(next.body === undefined ? "" : JSON.stringify(next.body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return { fetch: mockFetch, calls };
}

const ROLE_ASSIGNMENT = {
  id: "/subscriptions/subId/providers/Microsoft.Authorization/roleAssignments/roleassignmentId",
  name: "roleassignmentId",
  type: "Microsoft.Authorization/roleAssignments",
  properties: {
    scope: "/subscriptions/subId",
    principalId: "principal",
    roleDefinitionId: "/subscriptions/subId/providers/Microsoft.Authorization/roleDefinitions/definition",
    canDelegate: false,
  },
};

function createClient(responses: MockResponse[]): {
  client: AuthorizationManagementClient;
  calls: RecordedCall[];
} {
  const mock = createMockFetch(responses);
  const client = new AuthorizationManagementClient({
    baseUrl: "https://management.azure.com",
    accessToken: "test-token",
    fetch: mock.fetch,
  });
  return { client, calls: mock.calls };
}

const SCOPE = "/subscriptions/subId/resourceGroups/rg";
const OPTIONS: RequestOptions = { query: { $filter: "atScope()" } };

describe("SDK endpoint manifest", () => {
  it("declares every documented operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(SDK_ENDPOINTS.length).toBe(10);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/roleAssignments");
    expect(keys).toContain("PUT /{scope}/providers/Microsoft.Authorization/roleAssignments/{roleAssignmentName}");
  });

  it("keeps MCP tools aligned with the SDK manifest", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(mcpKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) expect(mcpKeys.has(key)).toBe(true);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("AuthorizationManagementClient", () => {
  it("lists subscription role assignments with api-version and filter", async () => {
    const { client, calls } = createClient([{ body: { value: [ROLE_ASSIGNMENT] } }]);
    const result = await client.roleAssignmentsList("subId", OPTIONS);
    expect(result.value?.length).toBe(1);
    const url = new URL(calls[0]!.url);
    expect(calls[0]!.method).toBe("GET");
    expect(url.pathname).toBe("/subscriptions/subId/providers/Microsoft.Authorization/roleAssignments");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01-preview");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(calls[0]!.headers.get("Authorization")).toBe("Bearer test-token");
  });

  it("lists role assignments for a resource group and encodes the group name", async () => {
    const { client, calls } = createClient([{ body: { value: [] } }]);
    await client.roleAssignmentsListForResourceGroup("subId", "rg name");
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe(
      "/subscriptions/subId/resourceGroups/rg%20name/providers/Microsoft.Authorization/roleAssignments"
    );
  });

  it("lists role assignments for a resource across all path parameters", async () => {
    const { client, calls } = createClient([{ body: { value: [] } }]);
    await client.roleAssignmentsListForResource("subId", "rg", "Microsoft.Storage", "storageAccounts", "accounts", "name");
    const url = new URL(calls[0]!.url);
    expect(url.pathname).toBe(
      "/subscriptions/subId/resourcegroups/rg/providers/Microsoft.Storage/storageAccounts/accounts/name/providers/Microsoft.Authorization/roleAssignments"
    );
  });

  it("lists role assignments for a scope", async () => {
    const { client, calls } = createClient([{ body: { value: [ROLE_ASSIGNMENT] } }]);
    const result = await client.roleAssignmentsListForScope(SCOPE);
    expect(result.value?.[0]?.name).toBe("roleassignmentId");
    expect(new URL(calls[0]!.url).pathname).toBe(
      `${SCOPE}/providers/Microsoft.Authorization/roleAssignments`
    );
  });

  it("gets a role assignment by id", async () => {
    const { client, calls } = createClient([{ body: ROLE_ASSIGNMENT }]);
    const result = await client.roleAssignmentsGetById(`${SCOPE}/providers/Microsoft.Authorization/roleAssignments/abc`);
    expect(result.properties?.principalId).toBe("principal");
    expect(calls[0]!.method).toBe("GET");
    expect(new URL(calls[0]!.url).pathname).toBe(
      `${SCOPE}/providers/Microsoft.Authorization/roleAssignments/abc`
    );
  });

  it("creates a role assignment by id with a JSON body", async () => {
    const { client, calls } = createClient([{ status: 201, body: ROLE_ASSIGNMENT }]);
    const parameters = { properties: { principalId: "principal", roleDefinitionId: "definition" } };
    const result = await client.roleAssignmentsCreateById(
      `${SCOPE}/providers/Microsoft.Authorization/roleAssignments/abc`,
      parameters
    );
    expect(result.id).toBe(ROLE_ASSIGNMENT.id);
    expect(calls[0]!.method).toBe("PUT");
    expect(calls[0]!.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]!.body ?? "{}")).toEqual(parameters);
  });

  it("deletes a role assignment by id", async () => {
    const { client, calls } = createClient([{ body: ROLE_ASSIGNMENT }]);
    await client.roleAssignmentsDeleteById(`${SCOPE}/providers/Microsoft.Authorization/roleAssignments/abc`);
    expect(calls[0]!.method).toBe("DELETE");
  });

  it("gets, creates and deletes a named role assignment at a scope", async () => {
    const { client, calls } = createClient([
      { body: ROLE_ASSIGNMENT },
      { status: 201, body: ROLE_ASSIGNMENT },
      { body: ROLE_ASSIGNMENT },
    ]);
    await client.roleAssignmentsGet(SCOPE, "abc");
    await client.roleAssignmentsCreate(SCOPE, "abc", { properties: { principalId: "principal" } });
    await client.roleAssignmentsDelete(SCOPE, "abc");
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(`${SCOPE}/providers/Microsoft.Authorization/roleAssignments/abc`);
    }
  });

  it("raises ApiError with status and body on failure", async () => {
    const { client } = createClient([{ status: 404, body: { error: "missing" } }]);
    let caught: unknown;
    try {
      await client.roleAssignmentsGetById("/subscriptions/subId/providers/Microsoft.Authorization/roleAssignments/abc");
    } catch (error) {
      caught = error;
    }
    expect(caught instanceof ApiError).toBe(true);
    const apiError = caught as ApiError;
    expect(apiError.status).toBe(404);
    expect(apiError.body).toContain("missing");
  });

  it("propagates abort signals to fetch", async () => {
    const controller = new AbortController();
    let seenSignal: AbortSignal | null | undefined;
    const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
      seenSignal = init?.signal;
      return new Response(JSON.stringify({ value: [] }), { status: 200 });
    }) as typeof fetch;
    const client = new AuthorizationManagementClient({ fetch: mockFetch });
    await client.roleAssignmentsList("subId", { signal: controller.signal });
    expect(seenSignal).toBe(controller.signal);
  });
});

describe("MCP tools", () => {
  const toolByName = (name: string) => {
    const tool = MCP_TOOLS.find((entry) => entry.name === name);
    if (!tool) throw new Error(`missing tool ${name}`);
    return tool;
  };

  it("rejects invalid input through the strict Zod schema", () => {
    const tool = toolByName("role_assignments_list");
    expect(tool.inputSchema.safeParse({}).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ subscriptionId: "subId" }).success).toBe(true);
  });

  it("executes the list handler against the SDK client", async () => {
    const { client, calls } = createClient([{ body: { value: [ROLE_ASSIGNMENT] } }]);
    const result = await toolByName("role_assignments_list").handler(
      { subscriptionId: "subId", filter: "atScope()" },
      { client }
    );
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]!.text).value.length).toBe(1);
    expect(new URL(calls[0]!.url).searchParams.get("$filter")).toBe("atScope()");
  });

  it("executes the create-by-id handler with a body", async () => {
    const { client, calls } = createClient([{ status: 201, body: ROLE_ASSIGNMENT }]);
    const result = await toolByName("role_assignments_create_by_id").handler(
      {
        roleAssignmentId: `${SCOPE}/providers/Microsoft.Authorization/roleAssignments/abc`,
        parameters: { properties: { principalId: "principal" } },
      },
      { client }
    );
    expect(result.isError).toBeUndefined();
    expect(calls[0]!.method).toBe("PUT");
    expect(JSON.parse(calls[0]!.body ?? "{}").properties.principalId).toBe("principal");
  });

  it("returns an error result when the API fails", async () => {
    const { client } = createClient([{ status: 500, body: { error: "boom" } }]);
    const result = await toolByName("role_assignments_get").handler(
      { scope: SCOPE, roleAssignmentName: "abc" },
      { client }
    );
    expect(result.isError).toBe(true);
    expect(result.content[0]!.text).toContain("500");
  });
});
