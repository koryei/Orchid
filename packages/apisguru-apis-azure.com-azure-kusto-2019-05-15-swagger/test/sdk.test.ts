import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  API_VERSION,
  CLUSTERS,
  CLUSTER_BODY,
  CLUSTER_PARAMS,
  CLUSTER_PATH,
  DATA_CONNECTIONS,
  DATA_CONNECTION_NAME,
  DATA_CONNECTION_PARAMS,
  DATA_CONNECTION_PATH,
  DATA_CONNECTION_VALIDATION,
  DATABASES,
  DATABASE_PARAMS,
  DATABASE_PATH,
  GROUP_CLUSTERS_PATH,
  LOCATION,
  NAME_AVAILABILITY,
  OPERATIONS,
  PRINCIPALS,
  RESOURCE_SKUS,
  RG,
  SKU_DESCRIPTIONS,
  SUB_CLUSTERS_PATH,
  SUB_ID,
  SUB_SKUS_PATH,
  UPDATE_BODY,
} from "./fixtures";

interface Recorded {
  url: URL;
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
      url,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.size).toBe(28);
    const ids = new Set(SDK_ENDPOINTS.map((entry) => entry.operationId));
    expect(ids.size).toBe(28);
    for (const operationId of [
      "Operations_List",
      "Clusters_List",
      "Clusters_CheckNameAvailability",
      "Clusters_ListSkus",
      "Clusters_ListByResourceGroup",
      "Clusters_Delete",
      "Clusters_Get",
      "Clusters_Update",
      "Clusters_CreateOrUpdate",
      "Databases_CheckNameAvailability",
      "Databases_ListByCluster",
      "Databases_Delete",
      "Databases_Get",
      "Databases_Update",
      "Databases_CreateOrUpdate",
      "Databases_AddPrincipals",
      "DataConnections_CheckNameAvailability",
      "DataConnections_dataConnectionValidation",
      "DataConnections_ListByDatabase",
      "DataConnections_Delete",
      "DataConnections_Get",
      "DataConnections_Update",
      "DataConnections_CreateOrUpdate",
      "Databases_ListPrincipals",
      "Databases_RemovePrincipals",
      "Clusters_ListSkusByResource",
      "Clusters_Start",
      "Clusters_Stop",
    ]) {
      expect(ids.has(operationId)).toBe(true);
    }
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the provider operations route", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = createClient({ fetch, accessToken: "token-123" });
    const result = await client.operationsList();
    expect(result.value?.[0]?.name).toBe("Microsoft.Kusto/clusters/read");
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Kusto/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("subscription scoped listings hit the clusters and skus paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === SUB_SKUS_PATH ? json(SKU_DESCRIPTIONS) : json(CLUSTERS)
    );
    const client = new OrchidClient({ fetch });
    const clusters = await client.clustersList(SUB_ID);
    const skus = await client.clustersListSkus(SUB_ID);
    expect(clusters.value).toHaveLength(1);
    expect(skus.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([SUB_CLUSTERS_PATH, SUB_SKUS_PATH]);
  });

  test("clustersCheckNameAvailability posts the body to the location route", async () => {
    const { fetch, calls } = mockFetch(() => json(NAME_AVAILABILITY));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersCheckNameAvailability(SUB_ID, LOCATION, {
      name: "kuskusprod",
      type: "Microsoft.Kusto/clusters",
    });
    expect(result.nameAvailable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.Kusto/locations/${encodeURIComponent(LOCATION)}/checkNameAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "kuskusprod",
      type: "Microsoft.Kusto/clusters",
    });
  });

  test("clustersListByResourceGroup interpolates the resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CLUSTERS));
    const client = new OrchidClient({ fetch });
    const result = await client.clustersListByResourceGroup({ subscriptionId: SUB_ID, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe("kustoclusterrptest4");
    expect(calls[0]?.url.pathname).toBe(GROUP_CLUSTERS_PATH);
  });

  test("cluster CRUD shares the cluster path with distinct methods", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTERS.value?.[0] ?? {})
    );
    const client = new OrchidClient({ fetch, baseUrl: "https://management.azure.com/" });
    const details = await client.clustersGet(CLUSTER_PARAMS);
    expect(details.sku.name).toBe("Standard_L8s");
    await client.clustersUpdate(CLUSTER_PARAMS, UPDATE_BODY);
    await client.clustersCreateOrUpdate(CLUSTER_PARAMS, CLUSTER_BODY);
    const deleted = await client.clustersDelete(CLUSTER_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PATCH", "PUT", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      CLUSTER_PATH,
      CLUSTER_PATH,
      CLUSTER_PATH,
      CLUSTER_PATH,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual(UPDATE_BODY);
  });

  test("cluster skus, start and stop target their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/skus") ? json(RESOURCE_SKUS) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const skus = await client.clustersListSkusByResource(CLUSTER_PARAMS);
    await client.clustersStart(CLUSTER_PARAMS);
    await client.clustersStop(CLUSTER_PARAMS);
    expect(skus.value?.[0]?.resourceType).toBe("clusters");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CLUSTER_PATH}/skus`,
      `${CLUSTER_PATH}/start`,
      `${CLUSTER_PATH}/stop`,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "POST"]);
  });

  test("database routes interpolate the database name", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("/databases")) return json(DATABASES);
      return json(DATABASES.value?.[0] ?? {});
    });
    const client = new OrchidClient({ fetch });
    const list = await client.databasesListByCluster(CLUSTER_PARAMS);
    expect(list.value).toHaveLength(1);
    await client.databasesGet(DATABASE_PARAMS);
    await client.databasesCreateOrUpdate(DATABASE_PARAMS, { location: "westus" });
    await client.databasesUpdate(DATABASE_PARAMS, { properties: { softDeletePeriod: "P2D" } });
    await client.databasesDelete(DATABASE_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CLUSTER_PATH}/databases`,
      DATABASE_PATH,
      DATABASE_PATH,
      DATABASE_PATH,
      DATABASE_PATH,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "PATCH", "DELETE"]);
  });

  test("database principals and data connection routes work", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.endsWith("/dataConnections")) return json(DATA_CONNECTIONS);
      if (path.endsWith("/dataConnectionValidation")) return json(DATA_CONNECTION_VALIDATION);
      if (path.endsWith("/checkNameAvailability")) return json(NAME_AVAILABILITY);
      return json(PRINCIPALS);
    });
    const client = new OrchidClient({ fetch });
    await client.databasesAddPrincipals(DATABASE_PARAMS, { value: [{ name: "Some User" }] });
    const principals = await client.databasesListPrincipals(DATABASE_PARAMS);
    expect(principals.value).toHaveLength(2);
    await client.databasesRemovePrincipals(DATABASE_PARAMS, { value: [] });
    const connections = await client.dataConnectionsListByDatabase(DATABASE_PARAMS);
    expect(connections.value).toHaveLength(1);
    const validation = await client.dataConnectionValidation(DATABASE_PARAMS, {
      dataConnectionName: DATA_CONNECTION_NAME,
    });
    expect(validation.value?.[0]?.errorMessage).toBe("event hub namespace does not exist");
    await client.dataConnectionsCheckNameAvailability(DATABASE_PARAMS, { name: DATA_CONNECTION_NAME });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${DATABASE_PATH}/addPrincipals`,
      `${DATABASE_PATH}/listPrincipals`,
      `${DATABASE_PATH}/removePrincipals`,
      `${DATABASE_PATH}/dataConnections`,
      `${DATABASE_PATH}/dataConnectionValidation`,
      `${DATABASE_PATH}/checkNameAvailability`,
    ]);
  });

  test("data connection CRUD uses the data connection path", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 202 }) : json({ kind: "EventHub" })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.dataConnectionsCreateOrUpdate(DATA_CONNECTION_PARAMS, { kind: "EventHub" });
    expect(created.kind).toBe("EventHub");
    await client.dataConnectionsGet(DATA_CONNECTION_PARAMS);
    await client.dataConnectionsUpdate(DATA_CONNECTION_PARAMS, { kind: "EventHub" });
    await client.dataConnectionsDelete(DATA_CONNECTION_PARAMS);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      DATA_CONNECTION_PATH,
      DATA_CONNECTION_PATH,
      DATA_CONNECTION_PATH,
      DATA_CONNECTION_PATH,
    ]);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "PATCH", "DELETE"]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429", message: "slow down" }, 429, { "Retry-After": "0" }) : json(CLUSTERS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.clustersList(SUB_ID)).resolves.toEqual(CLUSTERS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "503", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.clustersList(SUB_ID).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "503", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.clustersGet(CLUSTER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.clustersList(SUB_ID)).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing params and non-http base URLs", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Kusto", {
        subscriptionId: "../other",
      })
    ).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("Missing required path parameter");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/clusters")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(CLUSTERS));
    const injected = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nb" } });
    await expect(injected.clustersList(SUB_ID)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("clusters_list and operations_list handlers execute the SDK calls", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === SUB_CLUSTERS_PATH ? json(CLUSTERS) : json(OPERATIONS)
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const listTool = tools.find((entry) => entry.name === "clusters_list");
    const operationsTool = tools.find((entry) => entry.name === "operations_list");
    if (!listTool || !operationsTool) {
      throw new Error("expected MCP tools are missing");
    }
    const listed = await listTool.handler({ subscriptionId: SUB_ID });
    expect(listed.isError).toBeUndefined();
    expect(JSON.parse(listed.content[0]?.text ?? "{}").value).toHaveLength(1);
    const operations = await operationsTool.handler({ apiVersion: API_VERSION });
    expect(operations.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      SUB_CLUSTERS_PATH,
      "/providers/Microsoft.Kusto/operations",
    ]);
  });

  test("clusters_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("clusters_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      clusterName: "UPPER",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("clusters_get", CLUSTER_PARAMS);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("clusters_create_or_update and clusters_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CLUSTERS.value?.[0] ?? {})
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const created = await server.callTool("clusters_create_or_update", { ...CLUSTER_PARAMS, body: CLUSTER_BODY });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe("kustoclusterrptest4");
    const deleted = await server.callTool("clusters_delete", CLUSTER_PARAMS);
    expect(deleted.isError).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE"]);
  });

  test("database scoped tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.endsWith("/databases")) return json(DATABASES);
      if (path.endsWith("/checkNameAvailability")) return json(NAME_AVAILABILITY);
      return json(PRINCIPALS);
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("databases_list_by_cluster", CLUSTER_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("databases_get", DATABASE_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("databases_list_principals", DATABASE_PARAMS)).isError).toBeUndefined();
    expect(
      (
        await server.callTool("databases_check_name_availability", {
          ...CLUSTER_PARAMS,
          body: { name: "kuskus", type: "Microsoft.Kusto/clusters/databases" },
        })
      ).isError
    ).toBeUndefined();
    expect(calls).toHaveLength(4);
  });

  test("data connection tools reach their endpoints through the MCP handlers", async () => {
    const { fetch, calls } = mockFetch((url) => {
      const path = url.pathname;
      if (path.endsWith("/dataConnections")) return json(DATA_CONNECTIONS);
      if (path.endsWith("/dataConnectionValidation")) return json(DATA_CONNECTION_VALIDATION);
      return json({ kind: "EventHub" });
    });
    const server = createMcpServer(new OrchidClient({ fetch }));
    expect((await server.callTool("data_connections_list_by_database", DATABASE_PARAMS)).isError).toBeUndefined();
    expect((await server.callTool("data_connections_get", DATA_CONNECTION_PARAMS)).isError).toBeUndefined();
    expect(
      (
        await server.callTool("data_connections_create_or_update", {
          ...DATA_CONNECTION_PARAMS,
          body: { kind: "EventHub" },
        })
      ).isError
    ).toBeUndefined();
    expect(
      (
        await server.callTool("data_connections_data_connection_validation", {
          ...DATABASE_PARAMS,
          body: { dataConnectionName: DATA_CONNECTION_NAME },
        })
      ).isError
    ).toBeUndefined();
    expect(calls).toHaveLength(4);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
