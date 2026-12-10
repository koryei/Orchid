import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkSecurityGroupClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkSecurityGroup,
  type SecurityRule,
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
const RG = "rg1";
const NSG = "nsg1";
const RULE = "rule1";
const GROUP_PATH = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups";
const NSG_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RG}/providers/Microsoft.Network/networkSecurityGroups`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups",
      `GET ${GROUP_PATH}`,
      `DELETE ${GROUP_PATH}/{networkSecurityGroupName}`,
      `GET ${GROUP_PATH}/{networkSecurityGroupName}`,
      `PUT ${GROUP_PATH}/{networkSecurityGroupName}`,
      `GET ${GROUP_PATH}/{networkSecurityGroupName}/securityRules`,
      `DELETE ${GROUP_PATH}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      `GET ${GROUP_PATH}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      `PUT ${GROUP_PATH}/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NetworkSecurityGroupClient", () => {
  test("listNetworkSecurityGroups targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ id: `${NSG_BASE}/${NSG}`, name: NSG }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new NetworkSecurityGroupClient({ fetch, token: "secret-token" });
    const result = await client.listNetworkSecurityGroups(SUBSCRIPTION, RG);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(NSG_BASE);
    expect(url.searchParams.get("api-version")).toBe("2016-09-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getNetworkSecurityGroup forwards $expand and returns the group", async () => {
    const group: NetworkSecurityGroup = { name: NSG, location: "westus", properties: { resourceGuid: "g" } };
    const { fetch, calls } = mockFetch(() => json(group));
    const client = createClient({ fetch });
    await expect(client.getNetworkSecurityGroup(SUBSCRIPTION, RG, NSG, { expand: "securityRules" })).resolves.toEqual(
      group
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${NSG_BASE}/${NSG}`);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
  });

  test("createOrUpdateNetworkSecurityGroup sends a JSON body and returns the created group", async () => {
    const body: NetworkSecurityGroup = { location: "westus", properties: { securityRules: [] } };
    const created: NetworkSecurityGroup = { id: `${NSG_BASE}/${NSG}`, name: NSG, ...body };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    await expect(client.createOrUpdateNetworkSecurityGroup(SUBSCRIPTION, RG, NSG, body)).resolves.toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("security rule createOrUpdate and delete resolve correctly", async () => {
    const rule: SecurityRule = {
      name: RULE,
      properties: { protocol: "Tcp", access: "Allow", direction: "Inbound", priority: 100 },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) => (call === 1 ? json(rule, 201) : json(rule)));
    const client = createClient({ fetch });
    await expect(client.createOrUpdateSecurityRule(SUBSCRIPTION, RG, NSG, RULE, rule)).resolves.toEqual(rule);
    await expect(client.deleteSecurityRule(SUBSCRIPTION, RG, NSG, RULE)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NSG_BASE}/${NSG}/securityRules/${RULE}`);
  });

  test("deleteNetworkSecurityGroup accepts an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch });
    await expect(client.deleteNetworkSecurityGroup(SUBSCRIPTION, RG, NSG)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const rules = { value: [{ name: "allow-ssh" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(rules)
    );
    const client = new NetworkSecurityGroupClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSecurityRules(SUBSCRIPTION, RG, NSG)).resolves.toEqual(rules);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new NetworkSecurityGroupClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAllNetworkSecurityGroups(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and non-HTTP base URLs", async () => {
    const traversal = new NetworkSecurityGroupClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getSecurityRule(SUBSCRIPTION, RG, NSG, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new NetworkSecurityGroupClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listAllNetworkSecurityGroups(SUBSCRIPTION)).rejects.toThrow("Malformed JSON response");

    expect(() => new NetworkSecurityGroupClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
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

  test("security_rules_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: RULE }] }));
    const tools = createMcpTools(new NetworkSecurityGroupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "security_rules_list");
    if (!tool) {
      throw new Error("security_rules_list tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"rule1\"}]}");
  });

  test("network_security_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const invalid = await server.callTool("network_security_groups_get", {
      subscriptionId: "",
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("security_rules_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: RULE }, 201));
    const server = createMcpServer(new NetworkSecurityGroupClient({ fetch }));
    const result = await server.callTool("security_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RG,
      networkSecurityGroupName: NSG,
      securityRuleName: RULE,
      body: { properties: { protocol: "Tcp", access: "Allow", direction: "Inbound", priority: 100 } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { protocol: "Tcp", access: "Allow", direction: "Inbound", priority: 100 },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
