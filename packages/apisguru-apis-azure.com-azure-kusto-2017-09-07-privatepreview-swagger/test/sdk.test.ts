import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type Cluster,
  type ClusterListResult,
  type Database,
  type EventHubConnection,
  type FetchLike,
  type OperationListResult,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const CLUSTER_PAYLOAD: Cluster = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Kusto/clusters/cluster1",
  location: "westus",
  name: "cluster1",
  properties: { provisioningState: "Succeeded", uri: "https://cluster1.westus.kusto.windows.net" },
  sku: { capacity: 2, name: "L8", tier: "Standard" },
  type: "Microsoft.Kusto/clusters",
};

const CLUSTER_PATH = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  clusterName: "cluster1",
};

const DATABASE_PATH = { ...CLUSTER_PATH, databaseName: "db1" };

describe("SDK endpoint manifest", () => {
  test("covers all 27 OpenAPI operations exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(SDK_ENDPOINTS).toHaveLength(27);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /providers/Microsoft.Kusto/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubConnectionValidation"
    );
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload: OperationListResult = { value: [{ name: "Microsoft.Kusto/clusters/read" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Kusto/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-09-07-privatepreview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("clustersList interpolates and encodes the subscription id", async () => {
    const payload: ClusterListResult = { value: [CLUSTER_PAYLOAD] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.clustersList("sub id");
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/subscriptions/sub%20id/providers/Microsoft.Kusto/clusters");
    expect(url.searchParams.get("api-version")).toBe("2017-09-07-privatepreview");
  });

  test("clustersGet sends the bearer token and resolves cluster path params", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_PAYLOAD));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.clustersGet(CLUSTER_PATH);
    expect(result).toEqual(CLUSTER_PAYLOAD);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Kusto/clusters/cluster1"
    );
  });

  test("clustersCreateOrUpdate issues PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTER_PAYLOAD, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersCreateOrUpdate(CLUSTER_PATH, CLUSTER_PAYLOAD);
    expect(result.sku.name).toBe("L8");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(CLUSTER_PAYLOAD);
  });

  test("clustersUpdate issues PATCH and merges the update payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ ...CLUSTER_PAYLOAD, tags: { env: "test" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersUpdate(CLUSTER_PATH, { tags: { env: "test" } });
    expect(result.tags).toEqual({ env: "test" });
    expect(calls[0]?.method).toBe("PATCH");
  });

  test("clustersDelete issues DELETE and tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersDelete(CLUSTER_PATH);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("databasesGet and databasesCreateOrUpdate target the database path", async () => {
    const database: Database = {
      id: "db-id",
      location: "westus",
      name: "db1",
      properties: { softDeletePeriodInDays: 1 },
    };
    const { fetch, calls } = mockFetch(() => json(database));
    const client = new OrchidClient({ fetch });
    await client.databasesGet(DATABASE_PATH);
    await client.databasesCreateOrUpdate(DATABASE_PATH, database);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Kusto/clusters/cluster1/databases/db1"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[1]?.method).toBe("PUT");
  });

  test("databasesCheckNameAvailability posts the check request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "db1", nameAvailable: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.databasesCheckNameAvailability(CLUSTER_PATH, {
      name: "db1",
      type: "Microsoft.Kusto/clusters/databases",
    });
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.Kusto/clusters/cluster1/checkNameAvailability"
    );
  });

  test("eventHubConnectionsCreateOrUpdate puts the connection and clustersStart posts", async () => {
    const connection: EventHubConnection = {
      location: "westus",
      name: "eh1",
      properties: { consumerGroup: "cg", eventHubResourceId: "/eh" },
    };
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(connection, 201) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.eventHubConnectionsCreateOrUpdate(
      { ...DATABASE_PATH, eventHubConnectionName: "eh1" },
      connection
    );
    expect(created.properties?.consumerGroup).toBe("cg");
    const started = await client.clustersStart(CLUSTER_PATH);
    expect(started).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/clusters/cluster1/start")).toBe(true);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTER_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clustersGet(CLUSTER_PATH)).resolves.toEqual(CLUSTER_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "400", message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.operationsList()).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("Unsupported protocol");
    expect(() => client.resolvePath("/clusters/{clusterName}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(27);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(27);
    expect(keys).toContain("GET /providers/Microsoft.Kusto/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload: OperationListResult = { value: [{ name: "Microsoft.Kusto/clusters/write" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("clusters_get validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "401", message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("clusters_get", { subscriptionId: "s" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("clusters_get", CLUSTER_PATH);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("clusters_list returns serialized data and unknown tools error", async () => {
    const payload: ClusterListResult = { value: [CLUSTER_PAYLOAD] };
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(payload)).fetch }));
    const ok = await server.callTool("clusters_list", { subscriptionId: "sub-1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(payload));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });

  test("databases_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "databases_delete");
    if (!tool) {
      throw new Error("databases_delete tool missing");
    }
    const result = await tool.handler(DATABASE_PATH);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("clusters_create_or_update rejects a body missing the required sku", async () => {
    const tools = createMcpTools(new OrchidClient());
    const tool = tools.find((entry) => entry.name === "clusters_create_or_update");
    if (!tool) {
      throw new Error("clusters_create_or_update tool missing");
    }
    const result = await tool.handler({ ...CLUSTER_PATH, body: { location: "westus" } });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Invalid input");
  });
});
