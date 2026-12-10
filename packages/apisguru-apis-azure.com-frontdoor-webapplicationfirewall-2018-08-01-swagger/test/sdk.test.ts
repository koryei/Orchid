import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type WebApplicationFirewallPolicy,
  type WebApplicationFirewallPolicyListResult,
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

const POLICY: WebApplicationFirewallPolicy = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/Policy1",
  location: "WestUs",
  name: "Policy1",
  properties: {
    policySettings: { enabledState: "Enabled", mode: "Prevention" },
    provisioningState: "Succeeded",
    resourceState: "Enabled",
  },
  tags: { key1: "value1" },
  type: "Microsoft.Network/frontdoorwebapplicationfirewallpolicies",
};

const POLICY_LIST: WebApplicationFirewallPolicyListResult = {
  value: [POLICY],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("policiesList hits the policies path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.policiesList({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(result).toEqual(POLICY_LIST);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("policiesGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY));
    const client = createClient({ fetch });
    const result = await client.policiesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg 1",
      policyName: "Policy1",
    });
    expect(result).toEqual(POLICY);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%201/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/Policy1"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
  });

  test("policiesCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.policiesCreateOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "Policy1",
      body: POLICY,
    });
    expect(result).toEqual(POLICY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(POLICY);
  });

  test("policiesDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.policiesDelete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "Policy1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POLICY)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.policiesGet({ subscriptionId: "s", resourceGroupName: "rg", policyName: "p" })
    ).resolves.toEqual(POLICY);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .policiesList({ subscriptionId: "s", resourceGroupName: "rg" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "nope" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.policiesList({ subscriptionId: "s", resourceGroupName: "rg" })).rejects.toThrow(
      "HTTP 400"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.policiesGet({ subscriptionId: "s", resourceGroupName: "rg", policyName: "p" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("blocks CRLF header injection, missing path params and unsupported protocols", async () => {
    const { fetch } = mockFetch(() => json(POLICY));
    const badProtocol = new OrchidClient({ baseUrl: "ftp://example.test", fetch });
    expect(() => badProtocol.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.policiesGet({ subscriptionId: "", resourceGroupName: "rg", policyName: "p" })
    ).toThrow("Missing required path parameter");
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(
      injected.policiesList({ subscriptionId: "s", resourceGroupName: "rg" })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.policiesList({ subscriptionId: "s", resourceGroupName: "rg" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(4);
    expect(keys).toContain(
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/FrontDoorWebApplicationFirewallPolicies/{policyName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policies_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POLICY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policies_list");
    if (!tool) {
      throw new Error("policies_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(POLICY_LIST));
  });

  test("policies_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policies_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("policies_get", {
      subscriptionId: "s",
      resourceGroupName: "rg",
      policyName: "p",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("policies_create_or_update sends the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(POLICY, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("policies_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "Policy1",
      body: {
        location: "WestUs",
        properties: {
          policySettings: { enabledState: "Enabled", mode: "Prevention" },
          customRules: {
            rules: [
              {
                action: "Block",
                matchConditions: [
                  { matchValue: ["10.0.0.0/24"], matchVariable: "RemoteAddr", operator: "IPMatch" },
                ],
                name: "Rule1",
                priority: 1,
                ruleType: "MatchRule",
              },
            ],
          },
        },
      },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(ok.content[0]?.text).toBe(JSON.stringify(POLICY));
    const rejected = await server.callTool("policies_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "Policy1",
      body: { properties: { policySettings: { mode: "Banana" } } },
    });
    expect(rejected.isError).toBe(true);
  });

  test("policies_delete handler deletes and reports unknown tools", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("policies_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "Policy1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
