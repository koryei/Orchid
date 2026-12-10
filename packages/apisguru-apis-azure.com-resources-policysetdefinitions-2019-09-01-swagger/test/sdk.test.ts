import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicySetDefinitionsClient,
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

const SUB = "ae640e6b-ba3e-4256-9d62-2993eecfa6f2";
const MG = "MyManagementGroup";
const AUTHZ = "/providers/Microsoft.Authorization/policySetDefinitions";

const sampleDefinition: PolicySetDefinition = {
  id: `/subscriptions/${SUB}${AUTHZ}/CostManagement`,
  name: "CostManagement",
  type: "Microsoft.Authorization/policySetDefinitions",
  properties: {
    displayName: "Cost Management",
    description: "Policies to enforce low cost storage SKUs",
    policyType: "Custom",
    policyDefinitions: [
      {
        policyDefinitionId: `/subscriptions/${SUB}/providers/Microsoft.Authorization/policyDefinitions/7433c107`,
        policyDefinitionReferenceId: "Limit_Skus",
      },
    ],
  },
};

const sampleList: PolicySetDefinitionListResult = {
  value: [sampleDefinition],
  nextLink: "https://management.azure.com/next",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${AUTHZ}`,
      `GET ${AUTHZ}/{policySetDefinitionName}`,
      `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}${AUTHZ}`,
      `DELETE /providers/Microsoft.Management/managementgroups/{managementGroupId}${AUTHZ}/{policySetDefinitionName}`,
      `GET /providers/Microsoft.Management/managementgroups/{managementGroupId}${AUTHZ}/{policySetDefinitionName}`,
      `PUT /providers/Microsoft.Management/managementgroups/{managementGroupId}${AUTHZ}/{policySetDefinitionName}`,
      `GET /subscriptions/{subscriptionId}${AUTHZ}`,
      `DELETE /subscriptions/{subscriptionId}${AUTHZ}/{policySetDefinitionName}`,
      `GET /subscriptions/{subscriptionId}${AUTHZ}/{policySetDefinitionName}`,
      `PUT /subscriptions/{subscriptionId}${AUTHZ}/{policySetDefinitionName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicySetDefinitionsClient", () => {
  test("lists built-in definitions with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const client = new PolicySetDefinitionsClient({ fetch, accessToken: "token-value" });
    const result = await client.listBuiltInPolicySetDefinitions();
    expect(result.value?.[0]?.name).toBe("CostManagement");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(AUTHZ);
    expect(url.searchParams.get("api-version")).toBe("2019-09-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("gets a built-in definition by name", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDefinition));
    const client = createClient({ fetch });
    const definition = await client.getBuiltInPolicySetDefinition("1f3afdf9");
    expect(definition.properties?.policyType).toBe("Custom");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${AUTHZ}/1f3afdf9`);
  });

  test("management group flows address the nested scope", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(sampleList) : call === 2 ? json(sampleDefinition) : new Response("", { status: 200 })
    );
    const client = new PolicySetDefinitionsClient({ fetch });
    const list = await client.listByManagementGroup(MG);
    expect(list.value).toHaveLength(1);
    await client.getAtManagementGroup(MG, "CostManagement");
    await expect(client.deleteAtManagementGroup(MG, "CostManagement")).resolves.toBeUndefined();
    const prefix = `/providers/Microsoft.Management/managementgroups/${MG}${AUTHZ}`;
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${prefix}`,
      `GET ${prefix}/CostManagement`,
      `DELETE ${prefix}/CostManagement`,
    ]);
  });

  test("create or update at management group sends the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDefinition, 201));
    const client = new PolicySetDefinitionsClient({ fetch });
    const created = await client.createOrUpdateAtManagementGroup(MG, "CostManagement", {
      properties: { policyDefinitions: [{ policyDefinitionId: "/providers/x" }] },
    });
    expect(created.name).toBe("CostManagement");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { policyDefinitions: [{ policyDefinitionId: "/providers/x" }] },
    });
  });

  test("subscription flows list, get, delete and put", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "GET"
        ? json(sampleList)
        : init?.method === "PUT"
          ? json(sampleDefinition)
          : new Response("", { status: 204 })
    );
    const client = new PolicySetDefinitionsClient({ fetch });
    await client.listPolicySetDefinitions(SUB);
    await client.getPolicySetDefinition(SUB, "CostManagement");
    await client.deletePolicySetDefinition(SUB, "CostManagement");
    await client.createOrUpdatePolicySetDefinition(SUB, "CostManagement", {
      properties: { policyDefinitions: [{ policyDefinitionId: "/providers/x" }] },
    });
    const prefix = `/subscriptions/${SUB}${AUTHZ}`;
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${prefix}`,
      `GET ${prefix}/CostManagement`,
      `DELETE ${prefix}/CostManagement`,
      `PUT ${prefix}/CostManagement`,
    ]);
  });

  test("rejects path traversal and missing parameters", async () => {
    const client = new PolicySetDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getPolicySetDefinition(SUB, "../secret")).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl(`${AUTHZ}/{policySetDefinitionName}`, {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() =>
      new PolicySetDefinitionsClient({ baseUrl: "ftp://example.test" }).buildUrl(AUTHZ)
    ).toThrow("Unsupported protocol");
    const client = new PolicySetDefinitionsClient({ baseUrl: "https://example.test/cloud/" });
    expect(client.buildUrl(AUTHZ).toString()).toBe(
      `https://example.test/cloud${AUTHZ}?api-version=2019-09-01`
    );
    expect(client.buildUrl(AUTHZ, {}, "2020-01-01").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "0" })
        : json(sampleList)
    );
    const client = new PolicySetDefinitionsClient({ fetch, baseDelayMs: 1 });
    await expect(client.listBuiltInPolicySetDefinitions()).resolves.toEqual(sampleList);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with the Azure error code when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "ServiceUnavailable", message: "down" } }, 503)
    );
    const client = new PolicySetDefinitionsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBuiltInPolicySetDefinitions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.code).toBe("ServiceUnavailable");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new PolicySetDefinitionsClient({ fetch, maxRetries: 3 });
    await expect(client.getBuiltInPolicySetDefinition("nope")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new PolicySetDefinitionsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.listBuiltInPolicySetDefinitions({ signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new PolicySetDefinitionsClient({
      fetch: mockFetch(() => json(sampleList)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listBuiltInPolicySetDefinitions()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDefinition));
    const tools = createMcpTools(new PolicySetDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_set_definitions_get");
    if (!tool) {
      throw new Error("policy_set_definitions_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      policySetDefinitionName: "CostManagement",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("CostManagement");
    expect(calls).toHaveLength(1);
  });

  test("validates input before calling the API and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const server = createMcpServer(new PolicySetDefinitionsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("policy_set_definitions_get", { subscriptionId: "bad id!" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("policy_set_definitions_get", {
      subscriptionId: SUB,
      policySetDefinitionName: "CostManagement",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create/update and delete handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json(sampleDefinition, 201) : new Response("", { status: 200 })
    );
    const server = createMcpServer(new PolicySetDefinitionsClient({ fetch }));
    const created = await server.callTool("policy_set_definitions_create_or_update", {
      subscriptionId: SUB,
      policySetDefinitionName: "CostManagement",
      body: { properties: { policyDefinitions: [{ policyDefinitionId: "/providers/x" }] } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("CostManagement");
    const deleted = await server.callTool("policy_set_definitions_delete", {
      subscriptionId: SUB,
      policySetDefinitionName: "CostManagement",
    });
    expect(deleted.content[0]?.text).toBe(JSON.stringify({ deleted: "CostManagement", scope: SUB }));
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
    const emptyBody = await server.callTool(
      "policy_set_definitions_create_or_update_at_management_group",
      {
        managementGroupId: MG,
        policySetDefinitionName: "CostManagement",
        body: { properties: { policyDefinitions: [] } },
      }
    );
    expect(emptyBody.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new PolicySetDefinitionsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe(
      "apisguru-apis-azure.com-resources-policysetdefinitions-2019-09-01-swagger"
    );
    expect(server.version).toBe("2019-09-01");
  });
});
