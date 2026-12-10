import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DEFINITION,
  DEFINITION_LIST,
  DEFINITION_NAME,
  DEFINITION_PARAMS,
  DEFINITION_PATH,
  DEFINITIONS_PATH,
  ERROR_RESPONSE,
  GROUP_POLICIES_PATH,
  PAGED_POLICY_LIST,
  POLICY,
  POLICY_LIST,
  POLICY_NAME,
  POLICY_PARAMS,
  POLICY_PATH,
  RESOURCE_GROUP,
  SUB_ID,
  SUBSCRIPTION_POLICIES_PATH,
} from "./fixtures";

const SUBSCRIPTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Network/ServiceEndpointPolicies";
const GROUP_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/serviceEndpointPolicies";
const POLICY_TEMPLATE = `${GROUP_TEMPLATE}/{serviceEndpointPolicyName}`;
const DEFINITIONS_TEMPLATE = `${POLICY_TEMPLATE}/serviceEndpointPolicyDefinitions`;
const DEFINITION_TEMPLATE = `${DEFINITIONS_TEMPLATE}/{serviceEndpointPolicyDefinitionName}`;

const EXPECTED_ENDPOINTS = [
  `GET ${SUBSCRIPTION_TEMPLATE}`,
  `GET ${GROUP_TEMPLATE}`,
  `DELETE ${POLICY_TEMPLATE}`,
  `GET ${POLICY_TEMPLATE}`,
  `PATCH ${POLICY_TEMPLATE}`,
  `PUT ${POLICY_TEMPLATE}`,
  `GET ${DEFINITIONS_TEMPLATE}`,
  `DELETE ${DEFINITION_TEMPLATE}`,
  `GET ${DEFINITION_TEMPLATE}`,
  `PUT ${DEFINITION_TEMPLATE}`,
];

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listServiceEndpointPolicies hits the subscription path with api-version and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listServiceEndpointPolicies(SUB_ID);
    expect(result.value?.length).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_POLICIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listServiceEndpointPoliciesByResourceGroup resolves the token lazily", async () => {
    const { fetch, calls } = mockFetch(() => json(PAGED_POLICY_LIST));
    let refreshes = 0;
    const client = createClient({
      fetch,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    const result = await client.listServiceEndpointPoliciesByResourceGroup({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.nextLink).toBe(
      `https://management.azure.com/subscriptions/${SUB_ID}/providers/Microsoft.Network/ServiceEndpointPolicies?page=2`
    );
    expect(calls[0]?.url.pathname).toBe(GROUP_POLICIES_PATH);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(refreshes).toBe(1);
  });

  test("getServiceEndpointPolicy interpolates and encodes every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.getServiceEndpointPolicy(POLICY_PARAMS);
    expect(result.name).toBe(POLICY_NAME);
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("getServiceEndpointPolicy forwards $expand when requested", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    await client.getServiceEndpointPolicy(POLICY_PARAMS, { expand: "subnets" });
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("subnets");
  });

  test("createOrUpdateServiceEndpointPolicy PUTs the JSON body and accepts 201 Created", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateServiceEndpointPolicy(POLICY_PARAMS, POLICY);
    expect(result.properties?.provisioningState).toBe("Succeeded");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(POLICY_NAME);
  });

  test("updateServiceEndpointPolicy sends PATCH with the tags object", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...POLICY, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.updateServiceEndpointPolicy(POLICY_PARAMS, { tags: { tag1: "value1" } });
    expect(result.tags?.tag1).toBe("value1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}").tags.tag1).toBe("value1");
  });

  test("deleteServiceEndpointPolicy resolves undefined for a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteServiceEndpointPolicy(POLICY_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("listServiceEndpointPolicyDefinitions hits the nested definitions path", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.listServiceEndpointPolicyDefinitions(POLICY_PARAMS);
    expect(result.value?.length).toBe(1);
    expect(calls[0]?.url.pathname).toBe(DEFINITIONS_PATH);
  });

  test("getServiceEndpointPolicyDefinition resolves the definition path", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION));
    const client = new OrchidClient({ fetch });
    const result = await client.getServiceEndpointPolicyDefinition(DEFINITION_PARAMS);
    expect(result.name).toBe(DEFINITION_NAME);
    expect(calls[0]?.url.pathname).toBe(DEFINITION_PATH);
  });

  test("createOrUpdateServiceEndpointPolicyDefinition PUTs the definition body", async () => {
    const { fetch, calls } = mockFetch(() => json(DEFINITION, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateServiceEndpointPolicyDefinition(DEFINITION_PARAMS, DEFINITION);
    expect(result.properties?.service).toBe("Microsoft.Storage");
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").name).toBe(DEFINITION_NAME);
  });

  test("deleteServiceEndpointPolicyDefinition accepts a 200 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await client.deleteServiceEndpointPolicyDefinition(DEFINITION_PARAMS);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url.pathname).toBe(DEFINITION_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(ERROR_RESPONSE, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getServiceEndpointPolicy(POLICY_PARAMS)).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServiceEndpointPolicies(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual(ERROR_RESPONSE);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getServiceEndpointPolicy(POLICY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listServiceEndpointPolicies(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl(SUBSCRIPTION_TEMPLATE, { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects a missing path parameter and non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(SUBSCRIPTION_TEMPLATE, { subscriptionId: SUB_ID })).toThrow(
      "Unsupported protocol"
    );
    const httpClient = new OrchidClient();
    expect(() => httpClient.buildUrl(SUBSCRIPTION_TEMPLATE)).toThrow("Missing required path parameter");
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
      client.listServiceEndpointPolicies(SUB_ID, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_service_endpoint_policies handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_service_endpoint_policies");
    if (!tool) {
      throw new Error("list_service_endpoint_policies tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").value.length).toBe(1);
  });

  test("get_service_endpoint_policy validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json(ERROR_RESPONSE, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_service_endpoint_policy", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serviceEndpointPolicyName: "bad/name",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_service_endpoint_policy", POLICY_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_or_update and delete policy tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(POLICY)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("create_or_update_service_endpoint_policy", {
      ...POLICY_PARAMS,
      body: POLICY,
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(POLICY_NAME);
    const deleted = await server.callTool("delete_service_endpoint_policy", POLICY_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  const toolCases: readonly { name: string; input: Record<string, unknown>; method: string; path: string }[] = [
    {
      name: "list_service_endpoint_policies_by_resource_group",
      input: { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP },
      method: "GET",
      path: GROUP_POLICIES_PATH,
    },
    {
      name: "update_service_endpoint_policy",
      input: { ...POLICY_PARAMS, body: { tags: { tag1: "value1" } } },
      method: "PATCH",
      path: POLICY_PATH,
    },
    {
      name: "list_service_endpoint_policy_definitions",
      input: POLICY_PARAMS,
      method: "GET",
      path: DEFINITIONS_PATH,
    },
    {
      name: "get_service_endpoint_policy_definition",
      input: DEFINITION_PARAMS,
      method: "GET",
      path: DEFINITION_PATH,
    },
    {
      name: "create_or_update_service_endpoint_policy_definition",
      input: { ...DEFINITION_PARAMS, body: DEFINITION },
      method: "PUT",
      path: DEFINITION_PATH,
    },
    {
      name: "delete_service_endpoint_policy_definition",
      input: DEFINITION_PARAMS,
      method: "DELETE",
      path: DEFINITION_PATH,
    },
  ];

  for (const toolCase of toolCases) {
    test(`${toolCase.name} dispatches ${toolCase.method} ${toolCase.path}`, async () => {
      const { fetch, calls } = mockFetch((_url, init) =>
        init?.method === "DELETE"
          ? new Response(null, { status: 204 })
          : json(init?.method === "GET" ? DEFINITION_LIST : DEFINITION)
      );
      const server = createMcpServer(new OrchidClient({ fetch }));
      const result = await server.callTool(toolCase.name, toolCase.input);
      expect(result.isError).toBeUndefined();
      expect(calls[0]?.method).toBe(toolCase.method);
      expect(calls[0]?.url.pathname).toBe(toolCase.path);
      expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-06-01");
    });
  }

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
