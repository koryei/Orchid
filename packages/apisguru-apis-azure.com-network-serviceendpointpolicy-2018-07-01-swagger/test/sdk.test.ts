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

const SUB = "subid";
const RG = "rg1";
const POLICY = "testPolicy";

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(10);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies`
    );
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: POLICY }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "token" });
    const result = await client.listServiceEndpointPolicies();
    expect(result.value?.[0]?.name).toBe(POLICY);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/ServiceEndpointPolicies`);
    expect(url.searchParams.get("api-version")).toBe("2018-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("get forwards $expand and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }));
    const client = createClient({ fetch });
    await client.get({
      subscriptionId: SUB,
      resourceGroupName: "rg 1",
      serviceEndpointPolicyName: POLICY,
      expand: "serviceEndpointPolicyDefinitions",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201/providers/Microsoft.Network/serviceEndpointPolicies/${POLICY}`
    );
    expect(url.searchParams.get("$expand")).toBe("serviceEndpointPolicyDefinitions");
  });

  test("createOrUpdate sends a JSON body with content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdate(
      { resourceGroupName: RG, serviceEndpointPolicyName: POLICY },
      { location: "westus", tags: { env: "test" } }
    );
    expect(created.name).toBe(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("update patches tags and delete resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: POLICY }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const patched = await client.update(
      { resourceGroupName: RG, serviceEndpointPolicyName: POLICY },
      { tags: { team: "network" } }
    );
    expect(patched.name).toBe(POLICY);
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { team: "network" } });
    await expect(
      client.delete({ resourceGroupName: RG, serviceEndpointPolicyName: POLICY })
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("definition operations use the nested definition path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "testDefinition" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const params = {
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      serviceEndpointPolicyDefinitionName: "testDefinition",
    };
    await client.getDefinition(params);
    await client.createOrUpdateDefinition(params, { name: "testDefinition" });
    await client.deleteDefinition(params);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.pathname.endsWith(`/serviceEndpointPolicies/${POLICY}/serviceEndpointPolicyDefinitions/testDefinition`)).toBe(
        true
      );
    }
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
  });

  test("listDefinitions returns the paged definition list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "testDef" }], nextLink: "https://management.azure.com/next" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listDefinitions({ resourceGroupName: RG, serviceEndpointPolicyName: POLICY });
    expect(result.nextLink).toBe("https://management.azure.com/next");
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("/serviceEndpointPolicyDefinitions");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2, subscriptionId: SUB });
    await expect(client.listServiceEndpointPolicies()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1, subscriptionId: SUB });
    const error = await client.listServiceEndpointPolicies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3, subscriptionId: SUB });
    await expect(client.listServiceEndpointPolicies()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0, subscriptionId: SUB });
    await expect(client.listServiceEndpointPolicies()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0, subscriptionId: SUB });
    await expect(client.listServiceEndpointPolicies(undefined, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing subscription ids", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const plain = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(plain.listServiceEndpointPolicies()).rejects.toThrow("Missing required subscriptionId");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_get");
    if (!tool) {
      throw new Error("service_endpoint_policies_get tool missing");
    }
    const result = await tool.handler({ resourceGroupName: RG, serviceEndpointPolicyName: POLICY });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(`{"name":"${POLICY}"}`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("create_or_update handler validates input and passes the body through", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: POLICY }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("service_endpoint_policies_create_or_update", {
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      body: { location: 42 },
    });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("service_endpoint_policies_create_or_update", {
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      body: { location: "westus" },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("HTTP failures and unknown tools are reported as tool errors", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ message: "bad" }, 401)).fetch, subscriptionId: SUB })
    );
    const failure = await server.callTool("service_endpoint_policies_list", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });

  test("delete tool resolves successfully on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policy_definitions_delete");
    if (!tool) {
      throw new Error("definition delete tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      serviceEndpointPolicyDefinitionName: "testDefinition",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
