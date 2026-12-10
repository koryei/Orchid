import { describe, expect, test } from "bun:test";
import {
  ApiError,
  KustoManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type Cluster,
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
const EVENT_HUB = "kustoeventhubconnection1";
const CLUSTER_PATH = `/subscriptions/${SUBSCRIPTION}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Kusto/clusters`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /providers/Microsoft.Kusto/operations",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/clusters",
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/locations/{location}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/checkNameAvailability",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/addPrincipals",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubConnectionValidation",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/eventhubconnections/{eventHubConnectionName}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/listPrincipals",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/removePrincipals",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/skus",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/start",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("KustoManagementClient", () => {
  test("listOperations targets the management host with api-version and bearer auth", async () => {
    const payload = { value: [{ name: "Microsoft.Kusto/clusters/read" }], nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new KustoManagementClient({ fetch, token: "secret-token" });
    const result = await client.listOperations();
    expect(result).toEqual(payload);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Kusto/operations");
    expect(url.searchParams.get("api-version")).toBe("2018-09-07-preview");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("getCluster fills path parameters for nested scopes", async () => {
    const cluster: Cluster = { name: CLUSTER, location: "westus", sku: { name: "L8", tier: "Standard" } };
    const { fetch, calls } = mockFetch(() => json(cluster));
    const client = createClient({ fetch });
    const result = await client.getCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER);
    expect(result).toEqual(cluster);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${CLUSTER_PATH}/${CLUSTER}`);
    expect(url.searchParams.get("api-version")).toBe("2018-09-07-preview");
  });

  test("createOrUpdateCluster sends a PUT with a JSON body", async () => {
    const body: Cluster = { location: "westus", sku: { name: "L8", tier: "Standard", capacity: 2 } };
    const { fetch, calls } = mockFetch(() => json({ ...body, name: CLUSTER }, 201));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, body);
    expect(created.name).toBe(CLUSTER);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateDatabase uses PATCH and deleteDatabase resolves on 204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ name: DATABASE, properties: { softDeletePeriodInDays: 4 } })
        : new Response(null, { status: 204 })
    );
    const client = createClient({ fetch });
    const updated = await client.updateDatabase(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, DATABASE, {
      properties: { softDeletePeriodInDays: 4 },
    });
    expect(updated.name).toBe(DATABASE);
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/${CLUSTER}/databases/${DATABASE}`
    );

    await expect(
      client.deleteDatabase(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER, DATABASE)
    ).resolves.toBeUndefined();
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("startCluster and stopCluster post to lifecycle actions", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = createClient({ fetch });
    await client.startCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER);
    await client.stopCluster(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER);
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      `POST ${CLUSTER_PATH}/${CLUSTER}/start`,
      `POST ${CLUSTER_PATH}/${CLUSTER}/stop`,
    ]);
  });

  test("retries 429 honouring Retry-After, then surfaces ApiError when 503 persists", async () => {
    const databases = { value: [{ name: DATABASE }] };
    const flaky = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(databases)
    );
    const client = new KustoManagementClient({ fetch: flaky.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDatabases(SUBSCRIPTION, RESOURCE_GROUP, CLUSTER)).resolves.toEqual(
      databases
    );
    expect(flaky.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new KustoManagementClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await failing.listClusters(SUBSCRIPTION).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("rejects path traversal, malformed JSON and cross-origin base URLs", async () => {
    const traversal = new KustoManagementClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(traversal.getCluster(SUBSCRIPTION, RESOURCE_GROUP, "../secrets")).rejects.toThrow(
      "Path traversal segment rejected"
    );

    const malformed = new KustoManagementClient({
      fetch: mockFetch(() => new Response("{not-json")).fetch,
      maxRetries: 0,
    });
    await expect(malformed.listOperations()).rejects.toThrow("Malformed JSON response");

    expect(() =>
      new KustoManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/providers")
    ).toThrow("Unsupported protocol");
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
    const { fetch } = mockFetch(() => json({ value: [{ name: "op" }] }));
    const tools = createMcpTools(new KustoManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"value":[{"name":"op"}]}');
  });

  test("clusters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new KustoManagementClient({ fetch }));
    const invalid = await server.callTool("clusters_get", {
      subscriptionId: "",
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("event_hub_connections_create_or_update forwards the parsed body and unknown tools fail", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: EVENT_HUB }));
    const server = createMcpServer(new KustoManagementClient({ fetch }));
    const result = await server.callTool("event_hub_connections_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: DATABASE,
      eventHubConnectionName: EVENT_HUB,
      body: { properties: { eventHubResourceId: "hub-id", consumerGroup: "group" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/${CLUSTER}/databases/${DATABASE}/eventhubconnections/${EVENT_HUB}`
    );
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { eventHubResourceId: "hub-id", consumerGroup: "group" },
    });

    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(27);
  });

  test("databases_add_principals posts the principal list", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ value: [{ name: "Some User", role: "Admin", type: "User" }] })
    );
    const server = createMcpServer(new KustoManagementClient({ fetch }));
    const result = await server.callTool("databases_add_principals", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      clusterName: CLUSTER,
      databaseName: DATABASE,
      body: { value: [{ name: "Some User", role: "Admin", type: "User" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `${CLUSTER_PATH}/${CLUSTER}/databases/${DATABASE}/addPrincipals`
    );
  });
});
