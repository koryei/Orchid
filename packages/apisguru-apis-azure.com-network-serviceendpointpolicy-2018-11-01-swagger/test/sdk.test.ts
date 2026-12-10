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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

function empty(status: number): Response {
  return new Response(null, { status });
}

const policy = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/serviceEndpointPolicies/testPolicy",
  location: "westus",
  name: "testPolicy",
  type: "Microsoft.Network/serviceEndpointPolicies",
};

const definition = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/serviceEndpointPolicies/testPolicy/serviceEndpointPolicyDefinitions/testDef",
  name: "testDef",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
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
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies hits the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [policy], nextLink: "next" }));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicies("subid");
    expect(result.value).toHaveLength(1);
    expect(result.nextLink).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/ServiceEndpointPolicies");
    expect(url.searchParams.get("api-version")).toBe("2018-11-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServiceEndpointPoliciesByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2019-01-01" });
    await client.listServiceEndpointPoliciesByResourceGroup("subid", "rg 1/x");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201%2Fx/providers/Microsoft.Network/serviceEndpointPolicies"
    );
    expect(url.searchParams.get("api-version")).toBe("2019-01-01");
  });

  test("getServiceEndpointPolicy forwards $expand and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.getServiceEndpointPolicy("subid", "rg1", "testPolicy", {
      expand: "subnets",
    });
    expect(result.name).toBe("testPolicy");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/serviceEndpointPolicies/testPolicy"
    );
    expect(url.searchParams.get("$expand")).toBe("subnets");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("updateServiceEndpointPolicyTags PATCHes a JSON tags body", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...policy, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateServiceEndpointPolicyTags("subid", "rg1", "testPolicy", {
      tags: { tag1: "value1" },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("createOrUpdateServiceEndpointPolicy PUTs the body and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateServiceEndpointPolicy("subid", "rg1", "testPolicy", {
      location: "westus",
      properties: { serviceEndpointPolicyDefinitions: [{ name: "testDef" }] },
    });
    expect(result.location).toBe("westus");
    expect(calls[0]?.method).toBe("PUT");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.properties.serviceEndpointPolicyDefinitions).toHaveLength(1);
  });

  test("deleteServiceEndpointPolicy resolves on 200 and 204 without a body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) => empty(call === 1 ? 200 : 204));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteServiceEndpointPolicy("subid", "rg1", "testPolicy")).resolves.toBeUndefined();
    await expect(client.deleteServiceEndpointPolicy("subid", "rg1", "testPolicy")).resolves.toBeUndefined();
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listServiceEndpointPolicyDefinitions returns the definition page", async () => {
    const { fetch } = mockFetch(() => json({ value: [definition] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicyDefinitions("subid", "rg1", "testPolicy");
    expect(result.value?.[0]?.name).toBe("testDef");
  });

  test("getServiceEndpointPolicyDefinition and update definition use the nested path", async () => {
    const { fetch, calls } = mockFetch(() => json(definition));
    const client = new OrchidClient({ fetch });
    await client.getServiceEndpointPolicyDefinition("subid", "rg1", "testPolicy", "testDef");
    await client.createOrUpdateServiceEndpointPolicyDefinition("subid", "rg1", "testPolicy", "testDef", {
      properties: { service: "Microsoft.Storage", serviceResources: ["/subscriptions/subid1"] },
    });
    await client.deleteServiceEndpointPolicyDefinition("subid", "rg1", "testPolicy", "testDef");
    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "DELETE"]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/serviceEndpointPolicies/testPolicy/serviceEndpointPolicyDefinitions/testDef"
    );
    expect(JSON.parse(calls[1]?.body ?? "{}").properties.service).toBe("Microsoft.Storage");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServiceEndpointPolicies("subid")).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServiceEndpointPolicies("subid").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listServiceEndpointPolicies("subid")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServiceEndpointPolicies("subid")).rejects.toThrow("Malformed JSON response");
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
      client.listServiceEndpointPolicies("subid", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects missing path parameters and unsafe base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildPath("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing path parameter: subscriptionId"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.listServiceEndpointPolicies("subid")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(10);
    expect(new Set(keys).size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list handler executes the SDK call and serialises the result", async () => {
    const { fetch } = mockFetch(() => json({ value: [policy] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_list");
    if (!tool) {
      throw new Error("service_endpoint_policies_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value[0].name).toBe("testPolicy");
  });

  test("delete handler reports success text for empty responses", async () => {
    const { fetch } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("service_endpoint_policies_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "testPolicy",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_endpoint_policies_get", {
      subscriptionId: "",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "testPolicy",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_endpoint_policies_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      serviceEndpointPolicyName: "testPolicy",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
