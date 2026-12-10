import { describe, expect, test } from "bun:test";
import { ApiError, KustoClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  contentType: string | null;
  accept: string | null;
  body: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
      accept: headers.get("Accept"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: { message: "unexpected call" } }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** Rewrites concrete path values back into the OpenAPI template form. */
function toTemplateKey(method: string, rawUrl: string, values: Record<string, string>): string {
  let pathname = new URL(rawUrl).pathname;
  for (const [template, concrete] of Object.entries(values)) {
    pathname = pathname.split(`/${concrete}`).join(`/{${template}}`);
  }
  return `${method} ${pathname}`;
}

const CLUSTER = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Kusto/Clusters/kusto1",
  name: "kusto1",
  type: "Microsoft.Kusto/Clusters",
  location: "westus",
  sku: { name: "Standard_L8s", tier: "Standard", capacity: 2 },
  properties: { provisioningState: "Succeeded", uri: "https://kusto1.westus.kusto.windows.net" },
};

const SUB = "11111111-2222-3333-4444-555555555555";
const TEMPLATE_VALUES: Record<string, string> = {
  subscriptionId: SUB,
  resourceGroupName: "rg",
  clusterName: "kusto1",
  databaseName: "db1",
  dataConnectionName: "dc1",
  attachedDatabaseConfigurationName: "adc1",
  location: "westus",
};

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 34 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS.length).toBe(34);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(34);
    expect(keys).toContain("GET /providers/Microsoft.Kusto/operations");
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/databases/{databaseName}/dataConnectionValidation"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Kusto/clusters/{clusterName}/stop"
    );
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS one-to-one with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
      expect(tool.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("KustoClient", () => {
  test("clustersGet builds the ARM path and sends bearer auth plus api-version", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, accessToken: "token-1" });
    const result = await client.clustersGet("rg", "kusto1");

    expect(result.name).toBe("kusto1");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer token-1");
    expect(call?.accept).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(`/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.Kusto/clusters/kusto1`);
    expect(url.searchParams.get("api-version")).toBe("2019-09-07");
  });

  test("clustersCreateOrUpdate sends the JSON body on PUT", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER, 201)]);
    const client = new KustoClient({ fetch: mock.fetch, subscriptionId: SUB });
    await client.clustersCreateOrUpdate("rg", "kusto1", {
      location: "westus",
      sku: { name: "Standard_L8s", tier: "Standard" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      location: "westus",
      sku: { name: "Standard_L8s", tier: "Standard" },
    });
  });

  test("clustersDelete resolves to undefined on a 204 response", async () => {
    const mock = makeFetch([new Response(null, { status: 204 })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    await expect(client.clustersDelete("rg", "kusto1")).resolves.toBeUndefined();
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("databasesAddPrincipals posts a principal list to addPrincipals", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Some User", role: "Admin", type: "User" }] })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await client.databasesAddPrincipals("rg", "kusto1", "db1", {
      value: [{ name: "Some User", role: "Admin", type: "User" }],
    });

    expect(result.value?.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.Kusto/clusters/kusto1/databases/db1/addPrincipals`
    );
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").value[0].name).toBe("Some User");
  });

  test("dataConnectionsCreateOrUpdate targets the data connection path", async () => {
    const mock = makeFetch([jsonResponse({ kind: "EventHub", name: "dc1" }, 201)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await client.dataConnectionsCreateOrUpdate("rg", "kusto1", "db1", "dc1", {
      kind: "EventHub",
      properties: { consumerGroup: "cg1", eventHubResourceId: "/subscriptions/x/eventhubs/eh1" },
    });

    expect(result.kind).toBe("EventHub");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/rg/providers/Microsoft.Kusto/clusters/kusto1/databases/db1/dataConnections/dc1`
    );
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("clustersListSkusByResource sends a GET with no body", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ resourceType: "clusters" }] })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB });
    const result = await client.clustersListSkusByResource("rg", "kusto1");

    expect(result.value?.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.body).toBeNull();
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/clusters/kusto1/skus")).toBe(true);
  });

  test("operationsList hits the provider operations collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.Kusto/clusters/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.operationsList();

    expect(result.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/providers/Microsoft.Kusto/operations");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: {} }, 429, { "Retry-After": "0" }), jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1 });
    const result = await client.clustersGet("rg", "kusto1");

    expect(result.name).toBe("kusto1");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([jsonResponse({ error: {} }, 503), jsonResponse({ error: {} }, 503), jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.clustersGet("rg", "kusto1");

    expect(result.name).toBe("kusto1");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: { code: "BadRequest" } }, 400)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1 });

    const failure = client.clustersGet("rg", "kusto1");
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await expect(failure).rejects.toMatchObject({ status: 400 });
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1 });

    await expect(client.clustersList()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, baseUrl: "ftp://example.test" });

    expect(() => client.buildUrl("/providers/Microsoft.Kusto/operations")).toThrow("Unsupported protocol");
    await expect(client.operationsList()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const client = createClient({ fetch: mock.fetch, subscriptionId: SUB, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.clustersGet("rg", "kusto1")).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects path traversal in path parameters", () => {
    const client = createClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../evil" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/a/{b}", { b: "a/b" })).toThrow("Unsafe path parameter");
  });

  test("requires a subscription id for subscription scoped requests", () => {
    const client = createClient();
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/providers/Microsoft.Kusto/skus")).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("resolves an async access token function per request", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const client = createClient({
      fetch: mock.fetch,
      subscriptionId: SUB,
      accessToken: async () => "async-token",
    });
    await client.clustersGet("rg", "kusto1");
    expect(mock.calls[0]?.authorization).toBe("Bearer async-token");
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls its endpoint", async () => {
    const mock = makeFetch(MCP_TOOLS.map(() => jsonResponse({ value: [] })));
    const server = createMcpServer(new KustoClient({ fetch: mock.fetch, subscriptionId: SUB }));
    const argsByTool: Record<string, unknown> = {
      operations_list: {},
      clusters_list: { subscriptionId: SUB },
      clusters_check_name_availability: {
        subscriptionId: SUB,
        location: "westus",
        clusterCheckNameRequest: { name: "kusto1", type: "Microsoft.Kusto/clusters" },
      },
      clusters_list_skus: { subscriptionId: SUB },
      clusters_list_by_resource_group: { subscriptionId: SUB, resourceGroupName: "rg" },
      clusters_delete: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" },
      clusters_get: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" },
      clusters_update: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        clusterUpdate: { sku: { name: "Standard_L8s", tier: "Standard" } },
      },
      clusters_create_or_update: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        cluster: { location: "westus", sku: { name: "Standard_L8s", tier: "Standard" } },
      },
      attached_database_configurations_list_by_cluster: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
      },
      attached_database_configurations_delete: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        attachedDatabaseConfigurationName: "adc1",
      },
      attached_database_configurations_get: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        attachedDatabaseConfigurationName: "adc1",
      },
      attached_database_configurations_create_or_update: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        attachedDatabaseConfigurationName: "adc1",
        attachedDatabaseConfiguration: {
          properties: {
            clusterResourceId: "/subscriptions/x/clusters/leader",
            databaseName: "db1",
            defaultPrincipalsModificationKind: "Union",
          },
        },
      },
      databases_check_name_availability: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        checkNameRequest: { name: "db1", type: "Microsoft.Kusto/clusters/databases" },
      },
      databases_list_by_cluster: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" },
      databases_delete: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1", databaseName: "db1" },
      databases_get: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1", databaseName: "db1" },
      databases_update: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        database: { kind: "ReadWrite" },
      },
      databases_create_or_update: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        database: { kind: "ReadWrite" },
      },
      databases_add_principals: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        databasePrincipalListRequest: { value: [{ name: "U", role: "Admin", type: "User" }] },
      },
      data_connections_check_name_availability: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        dataConnectionCheckNameRequest: {
          name: "dc1",
          type: "Microsoft.Kusto/clusters/databases/dataConnections",
        },
      },
      data_connections_validate: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        dataConnectionValidation: { dataConnectionName: "dc1", properties: { kind: "EventHub" } },
      },
      data_connections_list_by_database: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
      },
      data_connections_delete: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        dataConnectionName: "dc1",
      },
      data_connections_get: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        dataConnectionName: "dc1",
      },
      data_connections_update: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        dataConnectionName: "dc1",
        dataConnection: { kind: "EventHub" },
      },
      data_connections_create_or_update: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        dataConnectionName: "dc1",
        dataConnection: { kind: "EventHub" },
      },
      databases_list_principals: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
      },
      databases_remove_principals: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        databaseName: "db1",
        databasePrincipalListRequest: { value: [{ name: "U", role: "Admin", type: "User" }] },
      },
      clusters_detach_follower_databases: {
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "kusto1",
        followerDatabaseDefinition: {
          clusterResourceId: "/subscriptions/x/clusters/follower",
          attachedDatabaseConfigurationName: "adc1",
        },
      },
      clusters_list_follower_databases: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" },
      clusters_list_skus_by_resource: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" },
      clusters_start: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" },
      clusters_stop: { subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" },
    };

    for (const tool of MCP_SERVER.tools) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result.isError).toBeUndefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => toTemplateKey(call.method, call.url, TEMPLATE_VALUES));
    expect(calledKeys.sort()).toEqual(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`).sort());
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const tools = createMcpTools(new KustoClient({ fetch: mock.fetch, subscriptionId: SUB }));
    const getTool = tools.find((tool) => tool.name === "clusters_get");
    expect(getTool).toBeDefined();

    const result = await getTool?.handler({ subscriptionId: SUB, resourceGroupName: "rg" });
    expect(result?.isError).toBe(true);
    expect(mock.calls.length).toBe(0);
  });

  test("tool handlers surface HTTP failures as error results", async () => {
    const mock = makeFetch([jsonResponse({ error: { message: "boom" } }, 400)]);
    const tools = createMcpTools(new KustoClient({ fetch: mock.fetch, subscriptionId: SUB, baseDelayMs: 1 }));
    const getTool = tools.find((tool) => tool.name === "clusters_get");

    const result = await getTool?.handler({ subscriptionId: SUB, resourceGroupName: "rg", clusterName: "kusto1" });
    expect(result?.isError).toBe(true);
    expect(result?.content[0]?.text).toContain("400");
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(CLUSTER)]);
    const server = createMcpServer(new KustoClient({ fetch: mock.fetch }));
    const result = await server.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("listTools exposes name, description and a Zod schema for every tool", () => {
    const mock = makeFetch([]);
    const server = createMcpServer(new KustoClient({ fetch: mock.fetch }));
    const listed = server.listTools();
    expect(listed.length).toBe(MCP_TOOLS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.length).toBeGreaterThan(0);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });

  test("strict schemas reject unknown properties and missing parameters", () => {
    const getTool = MCP_TOOLS.find((tool) => tool.name === "clusters_get");
    expect(
      getTool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: "rg", clusterName: "k", extra: 1 }).success
    ).toBe(false);
    expect(getTool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: "rg" }).success).toBe(false);
    expect(
      getTool?.inputSchema.safeParse({ subscriptionId: SUB, resourceGroupName: "rg", clusterName: "k" }).success
    ).toBe(true);

    const deleteTool = MCP_TOOLS.find((tool) => tool.name === "databases_delete");
    expect(
      deleteTool?.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: "rg",
        clusterName: "k",
        databaseName: "db",
      }).success
    ).toBe(true);
  });
});
