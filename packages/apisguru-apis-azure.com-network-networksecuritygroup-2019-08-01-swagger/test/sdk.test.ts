import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { withSubscription } from "../src/subscription";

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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

function endsWith(value: string | undefined, suffix: string): boolean {
  return typeof value === "string" && value.endsWith(suffix);
}

const SUB = "subid";
const RG = "rg1";
const NSG = "testnsg";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toHaveLength(12);
    expect(keys).toContain(
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules`
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listAllNetworkSecurityGroups sends api-version and decodes the paged result", async () => {
    const payload = { value: [{ name: NSG, location: "westus" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.listAllNetworkSecurityGroups();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2019-08-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listNetworkSecurityGroups interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listNetworkSecurityGroups("my group/1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/my%20group%2F1/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("getNetworkSecurityGroup forwards $expand and the bearer token", async () => {
    const nsg = { id: "/subscriptions/subid/resourceGroups/rg1", name: NSG, properties: { securityRules: [] } };
    const { fetch, calls } = mockFetch(() => json(nsg));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, token: "secret-token" });
    const result = await client.getNetworkSecurityGroup(RG, NSG, "securityRules");
    expect(result).toEqual(nsg);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`
    );
    expect(url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("createOrUpdateNetworkSecurityGroup PUTs a JSON body", async () => {
    const body = { location: "eastus", tags: { env: "test" } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: NSG }, 201));
    const client = createClient({ fetch, subscriptionId: SUB });
    const result = await client.createOrUpdateNetworkSecurityGroup(RG, NSG, body);
    expect(result.name).toBe(NSG);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateNetworkSecurityGroupTags PATCHes the tags payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NSG, tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.updateNetworkSecurityGroupTags(RG, NSG, { tags: { tag1: "value1" } });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("deleteNetworkSecurityGroup resolves on 204 with no content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(client.deleteNetworkSecurityGroup(RG, NSG)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("default and custom security rule reads hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "AllowVnetInBound" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.listDefaultSecurityRules(RG, NSG);
    await client.getDefaultSecurityRule(RG, NSG, "AllowVnetInBound");
    await client.listSecurityRules(RG, NSG);
    await client.getSecurityRule(RG, NSG, "rule1");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(endsWith(paths[0], "/defaultSecurityRules")).toBe(true);
    expect(endsWith(paths[1], "/defaultSecurityRules/AllowVnetInBound")).toBe(true);
    expect(endsWith(paths[2], "/securityRules")).toBe(true);
    expect(endsWith(paths[3], "/securityRules/rule1")).toBe(true);
  });

  test("security rule create and delete use PUT and DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ name: "rule1", properties: { access: "Deny" } }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const created = await client.createOrUpdateSecurityRule(RG, NSG, "rule1", {
      properties: { access: "Deny", direction: "Outbound", protocol: "*", priority: 100 },
    });
    expect(created.properties?.access).toBe("Deny");
    await client.deleteSecurityRule(RG, NSG, "rule1");
    expect(calls.map((c) => c.method)).toEqual(["PUT", "DELETE"]);
  });

  test("withSubscription clones the client against another subscription", () => {
    const client = new OrchidClient({ subscriptionId: SUB, token: "t" });
    expect(client.withSubscription("other").subscriptionId).toBe("other");
    expect(withSubscription(client, undefined)).toBe(client);
    expect(withSubscription(client, "next").subscriptionId).toBe("next");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAllNetworkSecurityGroups()).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllNetworkSecurityGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 3 });
    await expect(client.listAllNetworkSecurityGroups()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects a missing path parameter", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getNetworkSecurityGroup(RG, NSG)).rejects.toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.listAllNetworkSecurityGroups({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const client = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: SUB,
      headers: { "X-Bad": "value\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listAllNetworkSecurityGroups()).rejects.toThrow("Invalid CRLF sequence");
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

  test("security_rules_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "rule1", properties: { access: "Allow" } }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "security_rules_get");
    if (!tool) {
      throw new Error("security_rules_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: "rule1",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").name).toBe("rule1");
    expect(endsWith(new URL(calls[0]?.url ?? "").pathname, "/securityRules/rule1")).toBe(true);
  });

  test("network_security_groups_delete handler performs the DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("network_security_groups_delete", {
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("security_rules_create_or_update", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_list", { resourceGroupName: RG });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
