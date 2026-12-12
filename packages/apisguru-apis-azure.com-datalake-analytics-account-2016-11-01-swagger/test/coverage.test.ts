import { describe, expect, test } from "bun:test";
import { ApiError, DataLakeAnalyticsClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

const SUBSCRIPTION = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const GROUP = "contosorg";
const ACCOUNT = "contosoadla";

const PATH_VALUES: Readonly<Record<string, string>> = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: GROUP,
  accountName: ACCOUNT,
  computePolicyName: "test_policy",
  dataLakeStoreAccountName: "adls",
  firewallRuleName: "test_rule",
  storageAccountName: "test_storage",
  containerName: "test_container",
  location: "EastUS2",
};

const NON_PATH_INPUT: Readonly<Record<string, Record<string, unknown>>> = {
  accounts_check_name_availability: { name: "abc", type: "Microsoft.DataLakeAnalytics/accounts" },
  accounts_update: { body: { tags: { env: "test" } } },
  accounts_create: {
    body: {
      location: "eastus2",
      properties: { defaultDataLakeStoreAccount: "adls", dataLakeStoreAccounts: [{ name: "adls" }] },
    },
  },
  compute_policies_update: { body: { properties: { minPriorityPerJob: 3 } } },
  compute_policies_create_or_update: { body: { properties: { objectId: "object", objectType: "User" } } },
  data_lake_store_accounts_add: { body: { suffix: "suffix" } },
  firewall_rules_update: { body: { properties: { startIpAddress: "1.1.1.1" } } },
  firewall_rules_create_or_update: {
    body: { properties: { startIpAddress: "1.1.1.1", endIpAddress: "2.2.2.2" } },
  },
  storage_accounts_update: { body: { suffix: "suffix" } },
  storage_accounts_add: { body: { properties: { accessKey: "key" } } },
};

function toolInput(path: string, name: string): Record<string, unknown> {
  const input: Record<string, unknown> = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    input[key] = PATH_VALUES[key] ?? "value";
  }
  return { ...input, ...(NON_PATH_INPUT[name] ?? {}) };
}

function expand(path: string, input: Record<string, unknown>): string {
  return path.replace(/\{([^}]+)\}/g, (_match, key: string) => encodeURIComponent(String(input[key])));
}

describe("MCP tool dispatch", () => {
  test("every tool calls its own method and path with the declared parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new DataLakeAnalyticsClient({ fetch });
    const tools = createMcpTools(client);
    expect(tools).toHaveLength(31);
    for (const tool of tools) {
      const input = toolInput(tool.path, tool.name);
      const result = await tool.handler(input);
      expect(result.isError).toBeUndefined();
      const call = calls[calls.length - 1];
      expect(call?.method).toBe(tool.method);
      expect(call?.url.pathname).toBe(expand(tool.path, input));
      expect(call?.url.searchParams.get("api-version")).toBe("2016-11-01");
    }
    expect(calls).toHaveLength(31);
  });

  test("path parameters are encoded, never retargeting the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: ACCOUNT }));
    const server = createMcpServer(new DataLakeAnalyticsClient({ fetch }));
    const result = await server.callTool("accounts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      accountName: "evil.test:8080@attacker.test",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname.endsWith("evil.test%3A8080%40attacker.test")).toBe(true);
  });
});

describe("MCP optional parameters", () => {
  test("OData options reach the query string of list tools", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new DataLakeAnalyticsClient({ fetch }));
    const list = tools.find((tool) => tool.name === "accounts_list");
    if (!list) {
      throw new Error("accounts_list tool missing");
    }
    const result = await list.handler({
      subscriptionId: SUBSCRIPTION,
      filter: "name eq 'adla'",
      top: 5,
      skip: 2,
      select: "name",
      orderby: "name desc",
      count: true,
    });
    expect(result.isError).toBeUndefined();
    const params = calls[0]?.url.searchParams;
    expect(params?.get("$filter")).toBe("name eq 'adla'");
    expect(params?.get("$top")).toBe("5");
    expect(params?.get("$skip")).toBe("2");
    expect(params?.get("$select")).toBe("name");
    expect(params?.get("$orderby")).toBe("name desc");
    expect(params?.get("$count")).toBe("true");
  });

  test("omitted optional parameters are absent from the query string", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const tools = createMcpTools(new DataLakeAnalyticsClient({ fetch }));
    const list = tools.find((tool) => tool.name === "storage_accounts_list_by_account");
    if (!list) {
      throw new Error("storage_accounts_list_by_account tool missing");
    }
    await list.handler({ subscriptionId: SUBSCRIPTION, resourceGroupName: GROUP, accountName: ACCOUNT });
    const params = calls[0]?.url.searchParams;
    expect(params?.has("$filter")).toBe(false);
    expect(params?.has("$top")).toBe(false);
    expect(params?.get("api-version")).toBe("2016-11-01");
  });
});

describe("MCP error responses", () => {
  test("upstream 4xx becomes an error result carrying the status", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new DataLakeAnalyticsClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("storage_accounts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      storageAccountName: "missing",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("non-retryable 500 surfaces as ApiError with the decoded body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "boom" }, 500));
    const client = new DataLakeAnalyticsClient({ fetch, maxRetries: 0, baseDelayMs: 1 });
    const error = await client.listFirewallRules(SUBSCRIPTION, GROUP, ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ message: "boom" });
    }
    expect(calls).toHaveLength(1);
  });

  test("empty success bodies resolve to undefined for void operations", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new DataLakeAnalyticsClient({ fetch });
    await expect(client.deleteDataLakeStoreAccount(SUBSCRIPTION, GROUP, ACCOUNT, "adls")).resolves.toBeUndefined();
    await expect(client.deleteFirewallRule(SUBSCRIPTION, GROUP, ACCOUNT, "rule")).resolves.toBeUndefined();
  });

  test("compute policy create rejects input without object identity", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "policy" }));
    const tools = createMcpTools(new DataLakeAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "compute_policies_create_or_update");
    if (!tool) {
      throw new Error("compute_policies_create_or_update tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      computePolicyName: "policy",
      body: {},
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("endpoint manifest", () => {
  test("every operation id is unique and every path starts at the ARM root", () => {
    const ids = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.path.startsWith("/"))).toBe(true);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(ids);
  });
});
