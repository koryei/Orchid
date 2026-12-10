import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyClient,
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
const RESOURCE_GROUP = "TestResourceGroup";
const ASSIGNMENT_NAME = "EnforceNaming";
const ASSIGNMENT_ID = `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments/${ASSIGNMENT_NAME}`;
const SCOPE = `subscriptions/${SUBSCRIPTION}`;
const ASSIGNMENT: PolicyAssignment = {
  id: ASSIGNMENT_ID,
  name: ASSIGNMENT_NAME,
  type: "Microsoft.Authorization/policyAssignments",
  properties: {
    displayName: "Enforce resource naming rules",
    policyDefinitionId: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyDefinitions/ResourceNaming`,
    scope: SCOPE,
  },
  sku: { name: "A0", tier: "Free" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Authorization/policyAssignments`,
      `GET /subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}/providers/{resourceProviderNamespace}/{parentResourcePath}/{resourceType}/{resourceName}/providers/Microsoft.Authorization/policyAssignments`,
      `DELETE /{policyAssignmentId}`,
      `GET /{policyAssignmentId}`,
      `PUT /{policyAssignmentId}`,
      `DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`,
      `GET /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`,
      `PUT /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyClient", () => {
  test("listPolicyAssignments targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [ASSIGNMENT], nextLink: "https://management.azure.com/next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyClient({ fetch, token: "secret-token" });
    const result = await client.listPolicyAssignments(SUBSCRIPTION, { filter: "atScope()" });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(url.searchParams.get("api-version")).toBe("2018-05-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listPolicyAssignmentsForResourceGroup and ListForResource build the documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listPolicyAssignmentsForResourceGroup(SUBSCRIPTION, RESOURCE_GROUP);
    await client.listPolicyAssignmentsForResource({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "",
      resourceType: "domainNames",
      resourceName: "MyTestComputer.cloudapp.net",
      filter: "atScope()",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Authorization/policyAssignments`
    );
    const resourceUrl = new URL(calls[1]?.url ?? "");
    expect(resourceUrl.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Compute/domainNames/MyTestComputer.cloudapp.net/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(resourceUrl.searchParams.get("$filter")).toBe("atScope()");
  });

  test("by-ID operations use PUT with a JSON body, GET decoding and DELETE tolerating 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json(ASSIGNMENT, 201);
      }
      if (call === 2) {
        return json(ASSIGNMENT);
      }
      return new Response(null, { status: 204 });
    });
    const client = new PolicyClient({ fetch });
    const created = await client.createPolicyAssignmentById(ASSIGNMENT_ID, ASSIGNMENT);
    expect(created).toEqual(ASSIGNMENT);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASSIGNMENT);

    await expect(client.getPolicyAssignmentById(ASSIGNMENT_ID)).resolves.toEqual(ASSIGNMENT);
    expect(calls[1]?.method).toBe("GET");
    await expect(client.deletePolicyAssignmentById(ASSIGNMENT_ID)).resolves.toBeUndefined();
    expect(calls[2]?.method).toBe("DELETE");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
  });

  test("scope operations keep the multi-segment scope verbatim", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new PolicyClient({ fetch });
    await client.createPolicyAssignment(SCOPE, ASSIGNMENT_NAME, ASSIGNMENT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.Authorization/policyAssignments/${ASSIGNMENT_NAME}`
    );
    await client.getPolicyAssignment(SCOPE, ASSIGNMENT_NAME);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/${SCOPE}/providers/Microsoft.Authorization/policyAssignments/${ASSIGNMENT_NAME}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new PolicyClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyAssignments(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ errorCode: "Unavailable" }, 503));
    const failing = new PolicyClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPolicyAssignments(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "Unavailable" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new PolicyClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyAssignmentById("/subscriptions/../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listPolicyAssignments(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new PolicyClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection before issuing the request", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new PolicyClient({ fetch, headers: { "X-Bad": "value\r\nInjected: 1" } });
    await expect(client.listPolicyAssignments(SUBSCRIPTION)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(calls).toHaveLength(0);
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
    const { fetch } = mockFetch(() => json({ value: [ASSIGNMENT] }));
    const tools = createMcpTools(new PolicyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list");
    if (!tool) {
      throw new Error("policy_assignments_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [ASSIGNMENT] }));
  });

  test("policy_assignments_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Forbidden" }, 403));
    const server = createMcpServer(new PolicyClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_get", {
      scope: "",
      policyAssignmentName: ASSIGNMENT_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_assignments_get", {
      scope: SCOPE,
      policyAssignmentName: ASSIGNMENT_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_assignments_create tool forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const server = createMcpServer(new PolicyClient({ fetch }));
    const result = await server.callTool("policy_assignments_create", {
      scope: SCOPE,
      policyAssignmentName: ASSIGNMENT_NAME,
      body: ASSIGNMENT,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(ASSIGNMENT);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
