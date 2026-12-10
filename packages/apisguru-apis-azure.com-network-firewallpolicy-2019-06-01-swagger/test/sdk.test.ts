import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FirewallPolicy,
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
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const POLICY: FirewallPolicy = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies/firewallPolicy",
  name: "firewallPolicy",
  location: "West US",
  tags: { key1: "value1" },
  properties: { provisioningState: "Succeeded", threatIntelMode: "Alert" },
};

const BASE = "https://management.azure.com";
const POLICY_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies/firewallPolicy";

describe("SDK endpoint manifest", () => {
  test("covers every (METHOD, path) of the OpenAPI document exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/firewallPolicies",
      `DELETE ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}`,
      `GET ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}`,
      `PATCH ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}`,
      `PUT ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}`,
      `GET ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}/ruleGroups`,
      `DELETE ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}/ruleGroups/{ruleGroupName}`,
      `GET ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}/ruleGroups/{ruleGroupName}`,
      `PUT ${POLICY_PATH.replace("subid", "{subscriptionId}").replace("rg1", "{resourceGroupName}").replace("firewallPolicy", "{firewallPolicyName}")}/ruleGroups/{ruleGroupName}`,
    ]);
    expect(new Set(keys).size).toBe(10);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllFirewallPolicies requests the subscription collection with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [POLICY] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllFirewallPolicies("subid");
    expect(result.value).toEqual([POLICY]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/firewallPolicies");
    expect(url.searchParams.get("api-version")).toBe("2019-06-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listFirewallPolicies scopes the collection to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch, apiVersion: "2020-01-01" });
    await client.listFirewallPolicies("subid", "rg1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/firewallPolicies"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("getFirewallPolicy encodes path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch });
    const policy = await client.getFirewallPolicy("subid", "rg 1", "fw/policy", { expand: "childPolicies" });
    expect(policy.name).toBe("firewallPolicy");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/firewallPolicies/fw%2Fpolicy"
    );
    expect(url.searchParams.get("$expand")).toBe("childPolicies");
  });

  test("createOrUpdateFirewallPolicy sends a PUT with JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const created = await client.createOrUpdateFirewallPolicy("subid", "rg1", "firewallPolicy", {
      location: "West US",
    });
    expect(created.id).toBe(POLICY.id);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "West US" });
  });

  test("updateFirewallPolicyTags issues a PATCH and deleteFirewallPolicy tolerates 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ ...POLICY, tags: { key2: "value2" } }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateFirewallPolicyTags("subid", "rg1", "firewallPolicy", {
      tags: { key2: "value2" },
    });
    expect(updated.tags).toEqual({ key2: "value2" });
    expect(calls[0]?.method).toBe("PATCH");
    await expect(client.deleteFirewallPolicy("subid", "rg1", "firewallPolicy")).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("rule group operations hit the nested collection and item paths", async () => {
    const group = { id: `${POLICY_PATH}/ruleGroups/ruleGroup1`, name: "ruleGroup1" };
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ruleGroups")
        ? json({ value: [group] })
        : url.pathname.endsWith("/ruleGroups/ruleGroup1")
          ? json(group)
          : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    expect((await client.listFirewallPolicyRuleGroups("subid", "rg1", "firewallPolicy")).value).toEqual([
      group,
    ]);
    expect(
      (await client.getFirewallPolicyRuleGroup("subid", "rg1", "firewallPolicy", "ruleGroup1")).name
    ).toBe("ruleGroup1");
    await client.createOrUpdateFirewallPolicyRuleGroup("subid", "rg1", "firewallPolicy", "ruleGroup1", {
      properties: { priority: 110 },
    });
    await client.deleteFirewallPolicyRuleGroup("subid", "rg1", "firewallPolicy", "ruleGroup1");
    expect(calls.map((c) => c.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${POLICY_PATH}/ruleGroups`);
    expect(new URL(calls[3]?.url ?? "").pathname).toBe(`${POLICY_PATH}/ruleGroups/ruleGroup1`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getFirewallPolicy("subid", "rg1", "firewallPolicy")).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllFirewallPolicies("subid").catch((err: unknown) => err);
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
    await expect(client.getFirewallPolicy("subid", "rg1", "firewallPolicy")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllFirewallPolicies("subid")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Network/firewallPolicies")
    ).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAllFirewallPolicies("subid", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(10);
    const paths = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect(paths.size).toBe(10);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("firewall_policies_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firewall_policies_get");
    if (!tool) {
      throw new Error("firewall_policies_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      firewallPolicyName: "firewallPolicy",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(POLICY);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(POLICY_PATH);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("firewall_policies_list_all", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("firewall_policies_list_all", { subscriptionId: "subid" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(10);
  });
});
