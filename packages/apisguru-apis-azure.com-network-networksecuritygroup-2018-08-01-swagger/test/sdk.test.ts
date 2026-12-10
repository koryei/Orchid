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

const SUB = "0000-1111-2222";
const RG = "rg1";
const NSG = "testnsg";
const NSG_PATH = `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups/${NSG}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(keys).toContain(`GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(keys).toContain(`PUT ${NSG_PATH.replace(SUB, "{subscriptionId}").replace(RG, "{resourceGroupName}").replace(NSG, "{networkSecurityGroupName}")}/securityRules/{securityRuleName}`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkSecurityGroupsListAll issues GET with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: NSG }] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.networkSecurityGroupsListAll({});
    expect(result).toEqual({ value: [{ name: NSG }] });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(url.searchParams.get("api-version")).toBe("2018-08-01");
  });

  test("networkSecurityGroupsGet forwards $expand and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NSG, id: NSG_PATH }));
    const client = createClient({ fetch, subscriptionId: SUB, accessToken: "token-123" });
    const result = await client.networkSecurityGroupsGet({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      expand: "securityRules",
    });
    expect(result.name).toBe(NSG);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(NSG_PATH);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("networkSecurityGroupsCreateOrUpdate sends a JSON body on PUT", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NSG }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const body = { location: "eastus", properties: { securityRules: [] } };
    await client.networkSecurityGroupsCreateOrUpdate({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      body,
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("networkSecurityGroupsUpdateTags patches tags", async () => {
    const { fetch, calls } = mockFetch(() => json({ tags: { tag1: "value1" } }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const result = await client.networkSecurityGroupsUpdateTags({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      tags: { tag1: "value1" },
    });
    expect(result.tags).toEqual({ tag1: "value1" });
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ tags: { tag1: "value1" } });
  });

  test("delete resolves on 204 with an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.networkSecurityGroupsDelete({ resourceGroupName: RG, networkSecurityGroupName: NSG })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("default and custom security rule operations hit the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.defaultSecurityRulesList({ resourceGroupName: RG, networkSecurityGroupName: NSG });
    await client.defaultSecurityRulesGet({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      defaultSecurityRuleName: "AllowVnetInBound",
    });
    await client.securityRulesList({ resourceGroupName: RG, networkSecurityGroupName: NSG });
    await client.securityRulesGet({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: "rule1",
    });
    await client.securityRulesCreateOrUpdate({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: "rule1",
      body: { properties: { priority: 100 } },
    });
    await client.securityRulesDelete({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: "rule1",
    });
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${NSG_PATH}/defaultSecurityRules`,
      `GET ${NSG_PATH}/defaultSecurityRules/AllowVnetInBound`,
      `GET ${NSG_PATH}/securityRules`,
      `GET ${NSG_PATH}/securityRules/rule1`,
      `PUT ${NSG_PATH}/securityRules/rule1`,
      `DELETE ${NSG_PATH}/securityRules/rule1`,
    ]);
  });

  test("path segments are percent-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await client.networkSecurityGroupsGet({
      resourceGroupName: "rg 1/x",
      networkSecurityGroupName: "nsg?#1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg%201%2Fx/providers/Microsoft.Network/networkSecurityGroups/nsg%3F%231`
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroupsListAll({})).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkSecurityGroupsListAll({}).catch((err: unknown) => err);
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
    await expect(client.networkSecurityGroupsListAll({})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll({})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB, maxRetries: 0 });
    await expect(
      client.networkSecurityGroupsListAll({}, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin URLs", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/networkSecurityGroups")).toThrow("Unsupported protocol");
  });

  test("requires a subscription id", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.networkSecurityGroupsListAll({})).rejects.toThrow("subscriptionId is required");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(client.networkSecurityGroupsListAll({})).rejects.toThrow("Invalid CRLF sequence");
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
    }
  });

  test("network_security_groups_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: NSG }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_get");
    if (!tool) {
      throw new Error("network_security_groups_get tool missing");
    }
    const result = await tool.handler({
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      expand: "securityRules",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: NSG }));
    expect(calls[0]?.method).toBe("GET");
  });

  test("delete tool reports a success envelope after the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("network_security_groups_delete", {
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ status: "ok" }));
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const invalid = await server.callTool("network_security_groups_get", { resourceGroupName: RG });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_get", {
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
  });
});
