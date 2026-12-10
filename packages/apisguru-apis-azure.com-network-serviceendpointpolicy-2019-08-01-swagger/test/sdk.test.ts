import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceEndpointPolicy,
  type ServiceEndpointPolicyDefinition,
  type ServiceEndpointPolicyDefinitionListResult,
  type ServiceEndpointPolicyListResult,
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

const POLICY: ServiceEndpointPolicy = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/serviceEndpointPolicies/pol1",
  location: "westus",
  name: "pol1",
  tags: { tag1: "value1" },
  type: "Microsoft.Network/serviceEndpointPolicies",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "00000000-0000-0000-0000-000000000000",
    serviceEndpointPolicyDefinitions: [],
    subnets: [],
  },
};

const POLICY_LIST: ServiceEndpointPolicyListResult = { value: [POLICY] };

const DEFINITION: ServiceEndpointPolicyDefinition = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/serviceEndpointPolicies/pol1/serviceEndpointPolicyDefinitions/def1",
  name: "def1",
  properties: {
    description: "Storage Service EndpointPolicy Definition",
    service: "Microsoft.Storage",
    serviceResources: ["/subscriptions/subid1"],
  },
};

const DEFINITION_LIST: ServiceEndpointPolicyDefinitionListResult = { value: [DEFINITION] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("serviceEndpointPoliciesList hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.serviceEndpointPoliciesList({ subscriptionId: "sub" });
    expect(result).toEqual(POLICY_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/ServiceEndpointPolicies");
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("serviceEndpointPoliciesListByResourceGroup encodes the resource group segment", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = createClient({ fetch });
    await client.serviceEndpointPoliciesListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "rg 1" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%201/providers/Microsoft.Network/serviceEndpointPolicies"
    );
  });

  test("serviceEndpointPoliciesGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.serviceEndpointPoliciesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
      expand: "subnets",
    });
    expect(result.name).toBe("pol1");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("serviceEndpointPoliciesCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.serviceEndpointPoliciesCreateOrUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", serviceEndpointPolicyName: "pol1" },
      { location: "westus", tags: { env: "test" } }
    );
    expect(result).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("serviceEndpointPoliciesUpdate issues PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    await client.serviceEndpointPoliciesUpdate(
      { subscriptionId: "sub", resourceGroupName: "rg1", serviceEndpointPolicyName: "pol1" },
      { tags: { tag1: "value1", tag2: "value2" } }
    );
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1", tag2: "value2" } });
  });

  test("serviceEndpointPoliciesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.serviceEndpointPoliciesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("serviceEndpointPolicyDefinitionsListByResourceGroup targets the definitions collection", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.serviceEndpointPolicyDefinitionsListByResourceGroup({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
    });
    expect(result).toEqual(DEFINITION_LIST);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/serviceEndpointPolicies/pol1/serviceEndpointPolicyDefinitions"
    );
  });

  test("serviceEndpointPolicyDefinitionsGet targets the definition item", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = new OrchidClient({ fetch });
    const result = await client.serviceEndpointPolicyDefinitionsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
      serviceEndpointPolicyDefinitionName: "def1",
    });
    expect(result.name).toBe("def1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("serviceEndpointPolicyDefinitionsCreateOrUpdate issues PUT with a body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 200));
    const client = new OrchidClient({ fetch });
    await client.serviceEndpointPolicyDefinitionsCreateOrUpdate(
      {
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        serviceEndpointPolicyName: "pol1",
        serviceEndpointPolicyDefinitionName: "def1",
      },
      { properties: { service: "Microsoft.Storage", serviceResources: ["/subscriptions/subid1"] } }
    );
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { service: "Microsoft.Storage", serviceResources: ["/subscriptions/subid1"] },
    });
  });

  test("serviceEndpointPolicyDefinitionsDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch(() => json({}, 200));
    const client = new OrchidClient({ fetch });
    await client.serviceEndpointPolicyDefinitionsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
      serviceEndpointPolicyDefinitionName: "def1",
    });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.serviceEndpointPoliciesGet({
        subscriptionId: "sub",
        resourceGroupName: "rg1",
        serviceEndpointPolicyName: "pol1",
      })
    ).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.serviceEndpointPoliciesList({ subscriptionId: "sub" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serviceEndpointPoliciesList({ subscriptionId: "sub" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.serviceEndpointPoliciesList({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, traversal segments and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies")
    ).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() =>
      https.serviceEndpointPoliciesListByResourceGroup({ subscriptionId: "", resourceGroupName: "rg1" })
    ).toThrow("Missing required path parameter");
    expect(() =>
      https.serviceEndpointPoliciesListByResourceGroup({ subscriptionId: "sub", resourceGroupName: "../etc" })
    ).toThrow("traversal blocked");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(client.serviceEndpointPoliciesList({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.serviceEndpointPoliciesList({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}"
    );
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("service_endpoint_policies_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_list");
    if (!tool) {
      throw new Error("service_endpoint_policies_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_LIST));
  });

  test("service_endpoint_policies_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_endpoint_policies_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("service_endpoint_policies_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update tool forwards tags and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("service_endpoint_policies_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
      body: { tags: { a: "b" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(POLICY));
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { a: "b" } });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("definition delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policy_definitions_delete");
    if (!tool) {
      throw new Error("service_endpoint_policy_definitions_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
      serviceEndpointPolicyDefinitionName: "def1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("definition create-or-update handler forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("service_endpoint_policy_definitions_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "pol1",
      serviceEndpointPolicyDefinitionName: "def1",
      body: { properties: { service: "Microsoft.Storage" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { service: "Microsoft.Storage" } });
  });
});
