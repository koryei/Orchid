import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlAdvisorsClient,
  createClient,
  type Advisor,
  type FetchLike,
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

const SUBSCRIPTION = "00000000-1111-2222-3333-444444444444";
const RESOURCE_GROUP = "workloadinsight-demos";
const SERVER = "misosisvr";
const DATABASE = "IndexAdvisor_test_3";
const ADVISOR = "CreateIndex";
const SERVER_ROOT = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}`;
const DATABASE_ROOT = `${SERVER_ROOT}/databases/${DATABASE}`;

const advisorPayload: Advisor = {
  id: `${SERVER_ROOT}/advisors/${ADVISOR}`,
  name: ADVISOR,
  type: "Microsoft.Sql/servers/advisors",
  properties: { advisorStatus: "GA", autoExecuteValue: "Disabled" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/advisors/{advisorName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/advisors/{advisorName}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("SqlAdvisorsClient", () => {
  test("listServerAdvisors targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [advisorPayload] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new SqlAdvisorsClient({ fetch, subscriptionId: SUBSCRIPTION, token: "secret-token" });
    const result = await client.listServerAdvisors(RESOURCE_GROUP, SERVER);
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`${SERVER_ROOT}/advisors`);
    expect(url.searchParams.get("api-version")).toBe("2014-04-01");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getServerAdvisor expands every path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(advisorPayload));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const advisor = await client.getServerAdvisor(RESOURCE_GROUP, SERVER, ADVISOR);
    expect(advisor).toEqual(advisorPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_ROOT}/advisors/${ADVISOR}`);
  });

  test("updateServerAdvisor sends a PATCH with a JSON body", async () => {
    const body: Advisor = { properties: { autoExecuteValue: "Enabled" } };
    const { fetch, calls } = mockFetch(() => json(body));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.updateServerAdvisor(RESOURCE_GROUP, SERVER, ADVISOR, body);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("createOrUpdateServerAdvisor sends a PUT", async () => {
    const { fetch, calls } = mockFetch(() => json(advisorPayload));
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    const advisor = await client.createOrUpdateServerAdvisor(RESOURCE_GROUP, SERVER, ADVISOR, advisorPayload);
    expect(advisor).toEqual(advisorPayload);
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_ROOT}/advisors/${ADVISOR}`);
  });

  test("database advisor calls target the database scope", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: [advisorPayload] }) : json(advisorPayload)
    );
    const client = createClient({ fetch, subscriptionId: SUBSCRIPTION });
    await client.listDatabaseAdvisors(RESOURCE_GROUP, SERVER, DATABASE);
    await client.getDatabaseAdvisor(RESOURCE_GROUP, SERVER, DATABASE, ADVISOR);
    await client.createOrUpdateDatabaseAdvisor(RESOURCE_GROUP, SERVER, DATABASE, ADVISOR, advisorPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_ROOT}/advisors`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`${DATABASE_ROOT}/advisors/${ADVISOR}`);
    expect(calls[2]?.method).toBe("PUT");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`${DATABASE_ROOT}/advisors/${ADVISOR}`);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new SqlAdvisorsClient({
      fetch: flaky.fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    await expect(client.listServerAdvisors(RESOURCE_GROUP, SERVER)).resolves.toEqual({ value: [] });
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new SqlAdvisorsClient({
      fetch: down.fetch,
      subscriptionId: SUBSCRIPTION,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listServerAdvisors(RESOURCE_GROUP, SERVER).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, missing subscription and bad protocols", async () => {
    const traversal = createClient({
      fetch: mockFetch(() => json({})).fetch,
      subscriptionId: SUBSCRIPTION,
    });
    await expect(traversal.getServerAdvisor(RESOURCE_GROUP, "../secrets", ADVISOR)).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      subscriptionId: SUBSCRIPTION,
      maxRetries: 0,
    });
    await expect(malformed.listServerAdvisors(RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Malformed JSON response"
    );

    const missing = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(missing.listServerAdvisors(RESOURCE_GROUP, SERVER)).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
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
    const { fetch, calls } = mockFetch(() => json({ value: [advisorPayload] }));
    const tools = createMcpTools(new SqlAdvisorsClient({ fetch, subscriptionId: SUBSCRIPTION }));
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
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [advisorPayload] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVER_ROOT}/advisors`);
  });

  test("server_advisors_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlAdvisorsClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const invalid = await server.callTool("server_advisors_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: "",
      advisorName: ADVISOR,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("server_advisors_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      advisorName: ADVISOR,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("database_advisors_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(advisorPayload));
    const server = createMcpServer(new SqlAdvisorsClient({ fetch, subscriptionId: SUBSCRIPTION }));
    const result = await server.callTool("database_advisors_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      advisorName: ADVISOR,
      body: advisorPayload,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(advisorPayload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${DATABASE_ROOT}/advisors/${ADVISOR}`);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
