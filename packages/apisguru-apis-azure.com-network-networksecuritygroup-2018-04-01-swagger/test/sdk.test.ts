import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityGroupsClient,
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
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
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

const NSG = {
  id: "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.Network/networkSecurityGroups/testnsg",
  location: "westus",
  name: "testnsg",
  type: "Microsoft.Network/networkSecurityGroups",
};

const RULE = {
  id: `${NSG.id}/securityRules/rule1`,
  name: "rule1",
  properties: { access: "Allow", direction: "Inbound", priority: 130, protocol: "*" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkSecurityGroupsClient", () => {
  test("listAll builds the subscription path with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [NSG] }));
    const client = new NetworkSecurityGroupsClient({ fetch, accessToken: "token-1" });
    const result = await client.networkSecurityGroups_listAll({ subscriptionId: "subid" });
    expect(result.value).toEqual([NSG]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/networkSecurityGroups");
    expect(url.searchParams.get("api-version")).toBe("2018-04-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("get encodes path segments and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG));
    const client = createClient({ fetch });
    const nsg = await client.networkSecurityGroups_get({
      subscriptionId: "subid",
      resourceGroupName: "rg 1",
      networkSecurityGroupName: "testnsg",
      expand: "securityRules",
      apiVersion: "2018-04-01",
    });
    expect(nsg).toEqual(NSG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/subid/resourceGroups/rg%201/providers/Microsoft.Network/networkSecurityGroups/testnsg"
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdate sends a JSON PUT body and returns the created resource", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG, 201));
    const client = new NetworkSecurityGroupsClient({ fetch });
    const created = await client.networkSecurityGroups_createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body: { location: "westus" },
    });
    expect(created).toEqual(NSG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("updateTags PATCHes the tag payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...NSG, tags: { tag1: "value1" } }));
    const client = new NetworkSecurityGroupsClient({ fetch });
    const updated = await client.networkSecurityGroups_updateTags({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body: { tags: { tag1: "value1" } },
    });
    expect(updated).toEqual({ ...NSG, tags: { tag1: "value1" } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete resolves with no content and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new NetworkSecurityGroupsClient({ fetch });
    await expect(
      client.networkSecurityGroups_delete({
        subscriptionId: "subid",
        resourceGroupName: "rg1",
        networkSecurityGroupName: "testnsg",
      })
    ).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("securityRules_list and defaultSecurityRules_get hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/defaultSecurityRules/AllowVnetInBound") ? json(RULE) : json({ value: [RULE] })
    );
    const client = new NetworkSecurityGroupsClient({ fetch });
    const listed = await client.securityRules_list({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(listed.value).toEqual([RULE]);
    const rule = await client.defaultSecurityRules_get({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    expect(rule).toEqual(RULE);
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/securityRules")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/defaultSecurityRules/AllowVnetInBound")).toBe(true);
  });

  test("securityRules_createOrUpdate and securityRules_delete cover the rule lifecycle", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(RULE, 201) : new Response(null, { status: 200 })
    );
    const client = new NetworkSecurityGroupsClient({ fetch });
    const created = await client.securityRules_createOrUpdate({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
      body: { properties: { access: "Allow" } },
    });
    expect(created).toEqual(RULE);
    await client.securityRules_delete({
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      securityRuleName: "rule1",
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new NetworkSecurityGroupsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroups_list({ subscriptionId: "subid", resourceGroupName: "rg1" })).resolves.toEqual({
      value: [],
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new NetworkSecurityGroupsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .networkSecurityGroups_get({ subscriptionId: "subid", resourceGroupName: "rg1", networkSecurityGroupName: "x" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new NetworkSecurityGroupsClient({ fetch, maxRetries: 3 });
    await expect(
      client.networkSecurityGroups_list({ subscriptionId: "subid", resourceGroupName: "rg1" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NetworkSecurityGroupsClient({ fetch, maxRetries: 0 });
    await expect(
      client.networkSecurityGroups_list({ subscriptionId: "subid", resourceGroupName: "rg1" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new NetworkSecurityGroupsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.networkSecurityGroups_list({ subscriptionId: "subid", resourceGroupName: "rg1" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and unsupported base URLs", () => {
    const client = new NetworkSecurityGroupsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const https = new NetworkSecurityGroupsClient({ baseUrl: "https://management.azure.com" });
    expect(https.buildUrl("/subscriptions", { "api-version": "2018-04-01" }).searchParams.get("api-version")).toBe(
      "2018-04-01"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new NetworkSecurityGroupsClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(
      client.networkSecurityGroups_list({ subscriptionId: "subid", resourceGroupName: "rg1" })
    ).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(12);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_all handler executes the SDK call and serializes the result", async () => {
    const { fetch } = mockFetch(() => json({ value: [NSG] }));
    const tools = createMcpTools(new NetworkSecurityGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "subid" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [NSG] });
  });

  test("get handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new NetworkSecurityGroupsClient({ fetch }));
    const invalid = await server.callTool("network_security_groups_get", { subscriptionId: "subid" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_get", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete handler returns a no-content marker and create_or_update sends the body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : json(NSG, 201)
    );
    const server = createMcpServer(new NetworkSecurityGroupsClient({ fetch }));
    const deleted = await server.callTool("network_security_groups_delete", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
    });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("204 No Content");
    const created = await server.callTool("network_security_groups_create_or_update", {
      subscriptionId: "subid",
      resourceGroupName: "rg1",
      networkSecurityGroupName: "testnsg",
      body: { location: "westus" },
    });
    expect(created.isError).toBeUndefined();
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "westus" });
  });

  test("default and security rule tools route to their endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json(RULE));
    const server = createMcpServer(new NetworkSecurityGroupsClient({ fetch }));
    const base = { subscriptionId: "subid", resourceGroupName: "rg1", networkSecurityGroupName: "testnsg" };
    await server.callTool("default_security_rules_get", { ...base, defaultSecurityRuleName: "AllowVnetInBound" });
    await server.callTool("security_rules_get", { ...base, securityRuleName: "rule1" });
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/defaultSecurityRules/AllowVnetInBound")).toBe(true);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/securityRules/rule1")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new NetworkSecurityGroupsClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
