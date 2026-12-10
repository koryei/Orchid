import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DscNodeCountsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type NodeCounts,
} from "../src/client";
import { MCP_TOOLS, NODE_COUNTS_RESPONSE_SCHEMA, createMcpServer, createMcpTools } from "../src/mcp";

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
const RESOURCE_GROUP = "rg-automation";
const ACCOUNT = "myAutomationAccount33";
const NODE_COUNTS_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/nodecounts`;

const STATUS_COUNTS: NodeCounts = {
  totalCount: 6,
  value: [
    { name: "Compliant", properties: { count: 10 } },
    { name: "Failed", properties: { count: 1 } },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Automation/automationAccounts/{automationAccountName}/nodecounts/{countType}`,
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("NodeCountInformation_Get");
  });
});

describe("DscNodeCountsClient", () => {
  test("getNodeCounts targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_COUNTS));
    const client = new DscNodeCountsClient({ fetch, token: "secret-token" });
    const result = await client.getNodeCounts({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      countType: "status",
    });
    expect(result).toEqual(STATUS_COUNTS);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${NODE_COUNTS_PATH}/status`);
    expect(url.searchParams.get("api-version")).toBe("2018-01-15");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getStatusCounts and getNodeConfigurationCounts hit the right countType segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalCount: 1, value: [] }));
    const client = createClient({ fetch });
    await client.getStatusCounts(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    await client.getNodeConfigurationCounts(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NODE_COUNTS_PATH}/status`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NODE_COUNTS_PATH}/nodeconfiguration`);
  });

  test("path segments are percent-encoded while the resource group pattern is preserved", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalCount: 0, value: [] }));
    const client = new DscNodeCountsClient({ fetch });
    await client.getNodeCounts({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: "rg with space",
      automationAccountName: ACCOUNT,
      countType: "status",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUBSCRIPTION}/resourceGroups/rg%20with%20space/providers/Microsoft.Automation/automationAccounts/${ACCOUNT}/nodecounts/status`
    );
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(STATUS_COUNTS)
    );
    const client = new DscNodeCountsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getStatusCounts(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).resolves.toEqual(STATUS_COUNTS);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ code: "ServiceUnavailable", message: "down" }, 503));
    const failing = new DscNodeCountsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.getStatusCounts(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable", message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new DscNodeCountsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getNodeCounts({
        subscriptionId: "..",
        resourceGroupName: RESOURCE_GROUP,
        automationAccountName: ACCOUNT,
        countType: "status",
      })
    ).rejects.toThrow("Path traversal segment rejected");

    await expect(
      traversal.getNodeCounts({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "",
        automationAccountName: ACCOUNT,
        countType: "status",
      })
    ).rejects.toThrow("Missing path parameter: resourceGroupName");

    const malformed = new DscNodeCountsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.getStatusCounts(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new DscNodeCountsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new DscNodeCountsClient({ headers: { "X-Bad": "a\r\nb" } }).buildUrl("/providers")
    ).not.toThrow();
  });

  test("aborts the request when the caller signal fires", async () => {
    const hanging: FetchLike = (_input, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      });
    const client = new DscNodeCountsClient({ fetch: hanging, maxRetries: 0, timeoutMs: 5_000 });
    const controller = new AbortController();
    const pending = client.getStatusCounts(SUBSCRIPTION, RESOURCE_GROUP, ACCOUNT, {
      signal: controller.signal,
    });
    controller.abort();
    const error = await pending.catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const covered = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    for (const key of sdkKeys) {
      expect(covered.has(key)).toBe(true);
    }
  });

  test("input schema enforces the CountType enum and resource group pattern", () => {
    const tool = MCP_TOOLS[0];
    if (!tool) {
      throw new Error("MCP tool missing");
    }
    const valid = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      countType: "status",
    };
    expect(tool.inputSchema.safeParse(valid).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...valid, countType: "unknown" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...valid, resourceGroupName: "bad name!" }).success).toBe(false);
  });

  test("node_count_information_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_COUNTS));
    const tools = createMcpTools(new DscNodeCountsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "node_count_information_get");
    if (!tool) {
      throw new Error("node_count_information_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      countType: "nodeconfiguration",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(STATUS_COUNTS);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NODE_COUNTS_PATH}/nodeconfiguration`);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Forbidden", message: "forbidden" }, 403));
    const server = createMcpServer(new DscNodeCountsClient({ fetch }));
    const invalid = await server.callTool("node_count_information_get", { subscriptionId: SUBSCRIPTION });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("node_count_information_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      countType: "status",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("status and configuration tools dispatch through the server and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(STATUS_COUNTS));
    const server = createMcpServer(new DscNodeCountsClient({ fetch }));
    const input = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      automationAccountName: ACCOUNT,
      countType: "status",
    };
    const status = await server.callTool("node_count_information_get_status", input);
    expect(status.isError).toBeUndefined();
    const configuration = await server.callTool("node_count_information_get_node_configuration", input);
    expect(configuration.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${NODE_COUNTS_PATH}/status`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${NODE_COUNTS_PATH}/nodeconfiguration`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
  });
});

describe("Response schema", () => {
  test("accepts the documented NodeCounts example payloads", () => {
    expect(NODE_COUNTS_RESPONSE_SCHEMA.safeParse(STATUS_COUNTS).success).toBe(true);
    expect(
      NODE_COUNTS_RESPONSE_SCHEMA.safeParse({
        totalCount: 16,
        value: [
          { name: "client.localhost", properties: { count: 24 } },
          { name: "server.localhost", properties: { count: 3 } },
        ],
      }).success
    ).toBe(true);
  });
});
