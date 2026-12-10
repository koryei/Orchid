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
const ASSIGNMENT_NAME = "costManagement";
const ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/${ASSIGNMENT_NAME}`;
const DEFINITION_ID = `${SCOPE}/providers/Microsoft.Authorization/policyDefinitions/storageSkus`;

const sampleAssignment: PolicyAssignment = {
  id: ASSIGNMENT_ID,
  name: ASSIGNMENT_NAME,
  type: "Microsoft.Authorization/policyAssignments",
  sku: { name: "A0", tier: "Free" },
  properties: {
    displayName: "Storage Cost Management",
    description: "Policies required to minimize the risk of accidental cost overruns",
    policyDefinitionId: DEFINITION_ID,
    scope: SCOPE,
    notScopes: [`${SCOPE}/resourcegroups/testingResourceGroup`],
    metadata: { category: "Cost Management" },
    parameters: { allowedSkus: { type: "Array" } },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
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
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("PolicyAssignmentsClient", () => {
  test("listPolicyAssignments targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [sampleAssignment], nextLink: "next-page" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyAssignmentsClient({ fetch, token: "secret-token" });
    const result = await client.listPolicyAssignments(SUBSCRIPTION, { filter: "atScope()" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments`);
    expect(url.searchParams.get("api-version")).toBe("2017-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listPolicyAssignmentsForResourceGroup omits an absent filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listPolicyAssignmentsForResourceGroup(SUBSCRIPTION, "rg1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg1/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(url.searchParams.has("$filter")).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("listPolicyAssignmentsForResource keeps multi-segment resource identifiers", async () => {
    const payload = { value: [sampleAssignment] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listPolicyAssignmentsForResource(
      SUBSCRIPTION,
      "rg1",
      "Microsoft.Compute",
      "virtualMachines/vm1",
      "extensions",
      "ext1",
      { filter: "atScope()" }
    );
    expect(result).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/rg1/providers/Microsoft.Compute/virtualMachines/vm1/extensions/ext1/providers/Microsoft.Authorization/policyAssignments`
    );
  });

  test("createPolicyAssignmentById sends a JSON body and returns the created assignment", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAssignment, 201));
    const client = createClient({ fetch });
    const result = await client.createPolicyAssignmentById(ASSIGNMENT_ID, sampleAssignment);
    expect(result).toEqual(sampleAssignment);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleAssignment);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
  });

  test("get, create and delete by scope+name resolve to the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 3 ? new Response("", { status: 200 }) : json(sampleAssignment, call === 2 ? 201 : 200)
    );
    const client = createClient({ fetch });
    await expect(client.getPolicyAssignment(SCOPE, ASSIGNMENT_NAME)).resolves.toEqual(sampleAssignment);
    await expect(client.createPolicyAssignment(SCOPE, ASSIGNMENT_NAME, sampleAssignment)).resolves.toEqual(
      sampleAssignment
    );
    await expect(client.deletePolicyAssignment(SCOPE, ASSIGNMENT_NAME)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleAssignment)
    );
    const client = new PolicyAssignmentsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPolicyAssignment(SCOPE, ASSIGNMENT_NAME)).resolves.toEqual(sampleAssignment);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ errorCode: "Unavailable" }, 503));
    const failing = new PolicyAssignmentsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPolicyAssignments(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "Unavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PolicyAssignmentsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyAssignmentById(`${SCOPE}/../secrets`)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyAssignmentsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getPolicyAssignment(SCOPE, ASSIGNMENT_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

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
    const { fetch, calls } = mockFetch(() => json({ value: [sampleAssignment] }));
    const tools = createMcpTools(new PolicyAssignmentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list");
    if (!tool) {
      throw new Error("policy_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [sampleAssignment] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2017-06-01-preview");
  });

  test("policy_assignments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Forbidden" }, 403));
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

  test("policy_assignments_create forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleAssignment, 201));
    const server = createMcpServer(new PolicyAssignmentsClient({ fetch }));
    const result = await server.callTool("policy_assignments_create", {
      scope: SCOPE,
      policyAssignmentName: ASSIGNMENT_NAME,
      body: sampleAssignment,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleAssignment);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
