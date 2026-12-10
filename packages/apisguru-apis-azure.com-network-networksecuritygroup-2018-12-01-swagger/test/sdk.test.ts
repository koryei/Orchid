import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  DEFAULT_RULE,
  DEFAULT_RULE_NAME,
  NSG,
  NSG_LIST,
  NSG_NAME,
  NSG_PATH,
  RESOURCE_GROUP,
  RULE_LIST,
  RULE_NAME,
  RULE_PATH,
  SECURITY_RULE,
  SUB_ID,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

const NSG_PARAMS = { resourceGroupName: RESOURCE_GROUP, networkSecurityGroupName: NSG_NAME } as const;
const RULE_PARAMS = { ...NSG_PARAMS, securityRuleName: RULE_NAME } as const;
const SUBSCRIPTION_NSG = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/networkSecurityGroups";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operationId", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${SUBSCRIPTION_NSG}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/defaultSecurityRules/{defaultSecurityRuleName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules`,
      `DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
      `PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/networkSecurityGroups/{networkSecurityGroupName}/securityRules/{securityRuleName}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(12);
  });
});

describe("OrchidClient", () => {
  test("networkSecurityGroupsListAll hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.networkSecurityGroupsListAll();
    expect(result).toEqual(NSG_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Network/networkSecurityGroups`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("networkSecurityGroupsList scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.networkSecurityGroupsList(RESOURCE_GROUP);
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Network/networkSecurityGroups`
    );
  });

  test("networkSecurityGroupsGet interpolates path params and forwards $expand", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.networkSecurityGroupsGet(NSG_PARAMS, "securityRules");
    expect(result.name).toBe(NSG_NAME);
    expect(calls[0]?.url.pathname).toBe(NSG_PATH);
    expect(calls[0]?.url.searchParams.get("$expand")).toBe("securityRules");
    expect(calls[0]?.method).toBe("GET");
  });

  test("networkSecurityGroupsCreateOrUpdate sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.networkSecurityGroupsCreateOrUpdate(NSG_PARAMS, {
      location: "westus",
      tags: { env: "test" },
    });
    expect(created.name).toBe(NSG_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: "westus", tags: { env: "test" } });
  });

  test("networkSecurityGroupsUpdateTags uses PATCH and delete tolerates 204 No Content", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NSG, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.networkSecurityGroupsUpdateTags(NSG_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("westus");
    const deleted = await client.networkSecurityGroupsDelete(NSG_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("default security rule listing and get target the defaultSecurityRules paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(`/${DEFAULT_RULE_NAME}`) ? json(DEFAULT_RULE) : json(RULE_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.defaultSecurityRulesList(NSG_PARAMS);
    expect(list.value?.[0]?.name).toBe(RULE_NAME);
    const single = await client.defaultSecurityRulesGet({
      ...NSG_PARAMS,
      defaultSecurityRuleName: DEFAULT_RULE_NAME,
    });
    expect(single.name).toBe(DEFAULT_RULE_NAME);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NSG_PATH}/defaultSecurityRules`,
      `${NSG_PATH}/defaultSecurityRules/${DEFAULT_RULE_NAME}`,
    ]);
  });

  test("security rules list, get, create and delete map onto the rules sub-paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 202 });
      }
      if (init?.method === "PUT") {
        return json(SECURITY_RULE, 201);
      }
      if (url.pathname.endsWith("/securityRules")) {
        return json(RULE_LIST);
      }
      return json(SECURITY_RULE);
    });
    const client = createClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.securityRulesList(NSG_PARAMS);
    expect(list.value).toHaveLength(1);
    const single = await client.securityRulesGet(RULE_PARAMS);
    expect(single.properties?.priority).toBe(130);
    const created = await client.securityRulesCreateOrUpdate(RULE_PARAMS, SECURITY_RULE);
    expect(created.name).toBe(RULE_NAME);
    await client.securityRulesDelete(RULE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${NSG_PATH}/securityRules`,
      `GET ${RULE_PATH}`,
      `PUT ${RULE_PATH}`,
      `DELETE ${RULE_PATH}`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(NSG)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.networkSecurityGroupsGet(NSG_PARAMS)).resolves.toEqual(NSG);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.networkSecurityGroupsListAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.networkSecurityGroupsGet(NSG_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/networkSecurityGroups")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.networkSecurityGroupsListAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(NSG));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.networkSecurityGroupsGet(NSG_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("network_security_groups_list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(NSG_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "network_security_groups_list_all");
    if (!tool) {
      throw new Error("network_security_groups_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NSG_LIST));
  });

  test("network_security_groups_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("network_security_groups_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("network_security_groups_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create, update-tags and delete tools round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NSG)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
    };
    const created = await server.callTool("network_security_groups_create_or_update", {
      ...base,
      networkSecurityGroup: { location: "westus", tags: { env: "test" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(NSG_NAME);
    const updated = await server.callTool("network_security_groups_update_tags", {
      ...base,
      parameters: { tags: { a: "b" } },
    });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("network_security_groups_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("rule tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/defaultSecurityRules")) {
        return json(RULE_LIST);
      }
      if (url.pathname.includes("defaultSecurityRules")) {
        return json(DEFAULT_RULE);
      }
      if (url.pathname.endsWith("/securityRules")) {
        return json(RULE_LIST);
      }
      return json(SECURITY_RULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      networkSecurityGroupName: NSG_NAME,
    };
    await server.callTool("default_security_rules_list", base);
    await server.callTool("default_security_rules_get", { ...base, defaultSecurityRuleName: DEFAULT_RULE_NAME });
    await server.callTool("security_rules_list", base);
    const single = await server.callTool("security_rules_get", { ...base, securityRuleName: RULE_NAME });
    expect(single.isError).toBeUndefined();
    const created = await server.callTool("security_rules_create_or_update", {
      ...base,
      securityRuleName: RULE_NAME,
      securityRule: { properties: { access: "Allow", direction: "Inbound", priority: 130, protocol: "*" } },
    });
    expect(created.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NSG_PATH}/defaultSecurityRules`,
      `${NSG_PATH}/defaultSecurityRules/${DEFAULT_RULE_NAME}`,
      `${NSG_PATH}/securityRules`,
      `${RULE_PATH}`,
      `${RULE_PATH}`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
