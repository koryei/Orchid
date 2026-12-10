import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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

const SUB = "subid";
const RG = "rg1";
const POLICY = "testPolicy";
const DEF = "testDefinition";
const POLICY_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/serviceEndpointPolicies/${POLICY}`;
const DEF_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions/${DEF}`;

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies`);
    expect(keys).toContain(`PUT ${POLICY_PATH.replace(SUB, "{subscriptionId}").replace(RG, "{resourceGroupName}").replace(POLICY, "{serviceEndpointPolicyName}")}`);
    expect(keys).toContain(`DELETE ${DEF_PATH.replace(SUB, "{subscriptionId}").replace(RG, "{resourceGroupName}").replace(POLICY, "{serviceEndpointPolicyName}").replace(DEF, "{serviceEndpointPolicyDefinitionName}")}`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies hits the subscription scope with api-version", async () => {
    const payload = { value: [{ id: "/policies/1", location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicies(SUB);
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/ServiceEndpointPolicies`);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServiceEndpointPoliciesByResourceGroup targets the resource group scope", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.listServiceEndpointPoliciesByResourceGroup(SUB, RG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/serviceEndpointPolicies`
    );
  });

  test("getServiceEndpointPolicy forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: POLICY_PATH, name: POLICY }));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const policy = await client.getServiceEndpointPolicy(SUB, RG, POLICY, { expand: "subnets" });
    expect(policy.name).toBe(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateServiceEndpointPolicy sends a JSON PUT body", async () => {
    const body = { location: "westus", tags: { env: "test" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, id: POLICY_PATH }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateServiceEndpointPolicy(SUB, RG, POLICY, body);
    expect(created.id).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateServiceEndpointPolicyTags sends a PATCH with tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: POLICY_PATH, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateServiceEndpointPolicyTags(SUB, RG, POLICY, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteServiceEndpointPolicy tolerates an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteServiceEndpointPolicy(SUB, RG, POLICY)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listServiceEndpointPolicyDefinitions hits the definitions collection", async () => {
    const payload = { value: [{ name: DEF }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.listServiceEndpointPolicyDefinitions(SUB, RG, POLICY)).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICY_PATH}/serviceEndpointPolicyDefinitions`);
  });

  test("getServiceEndpointPolicyDefinition reads a single definition", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: DEF, properties: { service: "Microsoft.Storage" } }));
    const client = new OrchidClient({ fetch });
    const def = await client.getServiceEndpointPolicyDefinition(SUB, RG, POLICY, DEF);
    expect(def.properties?.service).toBe("Microsoft.Storage");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEF_PATH);
  });

  test("createOrUpdateServiceEndpointPolicyDefinition PUTs the definition body", async () => {
    const body = { name: DEF, properties: { service: "Microsoft.Storage", serviceResources: ["/subscriptions/subid1"] } };
    const { fetch, calls } = mockFetch(() => json(body, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateServiceEndpointPolicyDefinition(SUB, RG, POLICY, DEF, body);
    expect(result.name).toBe(DEF);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEF_PATH);
  });

  test("deleteServiceEndpointPolicyDefinition issues a DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteServiceEndpointPolicyDefinition(SUB, RG, POLICY, DEF);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEF_PATH);
  });

  test("rejects missing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getServiceEndpointPolicy("", RG, POLICY)).rejects.toThrow("Missing path parameter");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServiceEndpointPolicies(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServiceEndpointPolicies(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listServiceEndpointPolicies(SUB)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServiceEndpointPolicies(SUB)).rejects.toThrow("Malformed JSON response");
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
      client.listServiceEndpointPolicies(SUB, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions/subid")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.listServiceEndpointPolicies(SUB)).rejects.toThrow("Invalid CRLF sequence");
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
    }
  });

  test("list tool handlers execute the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: POLICY }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_list");
    if (!tool) {
      throw new Error("service_endpoint_policies_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: POLICY }] }));
    expect(calls).toHaveLength(1);
  });

  test("definition create tool validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_endpoint_policy_definitions_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
    });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("service_endpoint_policy_definitions_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      serviceEndpointPolicyDefinitionName: DEF,
      body: { properties: { service: "Microsoft.Storage" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete policy tool returns an OK receipt for empty responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("service_endpoint_policies_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("unknown tools return an error result and listTools covers all operation", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
