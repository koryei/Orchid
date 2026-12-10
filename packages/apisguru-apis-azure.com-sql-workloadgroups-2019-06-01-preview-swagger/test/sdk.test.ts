import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  WorkloadGroupsClient,
  createClient,
  type FetchLike,
  type WorkloadGroup,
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

function sorted(entries: readonly { method: string; path: string }[]): string[] {
  return entries.map((entry) => `${entry.method} ${entry.path}`).sort();
}

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "Default-SQL-SouthEastAsia";
const SERVER = "testsvr";
const DATABASE = "testdb";
const GROUP = "smallrc";

const COLLECTION_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}/databases/{databaseName}/workloadGroups";
const ITEM_TEMPLATE = `${COLLECTION_TEMPLATE}/{workloadGroupName}`;

const COLLECTION_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DATABASE}/workloadGroups`;
const ITEM_PATH = `${COLLECTION_PATH}/${GROUP}`;

const REF = {
  subscriptionId: SUBSCRIPTION,
  resourceGroupName: RESOURCE_GROUP,
  serverName: SERVER,
  databaseName: DATABASE,
  workloadGroupName: GROUP,
};

const SAMPLE_GROUP: WorkloadGroup = {
  id: `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER}/databases/${DATABASE}/workloadGroups/${GROUP}`,
  name: GROUP,
  type: "Microsoft.Sql/servers/databases/workloadGroups",
  properties: {
    importance: "normal",
    maxResourcePercent: 100,
    maxResourcePercentPerRequest: 3,
    minResourcePercent: 0,
    minResourcePercentPerRequest: 3,
    queryExecutionTimeout: 0,
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(sorted(SDK_ENDPOINTS)).toEqual(
      [
        `GET ${COLLECTION_TEMPLATE}`,
        `DELETE ${ITEM_TEMPLATE}`,
        `GET ${ITEM_TEMPLATE}`,
        `PUT ${ITEM_TEMPLATE}`,
      ].sort()
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("WorkloadGroupsClient", () => {
  test("listByDatabase targets the management host with api-version and decodes JSON", async () => {
    const payload = { value: [SAMPLE_GROUP], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new WorkloadGroupsClient({ fetch, token: "secret-token" });
    const result = await client.listByDatabase({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
    });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(COLLECTION_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-06-01-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("get fills every path parameter and encodes them", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_GROUP));
    const client = createClient({ fetch });
    const result = await client.get({ ...REF, workloadGroupName: "small rc" });
    expect(result).toEqual(SAMPLE_GROUP);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${COLLECTION_PATH}/small%20rc`);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdate sends a JSON PUT body and returns the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_GROUP, 201));
    const client = createClient({ fetch });
    const created = await client.createOrUpdate(REF, SAMPLE_GROUP);
    expect(created).toEqual(SAMPLE_GROUP);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(SAMPLE_GROUP);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(ITEM_PATH);
  });

  test("delete reports 202 accepted with Retry-After and 204 not found", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response("", { status: 202, headers: { "Retry-After": "30", Location: ITEM_PATH } })
        : new Response(null, { status: 204 })
    );
    const client = new WorkloadGroupsClient({ fetch });
    const accepted = await client.delete(REF);
    expect(accepted.status).toBe(202);
    expect(accepted.accepted).toBe(true);
    expect(accepted.notFound).toBe(false);
    expect(accepted.retryAfter).toBe("30");
    expect(calls[0]?.method).toBe("DELETE");

    const missing = await client.delete(REF);
    expect(missing.status).toBe(204);
    expect(missing.notFound).toBe(true);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const groups: WorkloadGroup[] = [SAMPLE_GROUP];
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: groups })
    );
    const client = new WorkloadGroupsClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listByDatabase({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
    });
    expect(result.value).toEqual(groups);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new WorkloadGroupsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.get(REF).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, missing parameters, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new WorkloadGroupsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.get({ ...REF, serverName: ".." })).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(traversal.get({ ...REF, databaseName: "" })).rejects.toThrow(
      "Missing path parameter: databaseName"
    );

    const malformed = new WorkloadGroupsClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.get(REF)).rejects.toThrow("Malformed JSON response");

    expect(() => new WorkloadGroupsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(sorted(MCP_TOOLS)).toEqual(sorted(SDK_ENDPOINTS));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_by_database handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [SAMPLE_GROUP] }));
    const tools = createMcpTools(new WorkloadGroupsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "workload_groups_list_by_database");
    if (!tool) {
      throw new Error("workload_groups_list_by_database tool missing");
    }
    const result = await tool.handler({
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER,
      databaseName: DATABASE,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [SAMPLE_GROUP] }));
  });

  test("get tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new WorkloadGroupsClient({ fetch }));
    const invalid = await server.callTool("workload_groups_get", { ...REF, workloadGroupName: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("workload_groups_get", REF);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_GROUP));
    const server = createMcpServer(new WorkloadGroupsClient({ fetch }));
    const result = await server.callTool("workload_groups_create_or_update", {
      ...REF,
      body: { properties: { importance: "high" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ properties: { importance: "high" } });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });

  test("delete tool surfaces the long-running-operation status", async () => {
    const { fetch } = mockFetch(
      () => new Response("", { status: 202, headers: { "Retry-After": "15" } })
    );
    const server = createMcpServer(new WorkloadGroupsClient({ fetch }));
    const result = await server.callTool("workload_groups_delete", REF);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      status: 202,
      accepted: true,
      notFound: false,
      retryAfter: "15",
    });
  });
});
