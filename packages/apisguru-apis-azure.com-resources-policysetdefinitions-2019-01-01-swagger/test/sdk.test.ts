import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicySetDefinitionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicySetDefinition,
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
const MANAGEMENT_GROUP = "MyManagementGroup";
const DEFINITION_NAME = "CostManagement";

const definition: PolicySetDefinition = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policySetDefinitions/${DEFINITION_NAME}`,
  name: DEFINITION_NAME,
  properties: {
    description: "Policies to enforce low cost storage SKUs",
    displayName: "Cost Management",
    metadata: { category: "Cost Management" },
    policyDefinitions: [{ policyDefinitionId: "/providers/Microsoft.Authorization/policyDefinitions/7433c107" }],
    policyType: "Custom",
  },
  type: "Microsoft.Authorization/policySetDefinitions",
};

const createBody = {
  properties: {
    displayName: "Cost Management",
    policyDefinitions: [{ policyDefinitionId: "/providers/Microsoft.Authorization/policyDefinitions/7433c107" }],
    policyType: "Custom" as const,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Authorization/policySetDefinitions",
      "GET /providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      "GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions",
      "DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      "GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      "PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicySetDefinitionsClient", () => {
  test("listPolicySetDefinitions targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [definition], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicySetDefinitionsClient({ fetch, token: "secret-token" });
    const result = await client.listPolicySetDefinitions(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policySetDefinitions`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createPolicySetDefinition sends a JSON body and returns the created definition", async () => {
    const { fetch, calls } = mockFetch(() => json(definition, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdatePolicySetDefinition(SUBSCRIPTION, DEFINITION_NAME, createBody);
    expect(result).toEqual(definition);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(createBody);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policySetDefinitions/${DEFINITION_NAME}`
    );
  });

  test("management group createOrUpdate and delete resolve correctly", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(definition, 201) : new Response(null, { status: 200 })
    );
    const client = createClient({ fetch });
    await expect(
      client.createOrUpdatePolicySetDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME, createBody)
    ).resolves.toEqual(definition);
    await expect(
      client.deletePolicySetDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Management/managementgroups/${MANAGEMENT_GROUP}/providers/Microsoft.Authorization/policySetDefinitions/${DEFINITION_NAME}`
    );
  });

  test("built-in get and management group list use the documented paths", async () => {
    const list = { value: [definition] };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(definition) : json(list)));
    const client = createClient({ fetch });
    await expect(client.getBuiltInPolicySetDefinition(DEFINITION_NAME)).resolves.toEqual(definition);
    await expect(client.listPolicySetDefinitionsByManagementGroup(MANAGEMENT_GROUP)).resolves.toEqual(list);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Authorization/policySetDefinitions/${DEFINITION_NAME}`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Management/managementgroups/${MANAGEMENT_GROUP}/providers/Microsoft.Authorization/policySetDefinitions`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(definition)
    );
    const client = new PolicySetDefinitionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPolicySetDefinition(SUBSCRIPTION, DEFINITION_NAME)).resolves.toEqual(definition);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ errorMessage: "down" }, 503));
    const failing = new PolicySetDefinitionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBuiltInPolicySetDefinitions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorMessage: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PolicySetDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getBuiltInPolicySetDefinition("../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicySetDefinitionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBuiltInPolicySetDefinitions()).rejects.toThrow("Malformed JSON response");

    expect(() => new PolicySetDefinitionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("policy_set_definitions_list_built_in handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: DEFINITION_NAME }] }));
    const tools = createMcpTools(new PolicySetDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_set_definitions_list_built_in");
    if (!tool) {
      throw new Error("policy_set_definitions_list_built_in tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"CostManagement\"}]}");
  });

  test("policy_set_definitions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errorMessage: "forbidden" }, 403));
    const server = createMcpServer(new PolicySetDefinitionsClient({ fetch }));
    const invalid = await server.callTool("policy_set_definitions_get", {
      subscriptionId: "",
      policySetDefinitionName: DEFINITION_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_set_definitions_get", {
      subscriptionId: SUBSCRIPTION,
      policySetDefinitionName: DEFINITION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_set_definitions_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(definition, 201));
    const server = createMcpServer(new PolicySetDefinitionsClient({ fetch }));
    const result = await server.callTool("policy_set_definitions_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      policySetDefinitionName: DEFINITION_NAME,
      body: createBody,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(createBody);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
