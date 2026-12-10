import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PolicyDefinitionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PolicyDefinition,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const MANAGEMENT_GROUP = "MyManagementGroup";
const DEFINITION_NAME = "ResourceNaming";

const BASE = "/providers/Microsoft.Authorization/policyDefinitions";
const BUILT_IN_ITEM = `${BASE}/{policyDefinitionName}`;
const MGMT_BASE = "/providers/Microsoft.Management/managementgroups/{managementGroupId}/providers/Microsoft.Authorization/policyDefinitions";
const MGMT_ITEM = `${MGMT_BASE}/{policyDefinitionName}`;
const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Authorization/policyDefinitions";
const SUB_ITEM = `${SUB_BASE}/{policyDefinitionName}`;

const MGMT_LIVE = MGMT_BASE.replace("{managementGroupId}", MANAGEMENT_GROUP);
const SUB_LIVE = SUB_BASE.replace("{subscriptionId}", SUBSCRIPTION);

const definition: PolicyDefinition = {
  id: `${SUB_LIVE}/${DEFINITION_NAME}`,
  name: DEFINITION_NAME,
  properties: {
    description: "Force resource names to begin with 'prefix' and end with 'suffix'",
    displayName: "Naming Convention",
    mode: "All",
    policyType: "Custom",
    policyRule: { if: {}, then: { effect: "deny" } },
  },
  type: "Microsoft.Authorization/policyDefinitions",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${BASE}`,
      `GET ${BUILT_IN_ITEM}`,
      `GET ${MGMT_BASE}`,
      `DELETE ${MGMT_ITEM}`,
      `GET ${MGMT_ITEM}`,
      `PUT ${MGMT_ITEM}`,
      `GET ${SUB_BASE}`,
      `DELETE ${SUB_ITEM}`,
      `GET ${SUB_ITEM}`,
      `PUT ${SUB_ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("PolicyDefinitionsClient", () => {
  test("listPolicyDefinitions targets management.azure.com with api-version and decodes JSON", async () => {
    const payload = { value: [definition], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new PolicyDefinitionsClient({ fetch, token: "secret-token" });
    const result = await client.listPolicyDefinitions(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(SUB_LIVE);
    expect(url.searchParams.get("api-version")).toBe("2018-05-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("built-in list and get hit the provider-wide routes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [definition] }) : json(definition)
    );
    const client = createClient({ fetch });
    await expect(client.listBuiltInPolicyDefinitions()).resolves.toEqual({ value: [definition] });
    await expect(client.getBuiltInPolicyDefinition(DEFINITION_NAME)).resolves.toEqual(definition);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(BASE);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${BASE}/${DEFINITION_NAME}`);
  });

  test("management group CRUD resolves the full path and forwards bodies", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [definition] }) : call === 2 ? json(definition) : json(definition, 201)
    );
    const client = createClient({ fetch });
    await expect(client.listPolicyDefinitionsByManagementGroup(MANAGEMENT_GROUP)).resolves.toEqual({
      value: [definition],
    });
    await expect(
      client.getPolicyDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME)
    ).resolves.toEqual(definition);
    await expect(
      client.createOrUpdatePolicyDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME, definition)
    ).resolves.toEqual(definition);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(MGMT_LIVE);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${MGMT_LIVE}/${DEFINITION_NAME}`);
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[2]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual(definition);
  });

  test("subscription get, put and delete resolve correctly", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(definition) : call === 2 ? json(definition, 201) : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    await expect(client.getPolicyDefinition(SUBSCRIPTION, DEFINITION_NAME)).resolves.toEqual(definition);
    await expect(
      client.createOrUpdatePolicyDefinition(SUBSCRIPTION, DEFINITION_NAME, definition)
    ).resolves.toEqual(definition);
    await expect(client.deletePolicyDefinition(SUBSCRIPTION, DEFINITION_NAME)).resolves.toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE"]);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${SUB_LIVE}/${DEFINITION_NAME}`);
  });

  test("management group delete returns void on 204", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(
      client.deletePolicyDefinitionAtManagementGroup(MANAGEMENT_GROUP, DEFINITION_NAME)
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${MGMT_LIVE}/${DEFINITION_NAME}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(definition)
    );
    const client = new PolicyDefinitionsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPolicyDefinition(SUBSCRIPTION, DEFINITION_NAME)).resolves.toEqual(definition);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new PolicyDefinitionsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listBuiltInPolicyDefinitions().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new PolicyDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicyDefinition(SUBSCRIPTION, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const missing = new PolicyDefinitionsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.getPolicyDefinition("", DEFINITION_NAME)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    const malformed = new PolicyDefinitionsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listBuiltInPolicyDefinitions()).rejects.toThrow("Malformed JSON response");

    expect(() => new PolicyDefinitionsClient({ baseUrl: "ftp://example.test" }).buildUrl(BASE)).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policy_definitions_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [definition] }));
    const tools = createMcpTools(new PolicyDefinitionsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policy_definitions_list");
    if (!tool) {
      throw new Error("policy_definitions_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual({ value: [definition] });
  });

  test("policy_definitions_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new PolicyDefinitionsClient({ fetch }));
    const invalid = await server.callTool("policy_definitions_get", {
      subscriptionId: "",
      policyDefinitionName: DEFINITION_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policy_definitions_get", {
      subscriptionId: SUBSCRIPTION,
      policyDefinitionName: DEFINITION_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policy_definitions_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(definition, 201));
    const server = createMcpServer(new PolicyDefinitionsClient({ fetch }));
    const result = await server.callTool("policy_definitions_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      policyDefinitionName: DEFINITION_NAME,
      body: { properties: { displayName: "Naming Convention", mode: "All" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { displayName: "Naming Convention", mode: "All" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
