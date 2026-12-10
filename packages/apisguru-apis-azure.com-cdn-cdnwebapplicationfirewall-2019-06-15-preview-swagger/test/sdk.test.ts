import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response>
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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

const POLICY_PATH =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/MicrosoftCdnWafPolicy";

const policy = {
  id: POLICY_PATH,
  name: "MicrosoftCdnWafPolicy",
  type: "Microsoft.Cdn/cdnwebapplicationfirewallpolicies",
  location: "WestUs",
  sku: { name: "Standard_Microsoft" },
  properties: { provisioningState: "Succeeded", resourceState: "Enabled" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Cdn/CdnWebApplicationFirewallManagedRuleSets",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies/{policyName}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listManagedRuleSets hits the subscription-scoped ARM path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "Microsoft_DefaultRuleSet" }] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listManagedRuleSets({ subscriptionId: "subid" });
    expect(result.value?.[0]?.name).toBe("Microsoft_DefaultRuleSet");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(
      "/subscriptions/subid/providers/Microsoft.Cdn/CdnWebApplicationFirewallManagedRuleSets"
    );
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listPolicies forwards the bearer token and resource group path", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [policy] }));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.listPolicies({ subscriptionId: "subid", resourceGroupName: "rg1" });
    expect(result.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Cdn/CdnWebApplicationFirewallPolicies"
    );
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getPolicy resolves the policyName path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    const result = await client.getPolicy({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "MicrosoftCdnWafPolicy",
    });
    expect(result.name).toBe("MicrosoftCdnWafPolicy");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(POLICY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-06-15-preview");
  });

  test("createOrUpdatePolicy sends the JSON body with PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdatePolicy({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "MicrosoftCdnWafPolicy",
      policy: { location: "WestUs", sku: { name: "Standard_Microsoft" } },
    });
    expect(result.location).toBe("WestUs");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "WestUs",
      sku: { name: "Standard_Microsoft" },
    });
  });

  test("updatePolicy patches tags and honours a custom apiVersion", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 202));
    const client = new OrchidClient({ fetch, apiVersion: "2020-01-01" });
    await client.updatePolicy({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "MicrosoftCdnWafPolicy",
      parameters: { tags: { key1: "value1" } },
    });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { key1: "value1" } });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-version")).toBe("2020-01-01");
  });

  test("deletePolicy accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deletePolicy({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        policyName: "Policy1",
      })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(policy)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.getPolicy({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "MicrosoftCdnWafPolicy",
    });
    expect(result.name).toBe("MicrosoftCdnWafPolicy");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listPolicies({ subscriptionId: "subid", resourceGroupName: "rg1" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listManagedRuleSets({ subscriptionId: "subid" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listManagedRuleSets({ subscriptionId: "subid" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("blocks path traversal and non-http protocols", async () => {
    const { fetch, calls } = mockFetch(() => json(policy));
    const client = new OrchidClient({ fetch });
    await expect(
      client.getPolicy({ subscriptionId: "../x", resourceGroupName: "rg1", policyName: "p" })
    ).rejects.toThrow("path traversal blocked");
    expect(calls).toHaveLength(0);
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions/subid")
    ).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.listManagedRuleSets({ subscriptionId: "subid" })).rejects.toThrow("CRLF");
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
      client.listManagedRuleSets({ subscriptionId: "subid" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("policies_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(policy));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "policies_get");
    if (!tool) {
      throw new Error("policies_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "MicrosoftCdnWafPolicy",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("MicrosoftCdnWafPolicy");
  });

  test("policies_delete handler reports deletion", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("policies_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "Policy1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true, policyName: "Policy1" });
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("policies_list", { subscriptionId: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("policies_list", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("policies_create_or_update requires a policy body", async () => {
    const { fetch, calls } = mockFetch(() => json(policy, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("policies_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "MicrosoftCdnWafPolicy",
    });
    expect(missing.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("policies_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      policyName: "MicrosoftCdnWafPolicy",
      policy: { location: "WestUs", sku: { name: "Standard_Microsoft" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
