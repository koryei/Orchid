import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LogAnalyticsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type QueryResults,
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

const SUBSCRIPTION = "c512b59c-4005-40e2-b13d-ac29cfb46af4";
const RESOURCE_GROUP = "test-rg";
const WORKSPACE = "azure-insights";
const QUERY_PATH = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.OperationalInsights/workspaces/${WORKSPACE}/query`;

const RESULT: QueryResults = {
  tables: [
    {
      name: "PrimaryResult",
      columns: [
        { name: "Computer", type: "string" },
        { name: "count_", type: "long" },
      ],
      rows: [["ContosoSQLSrv1", "3"]],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${QUERY_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(WORKSPACE, "{workspaceName}")}`,
      `POST ${QUERY_PATH.replace(SUBSCRIPTION, "{subscriptionId}").replace(RESOURCE_GROUP, "{resourceGroupName}").replace(WORKSPACE, "{workspaceName}")}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LogAnalyticsClient", () => {
  test("queryGet sends the query and timespan as query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = new LogAnalyticsClient({ fetch, token: "secret-token" });
    const result = await client.queryGet(SUBSCRIPTION, RESOURCE_GROUP, WORKSPACE, {
      query: "Usage | take 10",
      timespan: "PT12H",
    });
    expect(result).toEqual(RESULT);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(QUERY_PATH);
    expect(url.searchParams.get("query")).toBe("Usage | take 10");
    expect(url.searchParams.get("timespan")).toBe("PT12H");
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("queryExecute posts the JSON body including cross-workspace ids", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = createClient({ fetch });
    const body = {
      query: "union * | where TimeGenerated > ago(1h) | summarize count() by Type, TenantId",
      timespan: "PT1H",
      workspaces: ["ws-1", "ws-2"],
    };
    await client.queryExecute(SUBSCRIPTION, RESOURCE_GROUP, WORKSPACE, body);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(body);
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(QUERY_PATH);
    expect(url.searchParams.get("query")).toBeNull();
    expect(url.searchParams.get("api-version")).toBe("2017-10-01");
  });

  test("query alias delegates to queryGet", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = new LogAnalyticsClient({ fetch });
    await expect(
      client.query(SUBSCRIPTION, RESOURCE_GROUP, WORKSPACE, { query: "Heartbeat" })
    ).resolves.toEqual(RESULT);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("query")).toBe("Heartbeat");
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests", message: "slow down" } }, 429, { "Retry-After": "0" }) : json(RESULT)
    );
    const client = new LogAnalyticsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.queryExecute(SUBSCRIPTION, RESOURCE_GROUP, WORKSPACE, { query: "Usage" })
    ).resolves.toEqual(RESULT);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ error: { code: "Unavailable", message: "down" } }, 503));
    const failing = new LogAnalyticsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .queryExecute(SUBSCRIPTION, RESOURCE_GROUP, WORKSPACE, { query: "Usage" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable", message: "down" } });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and unsupported base URLs", async () => {
    const traversal = new LogAnalyticsClient({ fetch: mockFetch(() => json(RESULT)).fetch });
    await expect(
      traversal.queryGet(SUBSCRIPTION, "..", WORKSPACE, { query: "Usage" })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new LogAnalyticsClient({ fetch: mockFetch(() => new Response("{not-json")).fetch, maxRetries: 0 });
    await expect(
      malformed.queryGet(SUBSCRIPTION, RESOURCE_GROUP, WORKSPACE, { query: "Usage" })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => new LogAnalyticsClient({ baseUrl: "ftp://example.test" }).buildUrl("/query")).toThrow(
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

  test("query_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const tools = createMcpTools(new LogAnalyticsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "query_get");
    if (!tool) {
      throw new Error("query_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE,
      query: "Usage | take 10",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(RESULT));
    expect(calls[0]?.method).toBe("GET");
  });

  test("query_execute validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden", message: "forbidden" } }, 403));
    const server = createMcpServer(new LogAnalyticsClient({ fetch }));
    const invalid = await server.callTool("query_execute", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE,
      query: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_execute", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      workspaceName: WORKSPACE,
      query: "Usage",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });

  test("unknown tools are reported as errors", async () => {
    const { fetch } = mockFetch(() => json(RESULT));
    const server = createMcpServer(new LogAnalyticsClient({ fetch }));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });
});
