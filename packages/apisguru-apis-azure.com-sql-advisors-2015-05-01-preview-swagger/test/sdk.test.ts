import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlAdvisorsClient,
  createClient,
  type Advisor,
  type FetchLike,
  type RecommendedAction,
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
const RESOURCE_GROUP = "rg1";
const SERVER = "sqlserver1";
const DATABASE = "db1";
const ADVISOR = "CreateIndex";
const ACTION = "IR_[CRM]_[DataPoints]_4821CD2F9510D98184BB";

const BASE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}`;
const DB_BASE = `${BASE}/databases/{databaseName}`;
const RESOLVED_BASE = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}`;
const RESOLVED_DB_BASE = `${RESOLVED_BASE}/databases/${DATABASE}`;

const advisorPayload: Advisor = {
  id: `${RESOLVED_BASE}/advisors/${ADVISOR}`,
  name: ADVISOR,
  type: "Microsoft.Sql/servers/advisors",
  properties: { advisorStatus: "GA", autoExecuteStatus: "Disabled" },
};

const actionPayload: RecommendedAction = {
  id: `${RESOLVED_DB_BASE}/advisors/${ADVISOR}/recommendedActions/${ACTION}`,
  name: ACTION,
  type: "Microsoft.Sql/servers/databases/advisors/recommendedActions",
  properties: { state: { currentValue: "Active" }, score: 1 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${BASE}/advisors`,
      `GET ${BASE}/advisors/{advisorName}`,
      `PATCH ${BASE}/advisors/{advisorName}`,
      `GET ${DB_BASE}/advisors`,
      `GET ${DB_BASE}/advisors/{advisorName}`,
      `PATCH ${DB_BASE}/advisors/{advisorName}`,
      `GET ${DB_BASE}/advisors/{advisorName}/recommendedActions`,
      `GET ${DB_BASE}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`,
      `PATCH ${DB_BASE}/advisors/{advisorName}/recommendedActions/{recommendedActionName}`,
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(9);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SqlAdvisorsClient", () => {
  test("listServerAdvisors targets the management host with api-version and auth", async () => {
    const { fetch, calls } = mockFetch(() => json([advisorPayload]));
    const client = new SqlAdvisorsClient({ fetch, token: "secret-token" });
    const result = await client.listServerAdvisors(SUBSCRIPTION, RESOURCE_GROUP, SERVER);
    expect(result).toEqual([advisorPayload]);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${RESOLVED_BASE}/advisors`);
    expect(url.searchParams.get("api-version")).toBe("2015-05-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getServerAdvisor interpolates every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(advisorPayload));
    const client = createClient({ fetch });
    const result = await client.getServerAdvisor(SUBSCRIPTION, RESOURCE_GROUP, SERVER, ADVISOR);
    expect(result).toEqual(advisorPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${RESOLVED_BASE}/advisors/${ADVISOR}`);
  });

  test("updateServerAdvisor sends a PATCH with a JSON body", async () => {
    const body: Advisor = { properties: { autoExecuteStatus: "Enabled" } };
    const { fetch, calls } = mockFetch(() => json(advisorPayload));
    const client = createClient({ fetch });
    const result = await client.updateServerAdvisor(SUBSCRIPTION, RESOURCE_GROUP, SERVER, ADVISOR, body);
    expect(result).toEqual(advisorPayload);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("database advisor list, get and update hit the database paths", async () => {
    const { fetch, calls } = mockFetch(() => json(advisorPayload));
    const client = createClient({ fetch });
    await client.listDatabaseAdvisors(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE);
    await client.getDatabaseAdvisor(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, ADVISOR);
    await client.updateDatabaseAdvisor(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, ADVISOR, {
      properties: { autoExecuteStatus: "Default" },
    });
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `GET ${RESOLVED_DB_BASE}/advisors`,
      `GET ${RESOLVED_DB_BASE}/advisors/${ADVISOR}`,
      `PATCH ${RESOLVED_DB_BASE}/advisors/${ADVISOR}`,
    ]);
  });

  test("recommended action list, get and update hit the action paths", async () => {
    const { fetch, calls } = mockFetch(() => json(actionPayload));
    const client = createClient({ fetch });
    await client.listDatabaseRecommendedActions(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, ADVISOR);
    await client.getDatabaseRecommendedAction(SUBSCRIPTION, RESOURCE_GROUP, SERVER, DATABASE, ADVISOR, ACTION);
    const updated = await client.updateDatabaseRecommendedAction(
      SUBSCRIPTION,
      RESOURCE_GROUP,
      SERVER,
      DATABASE,
      ADVISOR,
      ACTION,
      { properties: { state: { currentValue: "Pending" } } }
    );
    expect(updated).toEqual(actionPayload);
    const actionBase = `${RESOLVED_DB_BASE}/advisors/${ADVISOR}/recommendedActions`;
    const encodedAction = encodeURIComponent(ACTION);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `GET ${actionBase}`,
      `GET ${actionBase}/${encodedAction}`,
      `PATCH ${actionBase}/${encodedAction}`,
    ]);
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ properties: { state: { currentValue: "Pending" } } });
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([advisorPayload])
    );
    const client = new SqlAdvisorsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listServerAdvisors(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).resolves.toEqual([advisorPayload]);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlAdvisorsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing
      .getServerAdvisor(SUBSCRIPTION, RESOURCE_GROUP, SERVER, ADVISOR)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new SqlAdvisorsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getServerAdvisor(SUBSCRIPTION, "..", SERVER, ADVISOR)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new SqlAdvisorsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listServerAdvisors(SUBSCRIPTION, RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Malformed JSON response"
    );

    expect(() => new SqlAdvisorsClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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

  test("server_advisors_list_by_server handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([advisorPayload]));
    const tools = createMcpTools(new SqlAdvisorsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "server_advisors_list_by_server");
    if (!tool) {
      throw new Error("server_advisors_list_by_server tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([advisorPayload]));
  });

  test("database_advisors_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlAdvisorsClient({ fetch }));
    const invalid = await server.callTool("database_advisors_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      advisorName: ADVISOR,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("database_advisors_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      advisorName: ADVISOR,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("database_recommended_actions_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(actionPayload));
    const server = createMcpServer(new SqlAdvisorsClient({ fetch }));
    const result = await server.callTool("database_recommended_actions_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      advisorName: ADVISOR,
      recommendedActionName: ACTION,
      body: { properties: { state: { currentValue: "Pending" } } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { state: { currentValue: "Pending" } } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
