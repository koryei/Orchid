import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicySetDefinition,
  type PolicySetDefinitionListResult,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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

const DEFINITION: PolicySetDefinition = {
  id: "/subscriptions/subid/providers/Microsoft.Authorization/policySetDefinitions/costManagement",
  name: "costManagement",
  properties: {
    description: "Policies required to minimize the risk of accidental cost overruns",
    displayName: "VM and Storage Cost Management",
    policyDefinitions: [
      {
        policyDefinitionId: "/subscriptions/subid/providers/Microsoft.Authorization/policyDefinitions/storageSkus",
      },
    ],
    policyType: "Custom",
  },
  type: "Microsoft.Authorization/policySetDefinitions",
};

const LIST_RESULT: PolicySetDefinitionListResult = {
  value: [DEFINITION],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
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
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listBuiltIn hits the built-in path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.listBuiltIn();
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Authorization/policySetDefinitions");
    expect(url.searchParams.get("api-version")).toBe("2017-06-01-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBuiltIn interpolates and encodes the definition name", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = createClient({ fetch });
    const result = await client.getBuiltIn({ policySetDefinitionName: "cost management" });
    expect(result).toEqual(DEFINITION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Authorization/policySetDefinitions/cost%20management"
    );
  });

  test("listByManagementGroup and getAtManagementGroup use the management group path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(LIST_RESULT) : json(DEFINITION)));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    await client.listByManagementGroup({ managementGroupId: "mgid" });
    await client.getAtManagementGroup({ managementGroupId: "mgid", policySetDefinitionName: "costManagement" });
    const first = new URL(calls[0]?.url ?? "");
    const second = new URL(calls[1]?.url ?? "");
    expect(first.pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/mgid/providers/Microsoft.Authorization/policySetDefinitions"
    );
    expect(second.pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/mgid/providers/Microsoft.Authorization/policySetDefinitions/costManagement"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateAtManagementGroup issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateAtManagementGroup({
      managementGroupId: "mgid",
      policySetDefinitionName: "costManagement",
      body: { properties: DEFINITION.properties },
    });
    expect(result.name).toBe("costManagement");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: DEFINITION.properties });
  });

  test("list, get, createOrUpdate and delete use the subscription path", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) return json(LIST_RESULT);
      if (call === 2) return json(DEFINITION);
      if (call === 3) return json(DEFINITION, 201);
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });
    await client.list({ subscriptionId: "subid" });
    await client.get({ subscriptionId: "subid", policySetDefinitionName: "costManagement" });
    await client.createOrUpdate({
      subscriptionId: "subid",
      policySetDefinitionName: "costManagement",
      body: { properties: { policyDefinitions: [] } },
    });
    await client.delete({ subscriptionId: "subid", policySetDefinitionName: "costManagement" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Authorization/policySetDefinitions"
    );
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Authorization/policySetDefinitions/costManagement"
    );
  });

  test("deleteAtManagementGroup tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteAtManagementGroup({ managementGroupId: "mgid", policySetDefinitionName: "costManagement" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errorCode: "Throttled" }, 429, { "Retry-After": "0" }) : json(DEFINITION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.get({ subscriptionId: "subid", policySetDefinitionName: "costManagement" })
    ).resolves.toEqual(DEFINITION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "Unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBuiltIn().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "Unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listBuiltIn()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listBuiltIn()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Authorization/policySetDefinitions")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.list({ subscriptionId: "" })).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBuiltIn({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(keys).toContain("GET /providers/Microsoft.Authorization/policySetDefinitions");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/{policySetDefinitionName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_set_definitions_list_built_in handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_set_definitions_list_built_in");
    if (!tool) {
      throw new Error("policy_set_definitions_list_built_in tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(LIST_RESULT));
  });

  test("policy_set_definitions_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ errorCode: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policy_set_definitions_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("policy_set_definitions_get", {
      subscriptionId: "subid",
      policySetDefinitionName: "costManagement",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("policy_set_definitions_create_or_update returns serialized data and unknown tools error", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(DEFINITION, 201)).fetch })
    );
    const ok = await server.callTool("policy_set_definitions_create_or_update", {
      subscriptionId: "subid",
      policySetDefinitionName: "costManagement",
      body: { properties: { policyDefinitions: [] } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DEFINITION));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("policy_set_definitions_delete_at_management_group serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_set_definitions_delete_at_management_group");
    if (!tool) {
      throw new Error("policy_set_definitions_delete_at_management_group tool missing");
    }
    const result = await tool.handler({ managementGroupId: "mgid", policySetDefinitionName: "costManagement" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
