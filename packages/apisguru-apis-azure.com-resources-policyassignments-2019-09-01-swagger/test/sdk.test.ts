import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyAssignmentsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyAssignment,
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
const ASSIGNMENT_NAME = "EnforceNaming";
const ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/${ASSIGNMENT_NAME}`;
const DEFINITION_ID = `${SCOPE}/providers/Microsoft.Authorization/policyDefinitions/ResourceNaming`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyAssignments",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments",
      "GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments",
      "DELETE /{policyAssignmentId}",
      "GET /{policyAssignmentId}",
      "PUT /{policyAssignmentId}",
      "DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      "GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
      "PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyAssignmentsClient", () => {
  test("list targets the management host with api-version, $filter and bearer auth", async () => {
    const payload = { value: [{ id: ASSIGNMENT_ID, name: ASSIGNMENT_NAME }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyAssignmentsClient({ fetch, token: "secret-token" });
    const result = await client.list(SUBSCRIPTION, { filter: "atScope()" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments`);
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listForManagementGroup requires and forwards the filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listForManagementGroup("TestManagementGroup", { filter: "atScope()" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/TestManagementGroup/providers/Microsoft.Authorization/policyAssignments"
    );
    expect(url.searchParams.get("$filter")).toBe("atScope()");
  });

  test("listForResource keeps multi-segment parentResourcePath and resourceType", async () => {
    const payload = { value: [{ name: "TestCostManagement" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listForResource(
      SUBSCRIPTION,
      "TestResourceGroup",
      "Microsoft.Compute",
      "virtualMachines/MyTestVm",
      "domainNames",
      "MyTestComputer.cloudapp.net"
    );
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/TestResourceGroup/providers/Microsoft.Compute/virtualMachines/MyTestVm/domainNames/MyTestComputer.cloudapp.net/providers/Microsoft.Authorization/policyAssignments`
    );
  });

  test("create by id sends a JSON body and returns the created assignment", async () => {
    const body: PolicyAssignment = {
      location: "eastus",
      identity: { type: "SystemAssigned" },
      properties: {
        displayName: "Enforce resource naming rules",
        policyDefinitionId: DEFINITION_ID,
        parameters: { prefix: { value: "DeptA" } },
      },
    };
    const created = { id: ASSIGNMENT_ID, name: ASSIGNMENT_NAME, properties: { scope: SCOPE } };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createById(ASSIGNMENT_ID, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
  });

  test("get and delete resolve the assignment key path", async () => {
    const assignment = { id: ASSIGNMENT_ID, name: ASSIGNMENT_NAME };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(assignment) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.get(SCOPE, ASSIGNMENT_NAME)).resolves.toEqual(assignment);
    await expect(client.delete(SCOPE, ASSIGNMENT_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/${ASSIGNMENT_NAME}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [{ name: ASSIGNMENT_NAME }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new PolicyAssignmentsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listForResourceGroup(SUBSCRIPTION, "rg1")).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PolicyAssignmentsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getById(ASSIGNMENT_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-HTTP base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getById("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyAssignmentsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.delete(SUBSCRIPTION, ASSIGNMENT_NAME)).rejects.toThrow("Malformed JSON response");

    expect(() => new PolicyAssignmentsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("policy_assignments_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: ASSIGNMENT_NAME }] }));
    const tools = createMcpTools(new PolicyAssignmentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list");
    if (!tool) {
      throw new Error("policy_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION, filter: "atScope()" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"EnforceNaming\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$filter")).toBe("atScope()");
  });

  test("policy_assignments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PolicyAssignmentsClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_get", { scope: "", policyAssignmentName: "x" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_assignments_get", {
      scope: SCOPE,
      policyAssignmentName: ASSIGNMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_assignments_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: ASSIGNMENT_ID }, 201));
    const server = createMcpServer(new PolicyAssignmentsClient({ fetch }));
    const result = await server.callTool("policy_assignments_create", {
      scope: SCOPE,
      policyAssignmentName: ASSIGNMENT_NAME,
      body: { properties: { policyDefinitionId: DEFINITION_ID, enforcementMode: "DoNotEnforce" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { policyDefinitionId: DEFINITION_ID, enforcementMode: "DoNotEnforce" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
