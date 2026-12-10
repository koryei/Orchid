import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SqlDataWarehouseUserActivitiesClient,
  createClient,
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
const RESOURCE_GROUP = "Default-SQL-SouthEastAsia";
const SERVER = "testsvr";
const DATABASE = "testdb";

const ACTIVITY_PATH =
  `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/` +
  `${SERVER}/databases/${DATABASE}/dataWarehouseUserActivities/current`;

const ACTIVITY_BODY = {
  id: `subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DATABASE}/dataWarehouseUserActivities/current`,
  name: "current",
  type: "Microsoft.Sql/servers/databases/dataWarehouseUserActivities",
  properties: { activeQueriesCount: 0 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/dataWarehouseUserActivities/{dataWarehouseUserActivityName}`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SqlDataWarehouseUserActivitiesClient", () => {
  test("getUserActivities targets the management host with api-version and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTIVITY_BODY));
    const client = new SqlDataWarehouseUserActivitiesClient({ fetch, token: "secret-token" });
    const result = await client.getUserActivities({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      dataWarehouseUserActivityName: "current",
    });

    expect(result).toEqual(ACTIVITY_BODY);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(ACTIVITY_PATH);
    expect(url.searchParams.get("api-version")).toBe("2017-03-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(ACTIVITY_BODY)
    );
    const client = new SqlDataWarehouseUserActivitiesClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.getUserActivities({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      dataWarehouseUserActivityName: "current",
    });
    expect(result.properties?.activeQueriesCount).toBe(0);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError when 503 persists", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SqlDataWarehouseUserActivitiesClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .getUserActivities({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        serverName: SERVER,
        databaseName: DATABASE,
        dataWarehouseUserActivityName: "current",
      })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and bad base URLs", async () => {
    const traversal = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.getUserActivities({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: "..",
        serverName: SERVER,
        databaseName: DATABASE,
        dataWarehouseUserActivityName: "current",
      })
    ).rejects.toThrow("Path traversal segment rejected");

    const missing = createClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      missing.getUserActivities({
        subscriptionId: "",
        resourceGroupName: RESOURCE_GROUP,
        serverName: SERVER,
        databaseName: DATABASE,
        dataWarehouseUserActivityName: "current",
      })
    ).rejects.toThrow("Missing path parameter: subscriptionId");

    const malformed = createClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(
      malformed.getUserActivities({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        serverName: SERVER,
        databaseName: DATABASE,
        dataWarehouseUserActivityName: "current",
      })
    ).rejects.toThrow("Malformed JSON response");

    expect(() => createClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      createClient({ baseUrl: "https://management.azure.com" }).buildUrl("//evil.test/providers")
    ).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects header values containing CRLF sequences", async () => {
    const client = createClient({ fetch: mockFetch(() => json({})).fetch, token: "bad\r\nX-Injected: 1" });
    await expect(
      client.getUserActivities({
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        serverName: SERVER,
        databaseName: DATABASE,
        dataWarehouseUserActivityName: "current",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("handler executes the SDK call and forwards path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(ACTIVITY_BODY));
    const tools = createMcpTools(new SqlDataWarehouseUserActivitiesClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "data_warehouse_user_activities_get");
    if (!tool) {
      throw new Error("data_warehouse_user_activities_get tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      dataWarehouseUserActivityName: "current",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(ACTIVITY_BODY));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ACTIVITY_PATH);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SqlDataWarehouseUserActivitiesClient({ fetch }));
    const invalid = await server.callTool("data_warehouse_user_activities_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      dataWarehouseUserActivityName: "current",
    });
    expect(invalid.isError).toBe(true);

    const failure = await server.callTool("data_warehouse_user_activities_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
      dataWarehouseUserActivityName: "current",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
