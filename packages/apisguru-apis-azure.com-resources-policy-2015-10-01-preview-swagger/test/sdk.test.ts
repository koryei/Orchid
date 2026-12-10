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
const RESOURCE_GROUP = "rg-policy";
const ASSIGNMENT_ID = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments/deny-vm`;
const SCOPE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}`;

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
  });
});

describe("PolicyClient", () => {
  test("listPolicyAssignments targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: ASSIGNMENT_ID, name: "deny-vm" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyClient({ fetch, token: "secret-token" });
    const result = await client.listPolicyAssignments(SUBSCRIPTION, "atScope()");
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyassignments`
    );
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(url.searchParams.get("api-version")).toBe("2015-10-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("policy definition CRUD forwards names, bodies and resolves deletes", async () => {
    const definition: PolicyDefinition = {
      id: "/subscriptions/x/providers/Microsoft.Authorization/policyDefinitions/deny-ports",
      name: "deny-ports",
      properties: { displayName: "Deny ports", policyType: "Custom" },
    };
    const listPayload = { value: [definition], nextLink: "next" };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json(listPayload)
        : call === 3
          ? new Response(null, { status: 204 })
          : json(definition)
    );
    const client = createClient({ fetch });
    const list = await client.listPolicyDefinitions(SUBSCRIPTION);
    expect(list.value?.[0]?.name).toBe("deny-ports");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policydefinitions`
    );
    const created = await client.createOrUpdatePolicyDefinition(SUBSCRIPTION, "deny-ports", definition);
    expect(created).toEqual(definition);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(definition);
    await expect(client.deletePolicyDefinition(SUBSCRIPTION, "deny-ports")).resolves.toBeUndefined();
    expect(calls[2]?.method).toBe("DELETE");
    const got = await client.getPolicyDefinition(SUBSCRIPTION, "deny-ports");
    expect(got.name).toBe("deny-ports");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policydefinitions/deny-ports`
    );
  });

  test("listPolicyAssignmentsForResource keeps parentResourcePath and resourceType unencoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new PolicyClient({ fetch });
    await client.listPolicyAssignmentsForResource(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      "Microsoft.Compute",
      "virtualMachines/vm1/extensions",
      "Microsoft.Compute/virtualMachines/extensions",
      "ext1",
      "atScope()"
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/virtualMachines/vm1/extensions/Microsoft.Compute/virtualMachines/extensions/ext1/providers/Microsoft.Authorization/policyassignments`
    );
    expect(url.searchParams.get("$filter")).toBe("atScope()");
  });

  test("policy assignment by id round-trips the multi-segment id", async () => {
    const assignment: PolicyAssignment = {
      id: ASSIGNMENT_ID,
      name: "deny-vm",
      properties: {
        displayName: "Deny VM",
        policyDefinitionId: "/providers/Microsoft.Authorization/policyDefinitions/deny-vm",
        scope: SCOPE,
      },
    };
    const { fetch, calls } = mockFetch(() => json(assignment));
    const client = new PolicyClient({ fetch });
    expect(await client.getPolicyAssignmentById(ASSIGNMENT_ID)).toEqual(assignment);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
    expect(await client.createPolicyAssignmentById(ASSIGNMENT_ID, assignment)).toEqual(assignment);
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(assignment);
    expect(await client.deletePolicyAssignmentById(ASSIGNMENT_ID)).toEqual(assignment);
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("scope-based assignment helpers build the expected path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "deny-vm" }));
    const client = new PolicyClient({ fetch });
    await client.getPolicyAssignment(SCOPE, "deny-vm");
    await client.createPolicyAssignment(SCOPE, "deny-vm", { name: "deny-vm" });
    await client.deletePolicyAssignment(SCOPE, "deny-vm");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${SCOPE}/providers/Microsoft.Authorization/policyassignments/deny-vm`
    );
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("listPolicyAssignmentsForResourceGroup honours resource group names", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [], nextLink: "n" }));
    const client = new PolicyClient({ fetch });
    await client.listPolicyAssignmentsForResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const assignments: PolicyAssignment[] = [{ name: "deny-vm" }];
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: assignments })
    );
    const client = new PolicyClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const listed = await client.listPolicyAssignments(SUBSCRIPTION);
    expect(listed.value).toEqual(assignments);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PolicyClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPolicyDefinitions(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-http base URLs", async () => {
    const traversal = new PolicyClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyAssignment("/subscriptions/../secrets", "name")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.listPolicyDefinitions(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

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

  test("policy_assignments_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "deny-vm" }] }));
    const tools = createMcpTools(new PolicyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list");
    if (!tool) {
      throw new Error("policy_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"deny-vm\"}]}");
  });

  test("policy_assignments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PolicyClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_get", { scope: "", policyAssignmentName: "n" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_assignments_get", { scope: SCOPE, policyAssignmentName: "deny-vm" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_assignments_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "deny-vm" }));
    const server = createMcpServer(new PolicyClient({ fetch }));
    const result = await server.callTool("policy_assignments_create", {
      scope: SCOPE,
      policyAssignmentName: "deny-vm",
      body: { name: "deny-vm", properties: { displayName: "Deny VM" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "deny-vm",
      properties: { displayName: "Deny VM" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
  });
});
