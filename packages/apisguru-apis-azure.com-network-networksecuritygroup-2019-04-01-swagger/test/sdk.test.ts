import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const SUB = "subid";
const RG = "rg1";
const NSG = "testnsg";
const RULE = "rule1";

const nsgPayload = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`,
  location: "westus",
  name: NSG,
  type: "Microsoft.Network/networkSecurityGroups",
  properties: { provisioningState: "Succeeded" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(keys).toContain(
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkSecurityGroups hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgPayload] }));
    const client = new OrchidClient({ fetch });
    const result = await client.listAllNetworkSecurityGroups(SUB);
    expect(result.value?.[0]?.name).toBe(NSG);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2019-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkSecurityGroups scopes to a resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listNetworkSecurityGroups(SUB, RG);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("getNetworkSecurityGroup forwards $expand and sends a bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgPayload));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const nsg = await client.getNetworkSecurityGroup(SUB, RG, NSG, { expand: "securityRules" });
    expect(nsg.name).toBe(NSG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("createOrUpdateNetworkSecurityGroup PUTs a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(nsgPayload, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateNetworkSecurityGroup(SUB, RG, NSG, { location: "eastus" });
    expect(created.name).toBe(NSG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "eastus" });
  });

  test("updateNetworkSecurityGroupTags PATCHes tag payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...nsgPayload, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateNetworkSecurityGroupTags(SUB, RG, NSG, { tags: { tag1: "value1" } });
    expect(updated.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("deleteNetworkSecurityGroup resolves on 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.deleteNetworkSecurityGroup(SUB, RG, NSG)).resolves.toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("default and custom security rule operations build the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.listDefaultSecurityRules(SUB, RG, NSG);
    await client.getDefaultSecurityRule(SUB, RG, NSG, "AllowVnetInBound");
    await client.listSecurityRules(SUB, RG, NSG);
    await client.getSecurityRule(SUB, RG, NSG, RULE);
    await client.createOrUpdateSecurityRule(SUB, RG, NSG, RULE, { properties: { priority: 100 } });
    await client.deleteSecurityRule(SUB, RG, NSG, RULE);
    const base = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`;
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${base}/defaultSecurityRules`,
      `GET ${base}/defaultSecurityRules/AllowVnetInBound`,
      `GET ${base}/securityRules`,
      `GET ${base}/securityRules/${RULE}`,
      `PUT ${base}/securityRules/${RULE}`,
      `DELETE ${base}/securityRules/${RULE}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkSecurityGroups(SUB)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSecurityRules(SUB, RG, NSG).catch((err: unknown) => err);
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
    await expect(client.getSecurityRule(SUB, RG, NSG, RULE)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups(SUB)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups(SUB, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects path traversal and cross-origin base URLs", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/subscriptions/../providers")).not.toThrow();
    await expect(client.getNetworkSecurityGroup(SUB, RG, "../secrets")).rejects.toThrow("Invalid path parameter");
    await expect(client.getNetworkSecurityGroup("", RG, NSG)).rejects.toThrow("Missing required path parameter");
    expect(calls).toHaveLength(0);
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [nsgPayload] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [nsgPayload] });
    expect(calls).toHaveLength(1);
  });

  test("network_security_groups_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("network_security_groups_get", { subscriptionId: SUB });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

    test("security_rules_create_or_update sends the body through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RULE }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
      body: { properties: { priority: 100 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { priority: 100 } });
  });

  test("network_security_groups_delete reports 204 as text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("network_security_groups_delete", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
