import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyDefinitionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
const MANAGEMENT_GROUP = "MyManagementGroup";
const DEFINITION_NAME = "ResourceNaming";

const DEFINITION: PolicyDefinition = {
  id: `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyDefinitions/${DEFINITION_NAME}`,
  name: DEFINITION_NAME,
  properties: {
    displayName: "Naming Convention",
    description: "Force resource names to begin with prefix",
    mode: "All",
    policyRule: { if: { field: "name", like: "prefix*" }, then: { effect: "deny" } },
    policyType: "Custom",
  },
  type: "Microsoft.Authorization/policyDefinitions",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Authorization/policyDefinitions",
      "GET /providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      "GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions",
      "DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      "GET /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      "PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions",
      "DELETE /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyDefinitionsClient", () => {
  test("listPolicyDefinitions targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [DEFINITION], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyDefinitionsClient({ fetch, token: "secret-token" });
    const result = await client.listPolicyDefinitions(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyDefinitions`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getBuiltInPolicyDefinition encodes the name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = createClient({ fetch });
    const result = await client.getBuiltInPolicyDefinition("7433c107-6db4-4ad1-b57a-a76dce0154a1");
    expect(result).toEqual(DEFINITION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Authorization/policyDefinitions/7433c107-6db4-4ad1-b57a-a76dce0154a1"
    );
  });

  test("subscription create sends a JSON body and returns the created definition", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdatePolicyDefinition(SUBSCRIPTION, DEFINITION_NAME, DEFINITION);
    expect(result).toEqual(DEFINITION);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(DEFINITION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyDefinitions/${DEFINITION_NAME}`
    );
  });

  test("management group get and delete resolve to the same path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(DEFINITION) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.getPolicyDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME)
    ).resolves.toEqual(DEFINITION);
    await expect(
      client.deletePolicyDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/providers/Microsoft.Management/managementgroups/${MANAGEMENT_GROUP}/providers/Microsoft.Authorization/policyDefinitions/${DEFINITION_NAME}`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const list = { value: [DEFINITION] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(list)
    );
    const client = new PolicyDefinitionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBuiltInPolicyDefinitions()).resolves.toEqual(list);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PolicyDefinitionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listPolicyDefinitionsByManagementGroup(MANAGEMENT_GROUP).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new PolicyDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyDefinition(SUBSCRIPTION, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyDefinitionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBuiltInPolicyDefinitions()).rejects.toThrow("Malformed JSON response");

    const crlf = new PolicyDefinitionsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nb" },
    });
    await expect(crlf.listBuiltInPolicyDefinitions()).rejects.toThrow("Invalid CRLF sequence");

    expect(() => new PolicyDefinitionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("policy_definitions_list_built_in handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: DEFINITION_NAME }] }));
    const tools = createMcpTools(new PolicyDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_list_built_in");
    if (!tool) {
      throw new Error("policy_definitions_list_built_in tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"ResourceNaming\"}]}");
  });

  test("policy_definitions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PolicyDefinitionsClient({ fetch }));
    const invalid = await server.callTool("policy_definitions_get", {
      subscriptionId: "",
      policyDefinitionName: "x",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_definitions_get", {
      subscriptionId: SUBSCRIPTION,
      policyDefinitionName: DEFINITION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_definitions_create_or_update_at_management_group forwards the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const server = createMcpServer(new PolicyDefinitionsClient({ fetch }));
    const result = await server.callTool("policy_definitions_create_or_update_at_management_group", {
      managementGroupId: MANAGEMENT_GROUP,
      policyDefinitionName: DEFINITION_NAME,
      body: DEFINITION,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(DEFINITION);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
