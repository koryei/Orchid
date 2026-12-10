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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
  id: "/subscriptions/sub/providers/Microsoft.Authorization/policySetDefinitions/CostManagement",
  name: "CostManagement",
  type: "Microsoft.Authorization/policySetDefinitions",
  properties: {
    displayName: "Cost Management",
    description: "Policies to enforce low cost storage SKUs",
    metadata: { category: "Cost Management" },
    parameters: {},
    policyDefinitions: [
      {
        policyDefinitionId: "/providers/Microsoft.Authorization/policyDefinitions/7433c107-6db4-4ad1-b57a-a76dce0154a1",
        parameters: { listOfAllowedSKUs: { value: ["Standard_GRS", "Standard_LRS"] } },
      },
    ],
    policyType: "Custom",
  },
};

const LIST_RESULT: PolicySetDefinitionListResult = {
  value: [DEFINITION],
  nextLink: "https://management.azure.com/next?page=2",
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
    expect(SDK_ENDPOINTS).toHaveLength(10);
  });
});

describe("OrchidClient", () => {
  test("policySetDefinitionsListBuiltIn hits the built-in collection path", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch });
    const result = await client.policySetDefinitionsListBuiltIn();
    expect(result).toEqual(LIST_RESULT);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Authorization/policySetDefinitions");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("policySetDefinitionsGetBuiltIn interpolates and encodes the name", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = createClient({ fetch });
    const result = await client.policySetDefinitionsGetBuiltIn({
      policySetDefinitionName: "Cost Management/1",
      apiVersion: "2019-06-01",
    });
    expect(result).toEqual(DEFINITION);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/providers/Microsoft.Authorization/policySetDefinitions/Cost%20Management%2F1"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("management group list and get use the management group prefix", async () => {
    const { fetch, calls } = mockFetch((url) => (url.pathname.endsWith("/CostManagement") ? json(DEFINITION) : json(LIST_RESULT)));
    const client = new OrchidClient({ fetch });
    const list = await client.policySetDefinitionsListByManagementGroup({ managementGroupId: "MyManagementGroup" });
    expect(list).toEqual(LIST_RESULT);
    const single = await client.policySetDefinitionsGetAtManagementGroup({
      managementGroupId: "MyManagementGroup",
      policySetDefinitionName: "CostManagement",
    });
    expect(single).toEqual(DEFINITION);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/MyManagementGroup/providers/Microsoft.Authorization/policySetDefinitions"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Management/managementgroups/MyManagementGroup/providers/Microsoft.Authorization/policySetDefinitions/CostManagement"
    );
  });

  test("management group create issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.policySetDefinitionsCreateOrUpdateAtManagementGroup({
      managementGroupId: "mg",
      policySetDefinitionName: "CostManagement",
      body: DEFINITION,
    });
    expect(result.name).toBe("CostManagement");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(DEFINITION);
  });

  test("management group delete tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.policySetDefinitionsDeleteAtManagementGroup({
      managementGroupId: "mg",
      policySetDefinitionName: "CostManagement",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2019-06-01");
  });

  test("subscription list, get, create and delete map onto the subscription paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "PUT") return json(DEFINITION, 201);
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      return url.pathname.endsWith("/CostManagement") ? json(DEFINITION) : json(LIST_RESULT);
    });
    const client = new OrchidClient({ fetch });
    const subscriptionId = "ae640e6b-ba3e-4256-9d62-2993eecfa6f2";
    expect(await client.policySetDefinitionsList({ subscriptionId })).toEqual(LIST_RESULT);
    expect(await client.policySetDefinitionsGet({ subscriptionId, policySetDefinitionName: "CostManagement" })).toEqual(
      DEFINITION
    );
    expect(
      await client.policySetDefinitionsCreateOrUpdate({
        subscriptionId,
        policySetDefinitionName: "CostManagement",
        body: DEFINITION,
      })
    ).toEqual(DEFINITION);
    expect(
      await client.policySetDefinitionsDelete({ subscriptionId, policySetDefinitionName: "CostManagement" })
    ).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions`
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${subscriptionId}/providers/Microsoft.Authorization/policySetDefinitions/CostManagement`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(DEFINITION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.policySetDefinitionsGet({ subscriptionId: "s", policySetDefinitionName: "CostManagement" })
    ).resolves.toEqual(DEFINITION);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "Unavailable", httpStatus: "503" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.policySetDefinitionsListBuiltIn().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errorCode: "Unavailable", httpStatus: "503" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ errorCode: "InvalidRequest" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.policySetDefinitionsListBuiltIn()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.policySetDefinitionsListBuiltIn()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, CRLF headers and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Authorization/policySetDefinitions")).toThrow(
      "Unsupported protocol"
    );
    const safeClient = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() =>
      safeClient.policySetDefinitionsGet({ subscriptionId: "", policySetDefinitionName: "x" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      safeClient.policySetDefinitionsListByManagementGroup({ managementGroupId: "" })
    ).toThrow("Missing required path parameter");
  });

  test("blocks cross-origin base URLs (SSRF) and header injection", async () => {
    const { fetch } = mockFetch(() => json(LIST_RESULT));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/providers")).toThrow("URL origin mismatch");
    const crlfClient = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(crlfClient.policySetDefinitionsListBuiltIn()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.policySetDefinitionsListBuiltIn({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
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
    const invalid = await server.callTool("policy_set_definitions_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("policy_set_definitions_get", {
      subscriptionId: "s",
      policySetDefinitionName: "CostManagement",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_or_update tool forwards the body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("policy_set_definitions_create_or_update", {
      subscriptionId: "sub",
      policySetDefinitionName: "CostManagement",
      body: DEFINITION,
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(DEFINITION));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("management group delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_set_definitions_delete_at_management_group");
    if (!tool) {
      throw new Error("policy_set_definitions_delete_at_management_group tool missing");
    }
    const result = await tool.handler({
      managementGroupId: "mg",
      policySetDefinitionName: "CostManagement",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
