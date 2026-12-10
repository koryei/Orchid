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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const SUB = "subid";
const RG = "rg1";
const POLICY = "testPolicy";
const DEF = "testDefinition";
const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}";
const POLICY_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/serviceEndpointPolicies/${POLICY}`;
const DEF_TEMPLATE = `${POLICY_TEMPLATE}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`;
const DEF_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions/${DEF}`;

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies"
    );
    expect(keys).toContain(`DELETE ${POLICY_TEMPLATE}`);
    expect(keys).toContain(`GET ${DEF_TEMPLATE}`);
    expect(new Set(keys).size).toBe(10);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies hits the subscription path with api-version", async () => {
    const payload = { value: [{ name: "testPolicy", location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicies({ subscriptionId: SUB });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/providers/Microsoft.Network/ServiceEndpointPolicies`
    );
    expect(url.searchParams.get("api-version")).toBe("2018-10-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServiceEndpointPoliciesByResourceGroup uses the configured subscription default", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, subscriptionId: SUB });
    await client.listServiceEndpointPoliciesByResourceGroup({ resourceGroupName: RG });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/serviceEndpointPolicies`
    );
  });

  test("getServiceEndpointPolicy forwards $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "token-abc" });
    const policy = await client.getServiceEndpointPolicy({
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      expand: "subnets",
    });
    expect(policy.name).toBe(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("updateServiceEndpointPolicy sends a PATCH body with tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateServiceEndpointPolicy(
      { subscriptionId: SUB, resourceGroupName: RG, serviceEndpointPolicyName: POLICY },
      { tags: { tag1: "value1" } }
    );
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdateServiceEndpointPolicy sends a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateServiceEndpointPolicy(
      { subscriptionId: SUB, resourceGroupName: RG, serviceEndpointPolicyName: POLICY },
      { location: "westus", properties: { serviceEndpointPolicyDefinitions: [] } }
    );
    expect(created.name).toBe(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: { serviceEndpointPolicyDefinitions: [] },
    });
  });

  test("deleteServiceEndpointPolicy resolves with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteServiceEndpointPolicy({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceEndpointPolicyName: POLICY,
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("service endpoint policy definition operations use the nested path", async () => {
    const listPayload = { value: [{ name: DEF, properties: { service: "Microsoft.Storage" } }] };
    const { fetch, calls } = mockFetch((_url, _init, call) => {
      if (call === 1) {
        return json(listPayload);
      }
      if (call === 2 || call === 3) {
        return json({ name: DEF });
      }
      return new Response(null, { status: 200 });
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const scope = {
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      serviceEndpointPolicyDefinitionName: DEF,
    };

    const listed = await client.listServiceEndpointPolicyDefinitions({
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
    });
    expect(listed).toEqual(listPayload);

    const fetched = await client.getServiceEndpointPolicyDefinition(scope);
    expect(fetched.name).toBe(DEF);

    const created = await client.createOrUpdateServiceEndpointPolicyDefinition(scope, {
      properties: { service: "Microsoft.Storage", serviceResources: [`/subscriptions/${SUB}`] },
    });
    expect(created.name).toBe(DEF);

    await client.deleteServiceEndpointPolicyDefinition(scope);

    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICY_PATH}/serviceEndpointPolicyDefinitions`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(DEF_PATH);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[3]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServiceEndpointPolicies({ subscriptionId: SUB })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .listServiceEndpointPolicies({ subscriptionId: SUB })
      .catch((err: unknown) => err);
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
    await expect(client.listServiceEndpointPolicies({ subscriptionId: SUB })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServiceEndpointPolicies({ subscriptionId: SUB })).rejects.toThrow(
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
      client.listServiceEndpointPolicies({ subscriptionId: SUB, signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and cross-origin base URLs", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.listServiceEndpointPoliciesByResourceGroup({ resourceGroupName: "" })
    ).rejects.toThrow("Missing path parameter");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("service_endpoint_policies_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: POLICY }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_list");
    if (!tool) {
      throw new Error("service_endpoint_policies_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [{ name: POLICY }] });
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("service_endpoint_policies_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_endpoint_policies_get", {
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete tools report success and unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({
        fetch: mockFetch(() => new Response(null, { status: 200 })).fetch,
        subscriptionId: SUB,
      })
    );
    const deleted = await server.callTool("service_endpoint_policy_definitions_delete", {
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      serviceEndpointPolicyDefinitionName: DEF,
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("OK");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
