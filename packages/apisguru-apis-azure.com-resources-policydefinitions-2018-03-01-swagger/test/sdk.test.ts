import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyDefinition,
  type PolicyDefinitionListResult,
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

const DEFINITION: PolicyDefinition = {
  id: "/subscriptions/sub/providers/Microsoft.Authorization/policyDefinitions/ResourceNaming",
  name: "ResourceNaming",
  properties: {
    description: "Force resource names to begin with 'prefix' and end with 'suffix'",
    displayName: "Naming Convention",
    mode: "All",
    policyType: "Custom",
  },
  type: "Microsoft.Authorization/policyDefinitions",
};

const LIST_RESULT: PolicyDefinitionListResult = {
  value: [DEFINITION, { id: "/providers/Microsoft.Authorization/policyDefinitions/06a78e20", name: "06a78e20" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBuiltInPolicyDefinitions hits the built-in path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.listBuiltInPolicyDefinitions();
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Authorization/policyDefinitions");
    expect(url.searchParams.get("api-version")).toBe("2018-03-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBuiltInPolicyDefinition encodes the definition name", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = createClient({ fetch });
    const result = await client.getBuiltInPolicyDefinition({
      policyDefinitionName: "7433c107 6db4/4ad1",
      apiVersion: "2018-03-01",
    });
    expect(result).toEqual(DEFINITION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Authorization/policyDefinitions/7433c107%206db4%2F4ad1"
    );
  });

  test("listPolicyDefinitionsByManagementGroup uses the management group path", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    await client.listPolicyDefinitionsByManagementGroup({ managementGroupId: "My Management Group" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/My%20Management%20Group/providers/Microsoft.Authorization/policyDefinitions"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-03-01");
  });

  test("createOrUpdatePolicyDefinitionAtManagementGroup issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.createOrUpdatePolicyDefinitionAtManagementGroup(
      { managementGroupId: "mg", policyDefinitionName: "ResourceNaming" },
      { properties: { displayName: "Naming Convention" } }
    );
    expect(result.name).toBe("ResourceNaming");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Naming Convention" },
    });
  });

  test("getPolicyDefinition and deletePolicyDefinition use the subscription path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(DEFINITION) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const got = await client.getPolicyDefinition({
      subscriptionId: "ae640e6b",
      policyDefinitionName: "ResourceNaming",
    });
    expect(got).toEqual(DEFINITION);
    const deleted = await client.deletePolicyDefinition({
      subscriptionId: "ae640e6b",
      policyDefinitionName: "ResourceNaming",
    });
    expect(deleted).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/ae640e6b/providers/Microsoft.Authorization/policyDefinitions/ResourceNaming"
    );
  });

  test("createOrUpdatePolicyDefinition sends PUT on the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdatePolicyDefinition(
      { subscriptionId: "sub", policyDefinitionName: "ResourceNaming" },
      { properties: { mode: "Indexed" } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Authorization/policyDefinitions/ResourceNaming"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(LIST_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyDefinitions({ subscriptionId: "sub" })).resolves.toEqual(LIST_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBuiltInPolicyDefinitions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 400, message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPolicyDefinition({ subscriptionId: "s", policyDefinitionName: "n" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBuiltInPolicyDefinitions()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Authorization/policyDefinitions")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.listPolicyDefinitions({ subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const crlf = new OrchidClient({ headers: { "X-Test": "a\r\nb" } });
    return expect(crlf.listBuiltInPolicyDefinitions()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBuiltInPolicyDefinitions({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain("GET /providers/Microsoft.Authorization/policyDefinitions");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions/{policyDefinitionName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_definitions_list_built_in handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_list_built_in");
    if (!tool) {
      throw new Error("policy_definitions_list_built_in tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("policy_definitions_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_definitions_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("policy_definitions_get", {
      subscriptionId: "s",
      policyDefinitionName: "n",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update tool forwards the policy definition body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("policy_definitions_create_or_update", {
      subscriptionId: "sub",
      policyDefinitionName: "ResourceNaming",
      policyDefinition: {
        displayName: "Naming Convention",
        mode: "All",
        policyRule: { if: { field: "name" }, then: { effect: "deny" } },
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.properties.displayName).toBe("Naming Convention");
    expect(sent.properties.mode).toBe("All");
    expect(sent.properties.policyRule).toEqual({ if: { field: "name" }, then: { effect: "deny" } });
  });

  test("delete_at_management_group handler serializes the empty result and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_delete_at_management_group");
    if (!tool) {
      throw new Error("policy_definitions_delete_at_management_group tool missing");
    }
    const result = await tool.handler({ managementGroupId: "mg", policyDefinitionName: "n" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const server = createMcpServer(new OrchidClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
