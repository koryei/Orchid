import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NetworkSecurityGroup,
  type NetworkSecurityGroupListResult,
  type SecurityRule,
  type SecurityRuleListResult,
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

const SUBSCRIPTION_PATH = "/subscriptions/{subscriptionId}";
const GROUP_COLLECTION = `${SUBSCRIPTION_PATH}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`;
const GROUP_ITEM = `${GROUP_COLLECTION}/{networkSecurityGroupName}`;
const RULE_COLLECTION = `${GROUP_ITEM}/securityRules`;
const RULE_ITEM = `${RULE_COLLECTION}/{securityRuleName}`;

const CONCRETE_GROUP_COLLECTION =
  "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Network/networkSecurityGroups";
const CONCRETE_GROUP_ITEM = `${CONCRETE_GROUP_COLLECTION}/nsg1`;
const CONCRETE_RULE_ITEM = `${CONCRETE_GROUP_ITEM}/securityRules/rule1`;

const GROUP: NetworkSecurityGroup = {
  id: CONCRETE_GROUP_ITEM,
  location: "westus",
  name: "nsg1",
  type: "Microsoft.Network/networkSecurityGroups",
  properties: {
    provisioningState: "Succeeded",
    resourceGuid: "5f4c0a1e-0000-4000-8000-000000000000",
    securityRules: [],
  },
};

const GROUP_LIST: NetworkSecurityGroupListResult = {
  value: [GROUP],
  nextLink: "https://management.azure.com/next",
};

const RULE: SecurityRule = {
  id: CONCRETE_RULE_ITEM,
  name: "rule1",
  properties: {
    access: "Allow",
    destinationAddressPrefix: "*",
    destinationPortRange: "80",
    direction: "Inbound",
    priority: 100,
    protocol: "Tcp",
    sourceAddressPrefix: "*",
  },
};

const RULE_LIST: SecurityRuleListResult = { value: [RULE] };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_PATH}/providers/Microsoft.Network/networkSecurityGroups`,
      `GET ${GROUP_COLLECTION}`,
      `DELETE ${GROUP_ITEM}`,
      `GET ${GROUP_ITEM}`,
      `PUT ${GROUP_ITEM}`,
      `GET ${RULE_COLLECTION}`,
      `DELETE ${RULE_ITEM}`,
      `GET ${RULE_ITEM}`,
      `PUT ${RULE_ITEM}`,
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("networkSecurityGroupsListAll hits the subscription path with api-version", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsListAll({ subscriptionId: "sub" });
    expect(result).toEqual(GROUP_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/sub/providers/Microsoft.Network/networkSecurityGroups");
    expect(url.searchParams.get("api-version")).toBe("2016-12-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("networkSecurityGroupsList interpolates and encodes the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP_LIST));
    const client = createClient({ fetch });
    await client.networkSecurityGroupsList({ subscriptionId: "sub", resourceGroupName: "rg one" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg%20one/providers/Microsoft.Network/networkSecurityGroups"
    );
  });

  test("networkSecurityGroupsGet sends $expand and the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.networkSecurityGroupsGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      expand: "securityRules",
    });
    expect(result).toEqual(GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(CONCRETE_GROUP_ITEM);
    expect(url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("networkSecurityGroupsCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      body: GROUP,
    });
    expect(result).toEqual(GROUP);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(GROUP);
  });

  test("networkSecurityGroupsDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.networkSecurityGroupsDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_GROUP_ITEM);
  });

  test("securityRulesList and securityRulesGet target the rule paths", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(RULE_LIST) : json(RULE)
    );
    const client = new OrchidClient({ fetch });
    const list = await client.securityRulesList({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
    });
    const single = await client.securityRulesGet({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      securityRuleName: "rule1",
    });
    expect(list).toEqual(RULE_LIST);
    expect(single).toEqual(RULE);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CONCRETE_GROUP_ITEM}/securityRules`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(CONCRETE_RULE_ITEM);
  });

  test("securityRulesCreateOrUpdate issues PUT and securityRulesDelete issues DELETE", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(RULE) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.securityRulesCreateOrUpdate({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      securityRuleName: "rule1",
      body: RULE,
    });
    const deleted = await client.securityRulesDelete({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      securityRuleName: "rule1",
    });
    expect(updated).toEqual(RULE);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(GROUP)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.networkSecurityGroupsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        networkSecurityGroupName: "nsg1",
      })
    ).resolves.toEqual(GROUP);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .securityRulesList({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        networkSecurityGroupName: "nsg1",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.networkSecurityGroupsGet({
        subscriptionId: "sub",
        resourceGroupName: "rg",
        networkSecurityGroupName: "nope",
      })
    ).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects missing path parameters, unsupported protocols and CRLF headers", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl(GROUP_ITEM)).toThrow("Unsupported protocol");
    expect(() =>
      client.networkSecurityGroupsList({ subscriptionId: "", resourceGroupName: "rg" })
    ).toThrow("Missing required path parameter");
    const { fetch } = mockFetch(() => json(GROUP_LIST));
    const crlf = new OrchidClient({ fetch, accessToken: "bad\r\nvalue", maxRetries: 0 });
    await expect(crlf.networkSecurityGroupsListAll({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence"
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
    await expect(
      client.networkSecurityGroupsListAll({ subscriptionId: "sub" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(keys).toContain(`PUT ${GROUP_ITEM}`);
    expect(keys).toContain(`DELETE ${RULE_ITEM}`);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("network_security_groups_list_all handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(GROUP_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: "sub" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(GROUP_LIST));
  });

  test("security_rules_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("security_rules_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("security_rules_get", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      securityRuleName: "rule1",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("network_security_groups_create_or_update serializes data and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() => json(GROUP, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("network_security_groups_create_or_update", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      body: { location: "westus", properties: { provisioningState: "Succeeded" } },
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(GROUP));
    expect(calls[0]?.method).toBe("PUT");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });

  test("security_rules_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "security_rules_delete");
    if (!tool) {
      throw new Error("security_rules_delete tool missing");
    }
    const result = await tool.handler({
      subscriptionId: "sub",
      resourceGroupName: "rg",
      networkSecurityGroupName: "nsg1",
      securityRuleName: "rule1",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CONCRETE_RULE_ITEM);
  });
});
