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
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyDefinitionsClient", () => {
  test("listBuiltInPolicyDefinitions targets the management host with api-version", async () => {
    const payload = { value: [{ name: DEFINITION_NAME }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyDefinitionsClient({ fetch, token: "secret-token" });
    const result = await client.listBuiltInPolicyDefinitions();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Authorization/policyDefinitions");
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdatePolicyDefinition sends a JSON body and returns the created definition", async () => {
    const body: PolicyDefinition = {
      properties: {
        displayName: "Naming Convention",
        mode: "All",
        policyType: "Custom",
        parameters: { prefix: { type: "String" } },
      },
    };
    const created: PolicyDefinition = { id: "created", name: DEFINITION_NAME, properties: body.properties };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdatePolicyDefinition(SUBSCRIPTION, DEFINITION_NAME, body);
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Authorization/policyDefinitions/${DEFINITION_NAME}`
    );
  });

  test("management group get and delete resolve to the management group path", async () => {
    const definition: PolicyDefinition = { name: DEFINITION_NAME, properties: { policyType: "Custom" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(definition) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(
      client.getPolicyDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME)
    ).resolves.toEqual(definition);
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
    const definitions = { value: [{ name: "Audit" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(definitions)
    );
    const client = new PolicyDefinitionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyDefinitions(SUBSCRIPTION)).resolves.toEqual(definitions);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const failing = new PolicyDefinitionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getBuiltInPolicyDefinition(DEFINITION_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PolicyDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyDefinition(SUBSCRIPTION, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new PolicyDefinitionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBuiltInPolicyDefinitions()).rejects.toThrow("Malformed JSON response");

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

  test("policy_definitions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: DEFINITION_NAME }] }));
    const tools = createMcpTools(new PolicyDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_list");
    if (!tool) {
      throw new Error("policy_definitions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"value":[{"name":"${DEFINITION_NAME}"}]}`);
  });

  test("policy_definitions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden" } }, 403));
    const server = createMcpServer(new PolicyDefinitionsClient({ fetch }));
    const invalid = await server.callTool("policy_definitions_get", {
      subscriptionId: "",
      policyDefinitionName: DEFINITION_NAME,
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
    const { fetch, calls } = mockFetch(() => json({ id: "created" }, 201));
    const server = createMcpServer(new PolicyDefinitionsClient({ fetch }));
    const result = await server.callTool("policy_definitions_create_or_update_at_management_group", {
      managementGroupId: MANAGEMENT_GROUP,
      policyDefinitionName: DEFINITION_NAME,
      body: { properties: { policyType: "Custom", parameters: { prefix: { type: "String" } } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { policyType: "Custom", parameters: { prefix: { type: "String" } } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
