import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "subid";
const RG = "rg1";
const POLICY = "testPolicy";
const DEFINITION = "testDefinition";
const POLICY_PATH = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies/{serviceEndpointPolicyName}`;
const DEFINITION_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions/{serviceEndpointPolicyDefinitionName}`;
const POLICY_BASE = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/serviceEndpointPolicies/${POLICY}`;
const DEFINITION_BASE = `${POLICY_BASE}/serviceEndpointPolicyDefinitions/${DEFINITION}`;

const policyResource = {
  id: POLICY_BASE,
  location: "westus",
  name: POLICY,
  properties: { provisioningState: "Succeeded" },
  type: "Microsoft.Network/serviceEndpointPolicies",
};

const definitionResource = {
  id: DEFINITION_BASE,
  name: DEFINITION,
  properties: {
    description: "Storage Service EndpointPolicy Definition",
    service: "Microsoft.Storage",
    serviceResources: ["/subscriptions/subid1"],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers all 10 OpenAPI operations with unique operationIds", () => {
    expect(SDK_ENDPOINTS).toHaveLength(10);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies",
      `GET ${POLICY_PATH}`,
      `PUT ${POLICY_PATH}`,
      `PATCH ${POLICY_PATH}`,
      `DELETE ${POLICY_PATH}`,
      `GET ${POLICY_PATH}/serviceEndpointPolicyDefinitions`,
      `GET ${DEFINITION_PATH}`,
      `PUT ${DEFINITION_PATH}`,
      `DELETE ${DEFINITION_PATH}`,
    ]);
    const ids = new Set(SDK_ENDPOINTS.map((e) => e.operationId));
    expect(ids.size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies hits the subscription-scoped path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [policyResource] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicies(SUB);
    expect(result.value).toHaveLength(1);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/ServiceEndpointPolicies`);
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listServiceEndpointPoliciesByResourceGroup encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listServiceEndpointPoliciesByResourceGroup({
      subscriptionId: SUB,
      resourceGroupName: "rg with space",
      apiVersion: "2020-01-01",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%20with%20space/providers/Microsoft.Network/serviceEndpointPolicies`
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getServiceEndpointPolicy forwards $expand and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(policyResource));
    const client = new OrchidClient({ fetch });
    const policy = await client.getServiceEndpointPolicy({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      expand: "subnets",
    });
    expect(policy.name).toBe(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_BASE);
    expect(url.searchParams.get("$expand")).toBe("subnets");
  });

  test("createOrUpdateServiceEndpointPolicy sends a JSON PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(policyResource, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateServiceEndpointPolicy(
      { subscriptionId: SUB, resourceGroupName: RG, serviceEndpointPolicyName: POLICY },
      { location: "westus" }
    );
    expect(created.name).toBe(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateServiceEndpointPolicyTags sends a PATCH with tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...policyResource, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateServiceEndpointPolicyTags(
      { subscriptionId: SUB, resourceGroupName: RG, serviceEndpointPolicyName: POLICY },
      { tags: { tag1: "value1" } }
    );
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteServiceEndpointPolicy resolves on 202 and 204", async () => {
    const accepted = mockFetch(() => new Response(null, { status: 202 }));
    await expect(
      new OrchidClient({ fetch: accepted.fetch }).deleteServiceEndpointPolicy({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceEndpointPolicyName: POLICY,
      })
    ).resolves.toBeUndefined();
    expect(accepted.calls[0]?.method).toBe("DELETE");

    const noContent = mockFetch(() => new Response(null, { status: 204 }));
    await expect(
      new OrchidClient({ fetch: noContent.fetch }).deleteServiceEndpointPolicy({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceEndpointPolicyName: POLICY,
      })
    ).resolves.toBeUndefined();
  });

  test("listServiceEndpointPolicyDefinitions hits the definitions collection", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [definitionResource] }));
    const client = new OrchidClient({ fetch });
    const list = await client.listServiceEndpointPolicyDefinitions({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
    });
    expect(list.value).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICY_BASE}/serviceEndpointPolicyDefinitions`);
  });

  test("getServiceEndpointPolicyDefinition decodes a single definition", async () => {
    const { fetch, calls } = mockFetch(() => json(definitionResource));
    const client = new OrchidClient({ fetch });
    const definition = await client.getServiceEndpointPolicyDefinition({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      serviceEndpointPolicyDefinitionName: DEFINITION,
    });
    expect(definition.properties?.service).toBe("Microsoft.Storage");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEFINITION_BASE);
  });

  test("createOrUpdateServiceEndpointPolicyDefinition sends a PUT body", async () => {
    const { fetch, calls } = mockFetch(() => json(definitionResource, 200));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateServiceEndpointPolicyDefinition(
      {
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceEndpointPolicyName: POLICY,
        serviceEndpointPolicyDefinitionName: DEFINITION,
      },
      { name: DEFINITION, properties: { service: "Microsoft.Storage" } }
    );
    expect(result.name).toBe(DEFINITION);
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: DEFINITION,
      properties: { service: "Microsoft.Storage" },
    });
  });

  test("deleteServiceEndpointPolicyDefinition resolves on 200", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    await new OrchidClient({ fetch }).deleteServiceEndpointPolicyDefinition({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      serviceEndpointPolicyDefinitionName: DEFINITION,
    });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(DEFINITION_BASE);
  });

  test("sends the OAuth2 bearer token as an Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    await client.listServiceEndpointPolicies(SUB);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "evil\r\nInjected: 1" } });
    await expect(client.listServiceEndpointPolicies(SUB)).rejects.toThrow("Invalid CRLF sequence");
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
    await expect(
      client.getServiceEndpointPolicy({
        subscriptionId: SUB,
        resourceGroupName: RG,
        serviceEndpointPolicyName: POLICY,
      })
    ).rejects.toThrow("HTTP 401");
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
    await expect(client.listServiceEndpointPolicies(SUB, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient().getServiceEndpointPolicy({
        subscriptionId: "",
        resourceGroupName: RG,
        serviceEndpointPolicyName: POLICY,
      })
    ).toThrow("Missing required path parameter");
  });

  test("nextPage follows an x-ms-pageable nextLink on the same origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [policyResource] }));
    const client = new OrchidClient({ fetch });
    const page = await client.nextPage<{ value: unknown[] }>(
      `https://management.azure.com/subscriptions/${SUB}/providers/Microsoft.Network/ServiceEndpointPolicies?api-version=2019-02-01&$skiptoken=abc`
    );
    expect(page.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("$skiptoken")).toBe("abc");
    await expect(client.nextPage("https://evil.test/steal")).rejects.toThrow("URL origin mismatch");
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
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("every tool handler executes its SDK call against mock HTTP", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("serviceEndpointPolicyDefinitions") || url.pathname.endsWith(DEFINITION)
        ? json({ value: [definitionResource] })
        : json({ value: [policyResource] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const policyRef = {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
    };
    const definitionRef = { ...policyRef, serviceEndpointPolicyDefinitionName: DEFINITION };
    const candidates: unknown[] = [
      { subscriptionId: SUB },
      { subscriptionId: SUB, resourceGroupName: RG },
      policyRef,
      { ...policyRef, body: {} },
      definitionRef,
      { ...definitionRef, body: {} },
    ];
    for (const tool of tools) {
      const input = candidates.find((candidate) => tool.inputSchema.safeParse(candidate).success);
      expect(input).toBeDefined();
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.type).toBe("text");
    }
    expect(calls).toHaveLength(10);
    expect(calls.map((call) => call.method)).toEqual([
      "GET",
      "GET",
      "GET",
      "PUT",
      "PATCH",
      "DELETE",
      "GET",
      "GET",
      "PUT",
      "DELETE",
    ]);
  });

  test("service_endpoint_policies_get returns the serialized resource", async () => {
    const { fetch } = mockFetch(() => json(policyResource));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_get");
    if (!tool) {
      throw new Error("service_endpoint_policies_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe(POLICY);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("service_endpoint_policies_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      body: { unexpected: true },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_endpoint_policies_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      serviceEndpointPolicyName: POLICY,
      body: { tags: { tag1: "value1" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
    expect(server.name).toBe("apisguru-apis-azure.com-network-serviceendpointpolicy-2019-02-01-swagger");
  });
});
