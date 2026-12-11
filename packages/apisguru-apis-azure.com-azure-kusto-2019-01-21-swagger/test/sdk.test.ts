import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KustoClient,
  SDK_ENDPOINTS,
  createClient,
  type Cluster,
  type DataConnection,
  type Database,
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

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "kustorptest";
const CLUSTER = "KustoClusterRPTest4";
const DATABASE = "KustoDatabase8";
const DATA_CONNECTION = "DataConnections8";
const CLUSTER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters/${CLUSTER}`;
const DATABASE_PATH = `${CLUSTER_PATH}/databases/${DATABASE}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once with a stable order", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(28);
    expect(new Set(keys).size).toBe(28);
    expect(keys.slice(0, 5)).toEqual([
      "GET /providers/Microsoft.Kusto/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters",
    ]);
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/start"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop"
    );
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KustoClient", () => {
  test("Clusters_List targets the management host with api-version and decodes JSON", async () => {
    const payload = {
      value: [{ id: CLUSTER_PATH, name: CLUSTER, location: "westus", sku: { name: "L8", tier: "Standard" } }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KustoClient({ fetch, token: "secret-token" });
    const result = await client.call("Clusters_List", { subscriptionId: SUBSCRIPTION });
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUBSCRIPTION}/providers/Microsoft.Kusto/clusters`);
    expect(url.searchParams.get("api-version")).toBe("2019-01-21");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("Clusters_CreateOrUpdate sends a JSON body and returns the created cluster", async () => {
    const body: Cluster = {
      location: "westus",
      sku: { name: "L8", tier: "Standard", capacity: 2 },
      properties: { trustedExternalTenants: [{ value: "tenant" }] },
    };
    const created = { ...body, id: CLUSTER_PATH, name: CLUSTER, type: "Microsoft.Kusto/clusters" };
    const { fetch, calls } = mockFetch(() => json(created, 201));
    const client = createClient({ fetch });
    const result = await client.call("Clusters_CreateOrUpdate", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      body,
    });
    expect(result).toEqual(created);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(CLUSTER_PATH);
  });

  test("database update and delete resolve to the right verb and path", async () => {
    const database: Database = { location: "westus", properties: { softDeletePeriod: "P1D" } };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(database) : new Response("", { status: 200 })
    );
    const client = createClient({ fetch });
    const scope = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: DATABASE,
    };
    await expect(client.call("Databases_Update", { ...scope, body: database })).resolves.toEqual(database);
    await expect(client.call("Databases_Delete", scope)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(DATABASE_PATH);
  });

  test("data connection CRUD keeps every path parameter encoded in place", async () => {
    const connection: DataConnection = { kind: "EventHub", properties: { consumerGroup: "testConsumerGroup1" } };
    const { fetch, calls } = mockFetch(() => json(connection));
    const client = createClient({ fetch });
    const scope = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: DATABASE,
      dataConnectionName: DATA_CONNECTION,
    };
    await client.call("DataConnections_Get", scope);
    await client.call("DataConnections_Update", { ...scope, body: connection });
    await client.call("DataConnections_CreateOrUpdate", { ...scope, body: connection });
    const expectedPath = `${DATABASE_PATH}/dataConnections/${DATA_CONNECTION}`;
    for (const call of calls) {
      expect(new URL(call.url).pathname).toBe(expectedPath);
    }
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT"]);
  });

  test("start and stop cluster post to the action sub-resources", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const client = createClient({ fetch });
    const scope = {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
    };
    await expect(client.call("Clusters_Start", scope)).resolves.toBeUndefined();
    await expect(client.call("Clusters_Stop", scope)).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${CLUSTER_PATH}/start`,
      `POST ${CLUSTER_PATH}/stop`,
    ]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const operations = { value: [{ name: "Microsoft.Kusto/clusters/read" }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(operations)
    );
    const client = new KustoClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.call("Operations_List")).resolves.toEqual(operations);
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new KustoClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.call("Clusters_List", { subscriptionId: SUBSCRIPTION }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON, CRLF headers and cross-origin base URLs", async () => {
    const traversal = new KustoClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      traversal.call("Clusters_Get", {
        subscriptionId: SUBSCRIPTION,
        resourceGroupName: RESOURCE_GROUP,
        clusterName: "..",
      })
    ).rejects.toThrow("Path traversal segment rejected");

    const malformed = new KustoClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.call("Operations_List")).rejects.toThrow("Malformed JSON response");

    const crlf = new KustoClient({ fetch: mockFetch(() => json({})).fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(crlf.call("Operations_List")).rejects.toThrow("Invalid CRLF sequence in header value");

    expect(() => new KustoClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects unknown operations and missing path parameters before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new KustoClient({ fetch });
    await expect(client.call("No_Such_Operation")).rejects.toThrow("Unknown operation");
    await expect(client.call("Clusters_Get", { subscriptionId: SUBSCRIPTION })).rejects.toThrow(
      "Missing path parameter"
    );
    expect(calls).toHaveLength(0);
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

  test("operations_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ value: [{ name: "Microsoft.Kusto/operations/read" }] }));
    const tools = createMcpTools(new KustoClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"Microsoft.Kusto/operations/read"}]}');
  });

  test("databases_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KustoClient({ fetch }));
    const invalid = await server.callTool("databases_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("databases_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: DATABASE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("data_connections_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ kind: "EventHub" }, 201));
    const server = createMcpServer(new KustoClient({ fetch }));
    const result = await server.callTool("data_connections_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: DATABASE,
      dataConnectionName: DATA_CONNECTION,
      body: { kind: "EventHub", properties: { consumerGroup: "testConsumerGroup1" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      kind: "EventHub",
      properties: { consumerGroup: "testConsumerGroup1" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(28);
  });

  test("clusters_start handler decodes the long running operation response", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 202 }));
    const server = createMcpServer(new KustoClient({ fetch }));
    const result = await server.callTool("clusters_start", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${CLUSTER_PATH}/start`);
  });
});
