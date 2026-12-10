import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "subid";
const RESOURCE_GROUP = "rg1";
const POLICY_NAME = "testPolicy";
const DEFINITION_NAME = "testDefinition";

const POLICY_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/serviceEndpointPolicies/${POLICY_NAME}`;
const DEFINITION_PATH = `${POLICY_PATH}/serviceEndpointPolicyDefinitions/${DEFINITION_NAME}`;

const POLICY = {
  id: POLICY_PATH,
  location: "westus",
  name: POLICY_NAME,
  type: "Microsoft.Network/serviceEndpointPolicies",
  properties: { provisioningState: "Succeeded", serviceEndpointPolicyDefinitions: [] },
};

const POLICY_LIST = { value: [POLICY] };

const DEFINITION = {
  id: DEFINITION_PATH,
  name: DEFINITION_NAME,
  properties: { service: "Microsoft.Storage", serviceResources: ["/subscriptions/subid1"] },
};

const DEFINITION_LIST = { value: [DEFINITION] };

interface Recorded {
  url: URL;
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
      url,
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

const POLICY_PARAMS = { resourceGroupName: RESOURCE_GROUP, serviceEndpointPolicyName: POLICY_NAME } as const;
const DEFINITION_PARAMS = {
  ...POLICY_PARAMS,
  serviceEndpointPolicyDefinitionName: DEFINITION_NAME,
} as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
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
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(10);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies uses the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "token-123" });
    const result = await client.listServiceEndpointPolicies();
    expect(result).toEqual(POLICY_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Network/ServiceEndpointPolicies`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listByResourceGroup scopes the listing and get interpolates the policy name", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listByResourceGroup(RESOURCE_GROUP);
    const policy = await client.get(POLICY_PARAMS);
    expect(policy.name).toBe(POLICY_NAME);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/serviceEndpointPolicies`
    );
    expect(calls[1]?.url.pathname).toBe(POLICY_PATH);
  });

  test("get forwards the $expand query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.get(POLICY_PARAMS, { expand: "subnets" });
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("subnets");
  });

  test("createOrUpdate sends the PUT body as JSON and update patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdate(POLICY_PARAMS, { location: "westus" });
    expect(created.name).toBe(POLICY_NAME);
    const updated = await client.update(POLICY_PARAMS, { tags: { tag1: "value1" } });
    expect(updated.location).toBe("westus");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH"]);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deletePolicy tolerates a 202 Accepted response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deletePolicy(POLICY_PARAMS)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
  });

  test("definition operations hit the nested definitions paths", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : json(url.pathname.endsWith("Definitions") ? DEFINITION_LIST : DEFINITION)
    );
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listDefinitions(POLICY_PARAMS);
    expect(list.value?.[0]?.name).toBe(DEFINITION_NAME);
    const one = await client.getDefinition(DEFINITION_PARAMS);
    expect(one.properties?.service).toBe("Microsoft.Storage");
    const saved = await client.createOrUpdateDefinition(DEFINITION_PARAMS, { name: DEFINITION_NAME });
    expect(saved.name).toBe(DEFINITION_NAME);
    await client.deleteDefinition(DEFINITION_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${POLICY_PATH}/serviceEndpointPolicyDefinitions`,
      `GET ${DEFINITION_PATH}`,
      `PUT ${DEFINITION_PATH}`,
      `DELETE ${DEFINITION_PATH}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.get(POLICY_PARAMS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServiceEndpointPolicies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.get(POLICY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listServiceEndpointPolicies()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.get(POLICY_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("policy list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(POLICY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "service_endpoint_policies_list");
    if (!tool) {
      throw new Error("list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_LIST));
  });

  test("policy get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("service_endpoint_policies_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("service_endpoint_policies_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(POLICY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
    };
    const created = await server.callTool("service_endpoint_policies_create_or_update", {
      ...base,
      parameters: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    const updated = await server.callTool("service_endpoint_policies_update", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("service_endpoint_policies_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("definition tools dispatch to the nested endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
      serviceEndpointPolicyDefinitionName: DEFINITION_NAME,
    };
    const listed = await server.callTool("service_endpoint_policy_definitions_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: POLICY_NAME,
    });
    expect(listed.isError).toBeUndefined();
    const got = await server.callTool("service_endpoint_policy_definitions_get", base);
    expect(got.isError).toBeUndefined();
    const put = await server.callTool("service_endpoint_policy_definitions_create_or_update", {
      ...base,
      parameters: { name: DEFINITION_NAME },
    });
    expect(put.isError).toBeUndefined();
    const removed = await server.callTool("service_endpoint_policy_definitions_delete", base);
    expect(removed.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${POLICY_PATH}/serviceEndpointPolicyDefinitions`,
      `GET ${DEFINITION_PATH}`,
      `PUT ${DEFINITION_PATH}`,
      `DELETE ${DEFINITION_PATH}`,
    ]);
  });

  test("unknown tools return an error and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
