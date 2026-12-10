import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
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

const definition: PolicyDefinition = {
  id: "/subscriptions/sub-1/providers/Microsoft.Authorization/policyDefinitions/deny-nsg",
  name: "deny-nsg",
  properties: { displayName: "Deny NSG", mode: "All", policyType: "Custom" },
};

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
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
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("PolicyDefinitions_"))).toBe(
      true
    );
  });
});

describe("OrchidClient", () => {
  test("listBuiltInPolicyDefinitions hits the provider path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [definition], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listBuiltInPolicyDefinitions();
    expect(result.value).toEqual([definition]);
    expect(result.nextLink).toBe("next");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Authorization/policyDefinitions");
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBuiltInPolicyDefinition encodes the name and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(definition));
    const client = createClient({ fetch, accessToken: "secret-token" });
    const result = await client.getBuiltInPolicyDefinition("deny/nsg odd");
    expect(result).toEqual(definition);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Authorization/policyDefinitions/deny%2Fnsg%20odd"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("management group scope builds the nested provider path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listPolicyDefinitionsByManagementGroup("mg-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/mg-1/providers/Microsoft.Authorization/policyDefinitions"
    );
  });

  test("createOrUpdatePolicyDefinitionAtManagementGroup sends a PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(definition, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePolicyDefinitionAtManagementGroup(
      "mg-1",
      "deny-nsg",
      definition
    );
    expect(result).toEqual(definition);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(definition);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/mg-1/providers/Microsoft.Authorization/policyDefinitions/deny-nsg"
    );
  });

  test("deletePolicyDefinition accepts 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deletePolicyDefinition("sub-1", "deny-nsg")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyDefinitions/deny-nsg"
    );
  });

  test("getPolicyDefinition forwards a per-call api-version override", async () => {
    const { fetch, calls } = mockFetch(() => json(definition));
    const client = new OrchidClient({ fetch });
    await client.getPolicyDefinition("sub-1", "deny-nsg", { apiVersion: "2021-06-01" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2021-06-01");
  });

  test("createOrUpdatePolicyDefinition posts the body to the subscription scope", async () => {
    const { fetch, calls } = mockFetch(() => json(definition, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdatePolicyDefinition("sub-1", "deny-nsg", definition);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.Authorization/policyDefinitions/deny-nsg"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicyDefinitions("sub-1")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBuiltInPolicyDefinitions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBuiltInPolicyDefinition("deny-nsg")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBuiltInPolicyDefinitions()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listBuiltInPolicyDefinitions({ signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and origin mismatches", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/subscriptions/sub-1").origin).toBe("https://management.azure.com");
  });

  test("rejects empty path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getPolicyDefinition("", "deny-nsg")).rejects.toThrow(
      "Path parameter must not be empty"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "a\r\nb" },
      maxRetries: 0,
    });
    await expect(client.listBuiltInPolicyDefinitions()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
  });

  test("policy_definitions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [definition] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_list");
    if (!tool) {
      throw new Error("policy_definitions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [definition] });
  });

  test("policy_definitions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_definitions_get", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_definitions_get", {
      subscriptionId: "sub-1",
      policyDefinitionName: "deny-nsg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update tool forwards the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(definition, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_create_or_update");
    if (!tool) {
      throw new Error("policy_definitions_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      policyDefinitionName: "deny-nsg",
      body: { properties: { displayName: "Deny NSG", mode: "All" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Deny NSG", mode: "All" },
    });
  });

  test("delete tool rejects unknown body fields", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_delete");
    if (!tool) {
      throw new Error("policy_definitions_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub-1",
      policyDefinitionName: "deny-nsg",
      extra: true,
    });
    expect(result.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all tools", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-resources-policydefinitions-2016-12-01-swagger"
    );
  });
});
