import { describe, expect, test } from "bun:test";
import { ApiError, PolicyClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "example-rg";
const ASSIGNMENT_NAME = "my-assignment";
const SCOPE = `/subscriptions/${SUB}/resourceGroups/${RG}`;
const ASSIGNMENT_ID = `${SCOPE}/providers/Microsoft.Authorization/policyAssignments/${ASSIGNMENT_NAME}`;
const ASSIGNMENT = {
  id: ASSIGNMENT_ID,
  name: ASSIGNMENT_NAME,
  type: "Microsoft.Authorization/policyAssignments",
  properties: {
    displayName: "Require tag",
    policyDefinitionId: "/providers/Microsoft.Authorization/policyDefinitions/abc",
    scope: SCOPE,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 9 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
      expect(["GET", "PUT", "DELETE"]).toContain(endpoint.method);
    }
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyAssignments");
    expect(keys).toContain("PUT /{policyAssignmentId}");
    expect(keys).toContain("DELETE /{scope}/providers/Microsoft.Authorization/policyAssignments/{policyAssignmentName}");
  });
});

describe("PolicyClient", () => {
  test("list sends api-version and decodes the payload", async () => {
    const payload = { value: [ASSIGNMENT], nextLink: "https://next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyClient({ fetch });
    await expect(client.list({ subscriptionId: SUB })).resolves.toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Authorization/policyAssignments`);
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("list forwards $filter and defaults the subscription id", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.list({ filter: "atScope()" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$filter")).toBe("atScope()");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Authorization/policyAssignments`);
  });

  test("listForResourceGroup addresses the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new PolicyClient({ fetch, subscriptionId: SUB });
    await client.listForResourceGroup({ resourceGroupName: RG });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Authorization/policyAssignments`
    );
  });

  test("listForResource keeps raw parent resource path and resource type", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new PolicyClient({ fetch, subscriptionId: SUB });
    await client.listForResource({
      resourceGroupName: RG,
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "virtualMachines/vm1/extensions",
      resourceType: "Microsoft.Compute/virtualMachines",
      resourceName: "vm1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourcegroups/${RG}/providers/Microsoft.Compute/virtualMachines/vm1/extensions/Microsoft.Compute/virtualMachines/vm1/providers/Microsoft.Authorization/policyAssignments`
    );
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
  });

  test("getById and createById use the raw assignment id path", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT, 201));
    const client = new PolicyClient({ fetch });
    const got = await client.getById(ASSIGNMENT_ID);
    expect(got.name).toBe(ASSIGNMENT_NAME);
    const created = await client.createById(ASSIGNMENT_ID, ASSIGNMENT);
    expect(created.properties?.displayName).toBe("Require tag");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(ASSIGNMENT);
  });

  test("delete and deleteById return the deleted assignment", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const client = new PolicyClient({ fetch });
    const byScope = await client.delete(SCOPE, ASSIGNMENT_NAME);
    expect(byScope?.name).toBe(ASSIGNMENT_NAME);
    const byId = await client.deleteById(ASSIGNMENT_ID);
    expect(byId.id).toBe(ASSIGNMENT_ID);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("delete tolerates a 204 No Content response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new PolicyClient({ fetch });
    await expect(client.delete(SCOPE, ASSIGNMENT_NAME)).resolves.toBeUndefined();
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new PolicyClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.list({ subscriptionId: SUB })).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const client = new PolicyClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.get(SCOPE, ASSIGNMENT_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new PolicyClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.list({ subscriptionId: SUB })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new PolicyClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getById(ASSIGNMENT_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe base urls, missing subscription ids and path traversal", () => {
    expect(() =>
      new PolicyClient({ baseUrl: "ftp://example.test" }).buildUrl("/{scope}", { scope: SCOPE })
    ).toThrow("Unsupported protocol");
    const client = new PolicyClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.list()).toThrow("subscriptionId");
    expect(() => client.get(SCOPE, "../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => client.get(SCOPE, "bad\r\nname")).toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(keys).toContain(`${endpoint.method} ${endpoint.path}`);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_assignments_get_by_id handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(ASSIGNMENT));
    const tools = createMcpTools(new PolicyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_get_by_id");
    if (!tool) {
      throw new Error("policy_assignments_get_by_id tool missing");
    }
    const result = await tool.handler({ policyAssignmentId: ASSIGNMENT_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ASSIGNMENT));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ASSIGNMENT_ID);
  });

  test("policy_assignments_create validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "BadRequest" } }, 400));
    const server = createMcpServer(new PolicyClient({ fetch }));
    const invalid = await server.callTool("policy_assignments_create", { scope: SCOPE });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("policy_assignments_create", {
      scope: SCOPE,
      policyAssignmentName: ASSIGNMENT_NAME,
      body: { properties: { displayName: "Require tag" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
  });

  test("policy_assignments_list_for_resource validates resource group names", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new PolicyClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_assignments_list_for_resource");
    if (!tool) {
      throw new Error("policy_assignments_list_for_resource tool missing");
    }
    const invalid = await tool.handler({
      resourceGroupName: "bad name!",
      resourceProviderNamespace: "Microsoft.Compute",
      parentResourcePath: "",
      resourceType: "virtualMachines",
      resourceName: "vm1",
    });
    expect(invalid.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new PolicyClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toContain("policyassignments");
    expect(server.version).toBe("2016-12-01");
  });
});
