import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DataLakeAnalyticsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type StorageContainer,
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

const SUBSCRIPTION = "34adfa4f-cedf-4dc0-ba29-b6d1a69ab345";
const GROUP = "contosorg";
const ACCOUNT = "contosoadla";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(SDK_ENDPOINTS.filter((entry) => entry.operationId === "Accounts_Get")).toHaveLength(1);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).slice(0, 2)).toEqual([
      "GET /providers/Microsoft.DataLakeAnalytics/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.DataLakeAnalytics/accounts",
    ]);
  });
});

describe("DataLakeAnalyticsClient", () => {
  test("listOperations targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [{ name: "Microsoft.DataLakeAnalytics/operations/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new DataLakeAnalyticsClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DataLakeAnalytics/operations");
    expect(url.searchParams.get("api-version")).toBe("2016-11-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listAccounts forwards $filter, $top, $skip, $select, $orderby and $count", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.listAccounts(SUBSCRIPTION, {
      filter: "name eq 'adla'",
      top: 10,
      skip: 5,
      select: "name",
      orderby: "name desc",
      count: true,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DataLakeAnalytics/accounts`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'adla'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("$select")).toBe("name");
    expect(url.searchParams.get("$orderby")).toBe("name desc");
    expect(url.searchParams.get("$count")).toBe("true");
    expect(url.searchParams.get("api-version")).toBe("2016-11-01");
  });

  test("getCapability and checkNameAvailability build location paths and send a JSON body", async () => {
    const capability = { accountCount: 100, maxAccountCount: 150, migrationState: false };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(capability) : json({ nameAvailable: false, reason: "AlreadyExists" })
    );
    const client = new DataLakeAnalyticsClient({ fetch });
    await expect(client.getCapability(SUBSCRIPTION, "EastUS2")).resolves.toEqual(capability);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DataLakeAnalytics/locations/EastUS2/capability`
    );

    const availability = await client.checkNameAvailability(SUBSCRIPTION, "EastUS2", {
      name: "abc",
      type: "Microsoft.DataLakeAnalytics/accounts",
    });
    expect(availability.reason).toBe("AlreadyExists");
    expect(calls[1]?.method).toBe("POST");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      name: "abc",
      type: "Microsoft.DataLakeAnalytics/accounts",
    });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/providers/Microsoft.DataLakeAnalytics/locations/EastUS2/checkNameAvailability`
    );
  });

  test("getAccount resolves the resource-group account path and createAccount sends the body", async () => {
    const account = { name: ACCOUNT, location: "eastus2", properties: { state: "Active" } };
    const { fetch, calls } = mockFetch(() => json(account));
    const client = new DataLakeAnalyticsClient({ fetch });
    const fetched = await client.getAccount(SUBSCRIPTION, GROUP, ACCOUNT);
    expect(fetched).toEqual(account);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DataLakeAnalytics/accounts/${ACCOUNT}`
    );

    const body = {
      location: "eastus2",
      properties: { defaultDataLakeStoreAccount: "adls", dataLakeStoreAccounts: [{ name: "adls" }] },
    };
    await client.createAccount(SUBSCRIPTION, GROUP, ACCOUNT, body);
    expect(calls[1]?.method).toBe("PUT");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(body);
  });

  test("deleteAccount and deleteComputePolicy resolve on empty success responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = createClient({ fetch });
    await expect(client.deleteAccount(SUBSCRIPTION, GROUP, ACCOUNT)).resolves.toBeUndefined();
    await expect(
      client.deleteComputePolicy(SUBSCRIPTION, GROUP, ACCOUNT, "test_policy")
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DataLakeAnalytics/accounts/${ACCOUNT}/computePolicies/test_policy`
    );
  });

  test("storage container helpers hit the nested container paths", async () => {
    const container: StorageContainer = {
      name: "test_storage",
      properties: { lastModifiedTime: "2017-04-14T13:21:56.6819037-07:00" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 4 ? json({ value: [{ accessToken: "sas-token" }] }) : json(container)
    );
    const client = new DataLakeAnalyticsClient({ fetch });
    await client.getStorageContainer(SUBSCRIPTION, GROUP, ACCOUNT, "test_storage", "test_container");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/${GROUP}/providers/Microsoft.DataLakeAnalytics/accounts/${ACCOUNT}/storageAccounts/test_storage/containers/test_container`
    );

    await client.listStorageContainers(SUBSCRIPTION, GROUP, ACCOUNT, "test_storage");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/storageAccounts/test_storage/containers")).toBe(true);

    await client.addStorageAccount(SUBSCRIPTION, GROUP, ACCOUNT, "test_storage", {
      properties: { accessKey: "key" },
    });
    expect(calls[2]?.method).toBe("PUT");

    const tokens = await client.listSasTokens(SUBSCRIPTION, GROUP, ACCOUNT, "test_storage", "test_container");
    expect(tokens.value?.[0]?.accessToken).toBe("sas-token");
    expect(calls[3]?.method).toBe("POST");
    expect(new URL(calls[3]?.url ?? "").pathname.endsWith("/containers/test_container/listSasTokens")).toBe(true);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const accounts = { value: [{ name: ACCOUNT }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(accounts)
    );
    const client = new DataLakeAnalyticsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAccounts(SUBSCRIPTION)).resolves.toEqual(accounts);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DataLakeAnalyticsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listAccounts(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DataLakeAnalyticsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getAccount(SUBSCRIPTION, "..", ACCOUNT)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new DataLakeAnalyticsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() => new DataLakeAnalyticsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new DataLakeAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"op\"}]}");
  });

  test("accounts_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new DataLakeAnalyticsClient({ fetch }));
    const invalid = await server.callTool("accounts_get", { subscriptionId: "", resourceGroupName: GROUP });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("accounts_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("firewall_rules_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "test_rule" }));
    const server = createMcpServer(new DataLakeAnalyticsClient({ fetch }));
    const result = await server.callTool("firewall_rules_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: GROUP,
      accountName: ACCOUNT,
      firewallRuleName: "test_rule",
      body: { properties: { startIpAddress: "1.1.1.1", endIpAddress: "2.2.2.2" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { startIpAddress: "1.1.1.1", endIpAddress: "2.2.2.2" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
