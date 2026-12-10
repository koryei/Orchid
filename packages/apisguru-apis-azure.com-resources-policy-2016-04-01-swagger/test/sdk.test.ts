import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyAssignment,
  type PolicyDefinition,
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
const POLICY_ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/assignment-1`;
const POLICY_ASSIGNMENT_NAME = "assignment-1";
const POLICY_DEFINITION_NAME = "definition-1";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyassignments",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policydefinitions/{policyDefinitionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyassignments",
      "DELETE /{policyAssignmentId}",
      "GET /{policyAssignmentId}",
      "PUT /{policyAssignmentId}",
      "DELETE /{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}",
      "GET /{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}",
      "PUT /{scope}/providers/Microsoft.Authorization/policyassignments/{policyAssignmentName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("PolicyClient", () => {
  test("listPolicyAssignments targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: POLICY_ASSIGNMENT_ID, name: POLICY_ASSIGNMENT_NAME }],
      nextLink: "next",
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyClient({ fetch, token: "secret-token" });
    const result = await client.listPolicyAssignments(SUBSCRIPTION, { filter: "atScope()" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyassignments`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-04-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createPolicyAssignmentById sends a JSON body and returns the created assignment", async () => {
    const body: PolicyAssignment = {
      properties: { displayName: "Deny public IPs", policyDefinitionId: "definition-id", scope: SCOPE },
    };
    const created: PolicyAssignment = { id: POLICY_ASSIGNMENT_ID, name: POLICY_ASSIGNMENT_NAME, ...body };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createPolicyAssignmentById(POLICY_ASSIGNMENT_ID, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_ASSIGNMENT_ID);
  });

  test("policy definition createOrUpdate and delete resolve correctly", async () => {
    const definition: PolicyDefinition = {
      properties: {
        displayName: "Allowed locations",
        description: "Restricts locations",
        policyType: "Custom",
        policyRule: { if: {}, then: { effect: "deny" } },
      },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(definition, 201) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdatePolicyDefinition(SUBSCRIPTION, POLICY_DEFINITION_NAME, definition)
    ).resolves.toEqual(definition);
    await expect(
      client.deletePolicyDefinition(SUBSCRIPTION, POLICY_DEFINITION_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policydefinitions/${POLICY_DEFINITION_NAME}`
    );
  });

  test("listPolicyAssignmentsForResource keeps multi-segment parentResourcePath and resourceType", async () => {
    const payload = { value: [{ name: POLICY_ASSIGNMENT_NAME }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listPolicyAssignmentsForResource(
      SUBSCRIPTION,
      "rg1",
      "Microsoft.Compute",
      "virtualMachines",
      "vm",
      "vm1"
    );
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/rg1/providers/Microsoft.Compute/virtualMachines/vm/vm1/providers/Microsoft.Authorization/policyassignments`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const definitions = { value: [{ name: "definition-1" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(definitions)
    );
    const client = new PolicyClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyDefinitions(SUBSCRIPTION)).resolves.toEqual(definitions);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PolicyClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPolicyAssignments(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PolicyClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyAssignmentById("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.getPolicyAssignment(SCOPE, POLICY_ASSIGNMENT_NAME)
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new PolicyClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("policy_definitions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "definition-1" }] }));
    const tools = createMcpTools(new PolicyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_list");
    if (!tool) {
      throw new Error("policy_definitions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"definition-1\"}]}");
  });

  test("policy_assignments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PolicyClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_get", { scope: "", policyAssignmentName: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_assignments_get", {
      scope: SCOPE,
      policyAssignmentName: POLICY_ASSIGNMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_assignments_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: POLICY_ASSIGNMENT_ID }, 201));
    const server = createMcpServer(new PolicyClient({ fetch }));
    const result = await server.callTool("policy_assignments_create", {
      scope: SCOPE,
      policyAssignmentName: POLICY_ASSIGNMENT_NAME,
      body: { properties: { displayName: "Deny", policyDefinitionId: "definition-id" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Deny", policyDefinitionId: "definition-id" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
