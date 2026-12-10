import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type WebApplicationFirewallPolicy,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SUB_ID = "c80fb759-c965-4c6a-9110-9b2b2d038882";
const RESOURCE_GROUP = "rg1";
const POLICY_NAME = "Policy1";
const POLICIES_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies`;
const POLICY_PATH = `${POLICIES_PATH}/${POLICY_NAME}`;
const MANAGED_RULE_SETS_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets`;

const POLICY: WebApplicationFirewallPolicy = {
  id: POLICY_PATH,
  location: "WestUs",
  name: POLICY_NAME,
  properties: {
    policySettings: { enabledState: "Enabled", mode: "Prevention" },
    provisioningState: "Succeeded",
    resourceState: "Enabled",
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/frontdoorwebapplicationfirewallpolicies",
};
const POLICY_LIST = { nextLink: "https://next.example/policies", value: [POLICY] };
const MANAGED_RULE_SETS = {
  value: [
    {
      id: "/subscriptions/subid/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets/Microsoft_DefaultRuleSet_1.0",
      location: "WestUs",
      name: "Microsoft_DefaultRuleSet_1.0",
      properties: {
        provisioningState: "Succeeded",
        ruleGroups: [{ ruleGroupName: "SQLI", rules: [{ ruleId: "942100" }] }],
        ruleSetType: "DefaultRuleSet",
        ruleSetVersion: "1.0",
      },
      type: "Microsoft.Network/frontdoorwebapplicationfirewallmanagedrulesets",
    },
  ],
};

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

const POLICY_PARAMS = { resourceGroupName: RESOURCE_GROUP, policyName: POLICY_NAME } as const;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(5);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(5);
    expect(SDK_ENDPOINTS.map((entry) => entry.operationId)).toEqual([
      "ManagedRuleSets_List",
      "Policies_List",
      "Policies_Delete",
      "Policies_Get",
      "Policies_CreateOrUpdate",
    ]);
  });
});

describe("OrchidClient", () => {
  test("listManagedRuleSets requests the managed rule set path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(MANAGED_RULE_SETS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listManagedRuleSets();
    expect(result.value?.[0]?.properties?.ruleSetType).toBe("DefaultRuleSet");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(MANAGED_RULE_SETS_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-10-01");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listPolicies interpolates the resource group and accepts an apiVersion override", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listPolicies(RESOURCE_GROUP, { apiVersion: "2020-01-01" });
    expect(result.value?.[0]?.name).toBe(POLICY_NAME);
    expect(calls[0]?.url.pathname).toBe(POLICIES_PATH);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getPolicy interpolates path params and createOrUpdatePolicy sends the PUT body", async () => {
    const { fetch, calls } = mockFetch((_url, init) => json(POLICY, init?.method === "PUT" ? 201 : 200));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getPolicy(POLICY_PARAMS);
    expect(fetched.name).toBe(POLICY_NAME);
    const created = await client.createOrUpdatePolicy(POLICY_PARAMS, {
      location: "WestUs",
      properties: { policySettings: { mode: "Prevention" } },
    });
    expect(created.location).toBe("WestUs");
    expect(calls[0]?.url.pathname).toBe(POLICY_PATH);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      location: "WestUs",
      properties: { policySettings: { mode: "Prevention" } },
    });
  });

  test("deletePolicy tolerates 202 Accepted and 204 No Content", async () => {
    const accepted = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch: accepted.fetch, subscriptionId: SUB_ID });
    await expect(client.deletePolicy(POLICY_PARAMS)).resolves.toBeUndefined();
    expect(accepted.calls[0]?.method).toBe("DELETE");

    const noContent = mockFetch(() => new Response(null, { status: 204 }));
    const other = new OrchidClient({ fetch: noContent.fetch, subscriptionId: SUB_ID });
    await expect(other.deletePolicy(POLICY_PARAMS)).resolves.toBeUndefined();
    expect(noContent.calls).toHaveLength(1);
  });

  test("retries 429 honouring Retry-After, retries 503, and surfaces ApiError when exhausted", async () => {
    const rateLimited = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({
      fetch: rateLimited.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.getPolicy(POLICY_PARAMS)).resolves.toEqual(POLICY);
    expect(rateLimited.calls).toHaveLength(2);

    const unavailable = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const failing = new OrchidClient({
      fetch: unavailable.fetch,
      subscriptionId: SUB_ID,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listManagedRuleSets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(unavailable.calls).toHaveLength(2);
  });

  test("does not retry 404 and rejects malformed JSON on success", async () => {
    const notFound = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch: notFound.fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getPolicy(POLICY_PARAMS)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    const brokenClient = new OrchidClient({ fetch: broken.fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(brokenClient.listPolicies(RESOURCE_GROUP)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters, CRLF headers and non-http base URLs", async () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json(POLICY));
    const headerClient = new OrchidClient({
      subscriptionId: SUB_ID,
      headers: { "X-Injected": "value\r\nX-Evil: 1" },
      fetch,
    });
    await expect(headerClient.listPolicies(RESOURCE_GROUP)).rejects.toThrow("Invalid CRLF sequence");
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
    await client.getPolicy(POLICY_PARAMS);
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
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(SDK_ENDPOINTS.map((entry) => entry.operationId));
  });

  test("policies_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "policies_get");
    if (!tool) {
      throw new Error("policies_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      policyName: POLICY_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("policies_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      policyName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policies_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      policyName: POLICY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(POLICY)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, policyName: POLICY_NAME };
    const created = await server.callTool("policies_create_or_update", {
      ...base,
      policy: {
        location: "WestUs",
        properties: {
          customRules: {
            rules: [
              {
                action: "Block",
                matchConditions: [
                  { matchValue: ["192.168.1.0/24"], matchVariable: "RemoteAddr", operator: "IPMatch" },
                ],
                name: "Rule1",
                priority: 1,
                ruleType: "MatchRule",
              },
            ],
          },
          managedRules: { managedRuleSets: [{ ruleSetType: "DefaultRuleSet", ruleSetVersion: "1.0" }] },
          policySettings: { mode: "Prevention" },
        },
      },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(POLICY_NAME);
    const deleted = await server.callTool("policies_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("listing tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/FrontDoorWebApplicationFirewallManagedRuleSets")
        ? json(MANAGED_RULE_SETS)
        : json(POLICY_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    await server.callTool("managed_rule_sets_list", { subscriptionId: SUB_ID });
    await server.callTool("policies_list", { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP });
    expect(calls.map((call) => call.url.pathname)).toEqual([MANAGED_RULE_SETS_PATH, POLICIES_PATH]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
