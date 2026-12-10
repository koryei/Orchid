import { describe, expect, test } from "bun:test";
import { ApiError, FirewallPolicyClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const POLICY = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies/firewallPolicy",
  name: "firewallPolicy",
  type: "Microsoft.Network/firewallPolicies",
  location: "West US",
  tags: { key1: "value1" },
  etag: "w/00000000-0000-0000-0000-000000000000",
  properties: {
    provisioningState: "Succeeded",
    threatIntelMode: "Alert",
    ruleGroups: [
      {
        id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies/firewallPolicy/ruleGroups/ruleGroup1",
      },
    ],
  },
};

const RULE_GROUP = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies/firewallPolicy/ruleGroups/ruleGroup1",
  name: "ruleGroup1",
  type: "Microsoft.Network/firewallPolicies/ruleGroups",
  etag: "W/72090554-7e3b-43f2-80ad-99a9020dcb11",
  properties: {
    priority: 110,
    provisioningState: "Succeeded",
    rules: [
      {
        name: "Example-Filter-Rule",
        priority: 200,
        ruleType: "FirewallPolicyFilterRule",
        action: { type: "Deny" },
        ruleConditions: [{ name: "network-condition1", ruleConditionType: "NetworkRuleCondition" }],
      },
    ],
  },
};

const POLICY_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies/{firewallPolicyName}";
const POLICY_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies/firewallPolicy";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 10 firewall policy operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(10);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies"
      )
    ).toBe(true);
    for (const method of ["GET", "PUT", "PATCH", "DELETE"]) {
      expect(keys.has(`${method} ${POLICY_TEMPLATE}`)).toBe(true);
    }
    expect(keys.has(`GET ${POLICY_TEMPLATE}/ruleGroups`)).toBe(true);
    for (const method of ["GET", "PUT", "DELETE"]) {
      expect(keys.has(`${method} ${POLICY_TEMPLATE}/ruleGroups/{ruleGroupName}`)).toBe(true);
    }
    const operationIds = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(operationIds).size).toBe(10);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("firewall_policies_get")?.path).toBe(POLICY_TEMPLATE);
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("FirewallPolicyClient", () => {
  test("listAllFirewallPolicies calls the subscription endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [POLICY], nextLink: "next" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listAllFirewallPolicies({ subscriptionId: "subid" });

    expect(result?.value?.[0]?.name).toBe("firewallPolicy");
    expect(result?.nextLink).toBe("next");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/firewallPolicies");
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
  });

  test("listFirewallPolicies scopes to a resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [POLICY] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listFirewallPolicies({ subscriptionId: "subid", resourceGroupName: "rg1" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies"
    );
  });

  test("getFirewallPolicy forwards $expand", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getFirewallPolicy({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      expand: "ruleGroups",
    });

    expect(result?.properties?.threatIntelMode).toBe("Alert");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("$expand")).toBe("ruleGroups");
  });

  test("createOrUpdateFirewallPolicy PUTs the JSON body", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const client = createClient({ fetch: mock.fetch });
    const body = { location: "West US", properties: { threatIntelMode: "Alert" as const } };
    const result = await client.createOrUpdateFirewallPolicy({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      body,
    });

    expect(result?.name).toBe("firewallPolicy");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toBe(JSON.stringify(body));
  });

  test("updateFirewallPolicyTags PATCHes tags", async () => {
    const mock = makeFetch([jsonResponse({ ...POLICY, tags: { key1: "value1", key2: "value2" } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.updateFirewallPolicyTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      body: { tags: { key1: "value1", key2: "value2" } },
    });

    expect(result?.tags?.key2).toBe("value2");
    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("key2");
  });

  test("deleteFirewallPolicy accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteFirewallPolicy({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(POLICY_PATH);
  });

  test("listRuleGroups returns the paged rule group result", async () => {
    const mock = makeFetch([jsonResponse({ value: [RULE_GROUP] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listRuleGroups({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
    });

    expect(result?.value?.[0]?.properties?.priority).toBe(110);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${POLICY_PATH}/ruleGroups`);
  });

  test("getRuleGroup returns a single rule group", async () => {
    const mock = makeFetch([jsonResponse(RULE_GROUP)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getRuleGroup({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      ruleGroupName: "ruleGroup1",
    });

    expect(result?.name).toBe("ruleGroup1");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(`${POLICY_PATH}/ruleGroups/ruleGroup1`);
  });

  test("createOrUpdateRuleGroup PUTs the rule group body", async () => {
    const mock = makeFetch([jsonResponse(RULE_GROUP)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateRuleGroup({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      ruleGroupName: "ruleGroup1",
      body: { properties: { priority: 110 } },
    });

    expect(result?.properties?.priority).toBe(110);
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("deleteRuleGroup accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteRuleGroup({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      ruleGroupName: "ruleGroup1",
    });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [POLICY] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listAllFirewallPolicies({ subscriptionId: "subid" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.listAllFirewallPolicies({ subscriptionId: "subid" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getRuleGroup({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        firewallPolicyName: "firewallPolicy",
        ruleGroupName: "missing",
      })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listAllFirewallPolicies({ subscriptionId: "subid" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listAllFirewallPolicies({ subscriptionId: "" })).rejects.toThrow(
      "subscriptionId is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listAllFirewallPolicies({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = new FirewallPolicyClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listAllFirewallPolicies({ subscriptionId: "subid" })).rejects.toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP tool handlers", () => {
  test("firewall_policies_get handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "firewall_policies_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(POLICY_PATH);
  });

  test("firewall_policies_create_or_update handler sends the policy body", async () => {
    const mock = makeFetch([jsonResponse(POLICY)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "firewall_policies_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      body: { location: "West US", properties: { threatIntelMode: "Deny" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("Deny");
  });

  test("firewall_policies_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "firewall_policies_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("firewall_policy_rule_groups_list handler returns the rule groups", async () => {
    const mock = makeFetch([jsonResponse({ value: [RULE_GROUP] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "firewall_policy_rule_groups_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
    });
    expect(result).toEqual({ value: [RULE_GROUP] });
  });

  test("firewall_policy_rule_groups_create_or_update handler rejects an invalid priority", async () => {
    const tools = createTools({ fetch: makeFetch([]).fetch });
    const entry = tools.find((tool) => tool.name === "firewall_policy_rule_groups_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const invalid = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      ruleGroupName: "ruleGroup1",
      body: { properties: { priority: 5 } },
    });
    expect(invalid.success).toBe(false);
  });

  test("firewall_policy_rule_groups_create_or_update handler PUTs a valid body", async () => {
    const mock = makeFetch([jsonResponse(RULE_GROUP)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "firewall_policy_rule_groups_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const valid = entry.inputSchema.safeParse({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      ruleGroupName: "ruleGroup1",
      body: { properties: { priority: 110 } },
    });
    expect(valid.success).toBe(true);
    if (!valid.success) return;
    await entry.handler(valid.data);
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("firewall_policy_rule_groups_delete handler resolves a 200", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "firewall_policy_rule_groups_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
      ruleGroupName: "ruleGroup1",
    });
    expect(result).toEqual({ deleted: true });
  });
});
