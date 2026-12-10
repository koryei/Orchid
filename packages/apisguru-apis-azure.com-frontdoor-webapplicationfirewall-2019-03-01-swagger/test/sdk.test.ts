import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WebApplicationFirewallClient,
  createClient,
  type FetchLike,
  type WebApplicationFirewallPolicy,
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
const RESOURCE_GROUP = "rg1";
const POLICY_NAME = "Policy1";
const POLICIES_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies`;

const samplePolicy: WebApplicationFirewallPolicy = {
  id: `${POLICIES_PATH}/${POLICY_NAME}`,
  location: "WestUs",
  name: POLICY_NAME,
  properties: {
    policySettings: { enabledState: "Enabled", mode: "Prevention" },
    provisioningState: "Succeeded",
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/frontdoorwebapplicationfirewallpolicies",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("WebApplicationFirewallClient", () => {
  test("listManagedRuleSets targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft_DefaultRuleSet", properties: { ruleSetType: "DefaultRuleSet" } }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WebApplicationFirewallClient({ fetch, token: "secret-token" });
    const result = await client.listManagedRuleSets(SUBSCRIPTION);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallManagedRuleSets`
    );
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listPolicies resolves the resource group path and honours a per-call api-version", async () => {
    const payload = { value: [samplePolicy], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listPolicies(SUBSCRIPTION, RESOURCE_GROUP, { apiVersion: "2020-01-01" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICIES_PATH);
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getPolicy and deletePolicy both address the named policy", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: `${POLICIES_PATH}/${POLICY_NAME}`, name: POLICY_NAME })
    );
    const client = createClient({ fetch });
    const fetched = await client.getPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME);
    expect(fetched.name).toBe(POLICY_NAME);
    await expect(client.deletePolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICIES_PATH}/${POLICY_NAME}`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${POLICIES_PATH}/${POLICY_NAME}`);
  });

  test("createOrUpdatePolicy sends a JSON body and returns the created policy", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy, 201));
    const client = createClient({ fetch });
    const result = await client.createOrUpdatePolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME, samplePolicy);
    expect(result).toEqual(samplePolicy);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(samplePolicy);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const payload = { value: [samplePolicy] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(payload)
    );
    const client = new WebApplicationFirewallClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listPolicies(SUBSCRIPTION, RESOURCE_GROUP)).resolves.toEqual(payload);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new WebApplicationFirewallClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and unsafe protocols", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getPolicy(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.getPolicy("", RESOURCE_GROUP, POLICY_NAME)).rejects.toThrow("Missing path parameter");

    const malformed = createClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(malformed.getPolicy(SUBSCRIPTION, RESOURCE_GROUP, POLICY_NAME)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
  });

  test("buildUrl encodes query values and keeps the configured origin", () => {
    const client = createClient({ baseUrl: "https://management.azure.com/" });
    const url = client.buildUrl("/subscriptions/a b/providers", {
      "api-version": "2019-03-01",
      skipped: undefined,
      flag: false,
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/a%20b/providers");
    expect(url.searchParams.get("api-version")).toBe("2019-03-01");
    expect(url.searchParams.get("flag")).toBe("false");
    expect(url.searchParams.has("skipped")).toBe(false);
  });

  test("rejects CRLF injection in configured headers", async () => {
    const client = createClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Trace": "value\r\nInjected: 1" },
    });
    await expect(client.listPolicies(SUBSCRIPTION, RESOURCE_GROUP)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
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

  test("managed_rule_sets_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "rule-set" }] }));
    const tools = createMcpTools(createClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "managed_rule_sets_list");
    if (!tool) {
      throw new Error("managed_rule_sets_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUBSCRIPTION });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"rule-set\"}]}");
  });

  test("policies_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(createClient({ fetch }));
    const invalid = await server.callTool("policies_get", {
      subscriptionId: SUBSCRIPTION,
      policyName: POLICY_NAME,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policies_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      policyName: POLICY_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policies_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePolicy, 201));
    const server = createMcpServer(createClient({ fetch }));
    const result = await server.callTool("policies_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      policyName: POLICY_NAME,
      body: { properties: { policySettings: { mode: "Prevention" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { policySettings: { mode: "Prevention" } },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });

  test("policies_delete returns null content on success", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(createClient({ fetch }));
    const result = await server.callTool("policies_delete", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      policyName: POLICY_NAME,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
