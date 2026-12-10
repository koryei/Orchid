import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ServiceEndpointPolicy,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

const SUBSCRIPTION = "subid";
const RESOURCE_GROUP = "rg1";
const POLICY_NAME = "testPolicy";
const DEFINITION_NAME = "testDefinition";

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

function empty(status: number, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const POLICY_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/serviceEndpointPolicies/${POLICY_NAME}`;
const DEFINITION_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions/${DEFINITION_NAME}`;

/** Minimal valid input for every MCP tool, keyed by tool name. */
const TOOL_INPUTS: Readonly<Record<string, Record<string, unknown>>> = {
  service_endpoint_policies_list: { subscriptionId: SUBSCRIPTION },
  service_endpoint_policies_list_by_resource_group: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
  },
  service_endpoint_policies_get: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
  },
  service_endpoint_policies_create_or_update: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
    body: { location: "westus" },
  },
  service_endpoint_policies_update: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
    tags: { env: "prod" },
  },
  service_endpoint_policies_delete: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
  },
  service_endpoint_policy_definitions_list_by_resource_group: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
  },
  service_endpoint_policy_definitions_get: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
    serviceEndpointPolicyDefinitionName: DEFINITION_NAME,
  },
  service_endpoint_policy_definitions_create_or_update: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
    serviceEndpointPolicyDefinitionName: DEFINITION_NAME,
    body: { properties: { service: "Microsoft.Storage" } },
  },
  service_endpoint_policy_definitions_delete: {
    subscriptionId: SUBSCRIPTION,
    resourceGroupName: RESOURCE_GROUP,
    serviceEndpointPolicyName: POLICY_NAME,
    serviceEndpointPolicyDefinitionName: DEFINITION_NAME,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies`
    );
    expect(keys).toContain(
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}`
    );
    expect(keys).toContain(
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies builds the subscription URL with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "testPolicy" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicies(SUBSCRIPTION);
    expect(result.value).toEqual([{ name: "testPolicy" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/ServiceEndpointPolicies`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getServiceEndpointPolicy forwards $expand and an api-version override", async () => {
    const policy: ServiceEndpointPolicy = { id: "id-1", name: POLICY_NAME, location: "westus" };
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = createClient({ fetch, token: "token-value" });
    const result = await client.getServiceEndpointPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME, {
      expand: "subnets",
      apiVersion: "2020-01-01",
    });
    expect(result).toEqual(policy);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateServiceEndpointPolicy sends a JSON PUT body", async () => {
    const created: ServiceEndpointPolicy = { id: "id-1", name: POLICY_NAME };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateServiceEndpointPolicy(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      POLICY_NAME,
      { location: "westus", tags: { env: "prod" } }
    );
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      tags: { env: "prod" },
    });
  });

  test("updateServiceEndpointPolicy patches tags only", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY_NAME, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateServiceEndpointPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME, {
      tag1: "value1",
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteServiceEndpointPolicy resolves on 202 without a body", async () => {
    const { fetch, calls } = mockFetch(() => empty(202));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteServiceEndpointPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("deleteServiceEndpointPolicy polls the Location receipt when asked", async () => {
    const location = `https://management.azure.com${POLICY_PATH}/operationResults/1`;
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? empty(202, { Location: location, "Retry-After": "0" }) : empty(204)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1 });
    await client.deleteServiceEndpointPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME, {
      waitForCompletion: true,
    });
    expect(calls).toHaveLength(2);
    expect(calls[1]?.url).toBe(location);
  });

  test("listServiceEndpointPolicyDefinitions hits the nested definitions path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: DEFINITION_NAME }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicyDefinitions(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      POLICY_NAME
    );
    expect(result.value).toEqual([{ name: DEFINITION_NAME }]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICY_PATH}/serviceEndpointPolicyDefinitions`);
  });

  test("getServiceEndpointPolicyDefinition targets the definition resource", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEFINITION_NAME }));
    const client = new OrchidClient({ fetch });
    const result = await client.getServiceEndpointPolicyDefinition(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      POLICY_NAME,
      DEFINITION_NAME
    );
    expect(result.name).toBe(DEFINITION_NAME);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEFINITION_PATH);
  });

  test("createOrUpdateServiceEndpointPolicyDefinition and delete round-trip", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "PUT" ? json({ name: DEFINITION_NAME }, 200) : empty(200)
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateServiceEndpointPolicyDefinition(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      POLICY_NAME,
      DEFINITION_NAME,
      { properties: { service: "Microsoft.Storage" } }
    );
    expect(created.name).toBe(DEFINITION_NAME);
    await client.deleteServiceEndpointPolicyDefinition(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      POLICY_NAME,
      DEFINITION_NAME
    );
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServiceEndpointPolicies(SUBSCRIPTION)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServiceEndpointPolicies(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "unauthorized" }, 401, { "Retry-After": "5" })
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listServiceEndpointPolicies(SUBSCRIPTION)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServiceEndpointPolicies(SUBSCRIPTION)).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.listServiceEndpointPolicies(SUBSCRIPTION, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and cross-origin receipts", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => empty(202, { Location: "https://evil.test/steal" }));
    const safe = new OrchidClient({ fetch });
    await expect(
      safe.deleteServiceEndpointPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME, {
        waitForCompletion: true,
      })
    ).rejects.toThrow("SSRF blocked");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listServiceEndpointPolicies(SUBSCRIPTION)).rejects.toThrow("CRLF");
  });

  test("buildPath encodes path parameters and rejects missing ones", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildPath("/rg/{name}", { name: "a/b c" })).toBe("/rg/a%2Fb%20c");
    expect(() => client.buildPath("/rg/{name}", {})).toThrow("Missing path parameter");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("every MCP tool handler executes against the mock HTTP server", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const tools = server.listTools();
    expect(tools).toHaveLength(10);
    for (const tool of tools) {
      const input = TOOL_INPUTS[tool.name];
      if (!input) {
        throw new Error(`missing test input for MCP tool ${tool.name}`);
      }
      const result = await server.callTool(tool.name, input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(10);
  });

  test("list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: POLICY_NAME }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_list");
    if (!tool) {
      throw new Error("service_endpoint_policies_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: POLICY_NAME }] });
  });

  test("get handler forwards $expand to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY_NAME }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("service_endpoint_policies_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
      expand: "subnets",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$expand")).toBe("subnets");
  });

  test("write handler validates the body schema and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_endpoint_policies_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
      body: { unknownField: true },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_endpoint_policies_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
      body: { location: "westus" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete handler returns a confirmation and rejects missing required params", async () => {
    const { fetch } = mockFetch(() => empty(200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("service_endpoint_policies_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
    });
    expect(ok.content[0]?.text).toBe("deleted");
    const missing = await server.callTool("service_endpoint_policies_delete", {
      subscriptionId: SUBSCRIPTION,
    });
    expect(missing.isError).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
