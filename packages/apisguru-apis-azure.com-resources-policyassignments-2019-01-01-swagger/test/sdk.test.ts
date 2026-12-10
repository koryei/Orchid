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

const SUBSCRIPTION = "ae640e6b-ba3e-4256-9d62-2993eecfa6f2";
const ASSIGNMENT: PolicyAssignment = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments/EnforceNaming`,
  name: "EnforceNaming",
  type: "Microsoft.Authorization/policyAssignments",
  properties: {
    displayName: "Enforce resource naming rules",
    policyDefinitionId: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyDefinitions/ResourceNaming`,
    scope: `subscriptions/${SUBSCRIPTION}`,
  },
  sku: { name: "A0", tier: "Free" },
};

describe("SDK endpoint manifest", () => {
  test("covers all nine OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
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
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyAssignmentsClient", () => {
  test("listPolicyAssignments sends api-version and $filter", async () => {
    const payload = { value: [ASSIGNMENT], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyAssignmentsClient({ fetch });
    const result = await client.listPolicyAssignments({ subscriptionId: SUBSCRIPTION, filter: "atScope()" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPolicyAssignmentsForResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, bearerToken: "token-value" });
    await client.listPolicyAssignmentsForResourceGroup({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "Test Group",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/Test%20Group/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(url.searchParams.get("$filter")).toBeNull();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("listPolicyAssignmentsForResource keeps raw parent path and resource type", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ASSIGNMENT] }));
    const client = new PolicyAssignmentsClient({ fetch });
    await client.listPolicyAssignmentsForResource({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "TestResourceGroup",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/MyTestVm",
      resourceType: "domainNames",
      resourceName: "MyTestComputer.cloudapp.net",
      filter: "atScope()",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/TestResourceGroup/providers/Microsoft.Compute/virtualMachines/MyTestVm/domainNames/MyTestComputer.cloudapp.net/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(url.searchParams.get("$filter")).toBe("atScope()");
  });

  test("getPolicyAssignmentById and deletePolicyAssignmentById target the raw ID path", async () => {
    const assignmentId =
      "providers/Microsoft.Management/managementGroups/MyManagementGroup/providers/Microsoft.Authorization/policyAssignments/LowCostStorage";
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new PolicyAssignmentsClient({ fetch });
    await client.getPolicyAssignmentById({ policyAssignmentId: assignmentId });
    await client.deletePolicyAssignmentById({ policyAssignmentId: assignmentId });
    const getUrl = new URL(calls[0]?.url ?? "");
    const deleteUrl = new URL(calls[1]?.url ?? "");
    expect(getUrl.pathname).toBe(
      "/providers/Microsoft.Management/managementGroups/MyManagementGroup/providers/Microsoft.Authorization/policyAssignments/LowCostStorage"
    );
    expect(deleteUrl.pathname).toBe(getUrl.pathname);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("createPolicyAssignmentById PUTs the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new PolicyAssignmentsClient({ fetch });
    const created = await client.createPolicyAssignmentById({
      policyAssignmentId: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments/EnforceNaming`,
      body: ASSIGNMENT,
    });
    expect(created).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASSIGNMENT);
  });

  test("scope-based get, create and delete use the scope path template", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : json(ASSIGNMENT, init?.method === "PUT" ? 201 : 200)
    );
    const client = new PolicyAssignmentsClient({ fetch });
    const scope = `subscriptions/${SUBSCRIPTION}`;
    await client.getPolicyAssignment({ scope, policyAssignmentName: "EnforceNaming" });
    await client.createPolicyAssignment({ scope, policyAssignmentName: "EnforceNaming", body: ASSIGNMENT });
    const deleted = await client.deletePolicyAssignment({ scope, policyAssignmentName: "EnforceNaming" });
    expect(deleted).toBeUndefined();
    const expectedPath = `/${scope}/providers/Microsoft.Authorization/policyAssignments/EnforceNaming`;
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(expectedPath);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(expectedPath);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(expectedPath);
    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "TooManyRequests" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new PolicyAssignmentsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyAssignments({ subscriptionId: SUBSCRIPTION })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "ServiceUnavailable" }, 503));
    const client = new PolicyAssignmentsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listPolicyAssignments({ subscriptionId: SUBSCRIPTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const client = new PolicyAssignmentsClient({ fetch, maxRetries: 3 });
    await expect(client.getPolicyAssignmentById({ policyAssignmentId: "providers/x" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PolicyAssignmentsClient({ fetch, maxRetries: 0 });
    await expect(client.listPolicyAssignments({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PolicyAssignmentsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listPolicyAssignments({ subscriptionId: SUBSCRIPTION }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and path traversal", async () => {
    const client = new PolicyAssignmentsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/x")).toThrow("Unsupported protocol");
    const safe = new PolicyAssignmentsClient();
    await expect(
      safe.getPolicyAssignmentById({ policyAssignmentId: "providers/../../etc/passwd" })
    ).rejects.toThrow("Path traversal blocked");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new PolicyAssignmentsClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listPolicyAssignments({ subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_assignments_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [ASSIGNMENT] }));
    const tools = createMcpTools(new PolicyAssignmentsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list");
    if (!tool) {
      throw new Error("policy_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [ASSIGNMENT] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments`
    );
  });

  test("policy_assignments_get_by_id validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "NotFound" }, 404));
    const server = createMcpServer(new PolicyAssignmentsClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_get_by_id", { policyAssignmentId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_assignments_get_by_id", { policyAssignmentId: "providers/x" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("policy_assignments_create handler PUTs the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const server = createMcpServer(new PolicyAssignmentsClient({ fetch }));
    const result = await server.callTool("policy_assignments_create", {
      scope: `subscriptions/${SUBSCRIPTION}`,
      policyAssignmentName: "EnforceNaming",
      body: { sku: { name: "A0" }, properties: { displayName: "Enforce naming" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      sku: { name: "A0" },
      properties: { displayName: "Enforce naming" },
    });
  });

  test("listTools and unknown tools behave correctly", async () => {
    const server = createMcpServer(
      new PolicyAssignmentsClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    expect(server.listTools()).toHaveLength(9);
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.name).toBe("apisguru-apis-azure.com-resources-policyassignments-2019-01-01-swagger");
  });
});
