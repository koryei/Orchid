import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MySqlManagementClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  MCP_TOOLS,
  ServersCreateInput,
  ServersListInput,
  createTools,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
}

const SERVER = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMySQL/servers/mysqltestsvc4",
  name: "mysqltestsvc4",
  type: "Microsoft.DBforMySQL/servers",
  location: "westus",
  sku: { capacity: 2, family: "Gen4", name: "GP_Gen4_2", tier: "GeneralPurpose" },
  properties: {
    administratorLogin: "cloudsa",
    fullyQualifiedDomainName: "mysqltestsvc4.mysql.database.azure.com",
    sslEnforcement: "Enabled",
    storageProfile: { backupRetentionDays: 7, geoRedundantBackup: "Enabled", storageMB: 128000 },
    userVisibleState: "Ready",
    version: "5.7",
  },
};

const DATABASE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMySQL/servers/srv/databases/db1",
  name: "db1",
  type: "Microsoft.DBforMySQL/servers/databases",
  properties: { charset: "utf8", collation: "utf8_general_ci" },
};

const FIREWALL_RULE = {
  id: "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.DBforMySQL/servers/srv/firewallRules/rule1",
  name: "rule1",
  type: "Microsoft.DBforMySQL/servers/firewallRules",
  properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" },
};

const SUBNET_ID =
  "/subscriptions/sub-1/resourceGroups/rg/providers/Microsoft.Network/virtualNetworks/vnet/subnets/sub";

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function emptyResponse(status: number): Response {
  return new Response(null, { status });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 33 MySQL management operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(33);
    const keys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    expect(keys.has("GET /providers/Microsoft.DBforMySQL/operations")).toBe(true);
    expect(
      keys.has("POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/checkNameAvailability")
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/locations/{locationName}/performanceTiers"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/Administrators/activeDirectory"
      )
    ).toBe(true);
    expect(
      keys.has(
        "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/restart"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/virtualNetworkRules/{virtualNetworkRuleName}"
      )
    ).toBe(true);
  });

  test("MCP_TOOLS matches SDK_ENDPOINTS one to one", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("mysql_servers_get")?.operationId).toBe("Servers_Get");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers", {
        subscriptionId: "sub-1",
      })
    ).toBe("/subscriptions/sub-1/providers/Microsoft.DBforMySQL/servers");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, CRLF and encoded dots", () => {
    expect(sanitizePathParam("srv/db1")).toBe("srv/db1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("MySqlManagementClient", () => {
  test("operationsList calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.DBforMySQL/servers/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.operationsList();

    expect(result?.value?.[0]?.name).toBe("Microsoft.DBforMySQL/servers/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DBforMySQL/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-12-01-preview");
  });

  test("checkNameAvailability POSTs the request body", async () => {
    const mock = makeFetch([jsonResponse({ nameAvailable: true, message: "", reason: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: "sub-1",
      body: { name: "mysqltestsvc4", type: "servers" },
    });

    expect(result?.nameAvailable).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.body).toBe(JSON.stringify({ name: "mysqltestsvc4", type: "servers" }));
    expect(new URL(call?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.DBforMySQL/checkNameAvailability"
    );
  });

  test("performanceTiersList resolves the location path parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ id: "Basic", serviceLevelObjectives: [] }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.performanceTiersList({ subscriptionId: "sub-1", locationName: "WestUS" });

    expect(result?.value?.[0]?.id).toBe("Basic");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.DBforMySQL/locations/WestUS/performanceTiers"
    );
  });

  test("serversList returns the server collection", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.serversList({ subscriptionId: "sub-1" });

    expect(result?.value?.[0]?.name).toBe("mysqltestsvc4");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.DBforMySQL/servers"
    );
  });

  test("serversListByResourceGroup scopes to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.serversListByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "testrg" });

    expect(result?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers"
    );
  });

  test("serversGet fetches a single server", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.serversGet({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "mysqltestsvc4",
    });

    expect(result?.properties?.version).toBe("5.7");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers/mysqltestsvc4"
    );
  });

  test("serversCreate PUTs the creation body and accepts 201", async () => {
    const mock = makeFetch([jsonResponse(SERVER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const body = {
      location: "westus",
      properties: {
        createMode: "Default" as const,
        administratorLogin: "cloudsa",
        administratorLoginPassword: "secret",
        version: "5.7" as const,
      },
    };
    const result = await client.serversCreate({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "mysqltestsvc4",
      body,
    });

    expect(result?.location).toBe("westus");
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("serversUpdate PATCHes the update body", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch });
    await client.serversUpdate({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "mysqltestsvc4",
      body: { properties: { sslEnforcement: "Disabled" } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toContain("Disabled");
  });

  test("serversDelete accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = createClient({ fetch: mock.fetch });
    await client.serversDelete({ subscriptionId: "sub-1", resourceGroupName: "testrg", serverName: "srv" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("serversRestart posts to the restart action", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const client = createClient({ fetch: mock.fetch });
    await client.serversRestart({ subscriptionId: "sub-1", resourceGroupName: "testrg", serverName: "srv" });

    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers/srv/restart"
    );
  });

  test("administrator endpoints use the activeDirectory path", async () => {
    const mock = makeFetch([
      jsonResponse({ properties: { administratorType: "ActiveDirectory" } }),
      jsonResponse({ properties: { administratorType: "ActiveDirectory" } }, 202),
      emptyResponse(204),
      jsonResponse({ value: [] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "testrg", serverName: "srv" };

    await client.serverAdministratorsGet(scope);
    await client.serverAdministratorsCreateOrUpdate({
      ...scope,
      body: {
        properties: {
          administratorType: "ActiveDirectory",
          login: "bob@contoso.com",
          sid: "sid-1",
          tenantId: "tenant-1",
        },
      },
    });
    await client.serverAdministratorsDelete(scope);
    await client.serverAdministratorsListByServer(scope);

    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "PUT", "DELETE", "GET"]);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers/srv/Administrators/activeDirectory"
    );
    expect(new URL(mock.calls[3]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers/srv/administrators"
    );
  });

  test("configuration endpoints read and update a named configuration", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "event_scheduler" }] }),
      jsonResponse({ name: "event_scheduler", properties: { value: "ON" } }),
      jsonResponse({ name: "event_scheduler", properties: { value: "OFF" } }, 202),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "testrg", serverName: "srv" };

    await client.configurationsListByServer(scope);
    const got = await client.configurationsGet({ ...scope, configurationName: "event_scheduler" });
    await client.configurationsCreateOrUpdate({
      ...scope,
      configurationName: "event_scheduler",
      body: { properties: { value: "OFF" } },
    });

    expect(got?.properties?.value).toBe("ON");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers/srv/configurations/event_scheduler"
    );
    expect(mock.calls[2]?.method).toBe("PUT");
  });

  test("database endpoints list, get, create and delete", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [DATABASE] }),
      jsonResponse(DATABASE),
      jsonResponse(DATABASE, 201),
      emptyResponse(202),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "testrg", serverName: "srv", databaseName: "db1" };

    await client.databasesListByServer(scope);
    const got = await client.databasesGet(scope);
    await client.databasesCreateOrUpdate({ ...scope, body: { properties: { charset: "utf8" } } });
    await client.databasesDelete(scope);

    expect(got?.properties?.collation).toBe("utf8_general_ci");
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers/srv/databases/db1"
    );
  });

  test("firewall rule endpoints round-trip the rule", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [FIREWALL_RULE] }),
      jsonResponse(FIREWALL_RULE),
      jsonResponse(FIREWALL_RULE),
      emptyResponse(200),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "srv",
      firewallRuleName: "rule1",
    };

    await client.firewallRulesListByServer(scope);
    const got = await client.firewallRulesGet(scope);
    await client.firewallRulesCreateOrUpdate({
      ...scope,
      body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" } },
    });
    await client.firewallRulesDelete(scope);

    expect(got?.properties?.startIpAddress).toBe("0.0.0.0");
    expect(mock.calls[3]?.method).toBe("DELETE");
  });

  test("logFiles and replicas list from the server scope", async () => {
    const mock = makeFetch([jsonResponse({ value: [] }), jsonResponse({ value: [SERVER] })]);
    const client = createClient({ fetch: mock.fetch });
    const scope = { subscriptionId: "sub-1", resourceGroupName: "testrg", serverName: "srv" };

    await client.logFilesListByServer(scope);
    const replicas = await client.replicasListByServer(scope);

    expect(replicas?.value?.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname.endsWith("/logFiles")).toBe(true);
    expect(new URL(mock.calls[1]?.url ?? "").pathname.endsWith("/replicas")).toBe(true);
  });

  test("security alert policy endpoints get and update", async () => {
    const mock = makeFetch([
      jsonResponse({ name: "Default", properties: { state: "Disabled" } }),
      jsonResponse({ name: "Default", properties: { state: "Enabled" } }, 202),
    ]);
    const client = makeClient(mock);
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "srv",
      securityAlertPolicyName: "Default" as const,
    };

    const got = await client.serverSecurityAlertPoliciesGet(scope);
    await client.serverSecurityAlertPoliciesCreateOrUpdate({
      ...scope,
      body: { properties: { state: "Enabled" } },
    });

    expect(got?.properties?.state).toBe("Disabled");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/testrg/providers/Microsoft.DBforMySQL/servers/srv/securityAlertPolicies/Default"
    );
  });

  test("virtual network rule endpoints list, get, create and delete", async () => {
    const rule = {
      name: "vnet-firewall-rule",
      properties: { virtualNetworkSubnetId: SUBNET_ID, state: "Ready" },
    };
    const mock = makeFetch([
      jsonResponse({ value: [rule], nextLink: "next" }),
      jsonResponse(rule),
      jsonResponse(rule, 201),
      emptyResponse(204),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const scope = {
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "srv",
      virtualNetworkRuleName: "vnet-firewall-rule",
    };

    const list = await client.virtualNetworkRulesListByServer(scope);
    const got = await client.virtualNetworkRulesGet(scope);
    await client.virtualNetworkRulesCreateOrUpdate({
      ...scope,
      body: { properties: { virtualNetworkSubnetId: SUBNET_ID } },
    });
    await client.virtualNetworkRulesDelete(scope);

    expect(list?.nextLink).toBe("next");
    expect(got?.properties?.state).toBe("Ready");
    expect(mock.calls[2]?.body).toContain(SUBNET_ID);
    expect(mock.calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ value: [SERVER] }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.serversList({ subscriptionId: "sub-1" });

    expect(result?.value?.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.serversList({ subscriptionId: "sub-1" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.operationsList()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.operationsList()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.serversList({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.operationsList()).rejects.toThrow("Unsupported protocol");
  });
});

function makeClient(mock: { fetch: typeof globalThis.fetch }): MySqlManagementClient {
  return new MySqlManagementClient({
    fetch: mock.fetch,
    headers: { authorization: "Bearer test-token" },
  });
}

describe("MCP tool handlers", () => {
  test("mysql_servers_list handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVER] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_servers_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({ subscriptionId: "sub-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await entry.handler(parsed.data);
    expect(result).toEqual({ value: [SERVER] });
    expect(mock.calls.length).toBe(1);
  });

  test("mysql_servers_create handler sends the creation body", async () => {
    const mock = makeFetch([jsonResponse(SERVER, 201)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_servers_create");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "mysqltestsvc4",
      body: {
        location: "westus",
        properties: { createMode: "Default", administratorLogin: "cloudsa", administratorLoginPassword: "x" },
      },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("cloudsa");
  });

  test("mysql_servers_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_servers_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "srv",
    });
    expect(result).toEqual({ deleted: true });
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("mysql_databases_get handler returns the database", async () => {
    const mock = makeFetch([jsonResponse(DATABASE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_databases_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "srv",
      databaseName: "db1",
    });
    expect(result).toEqual(DATABASE);
  });

  test("mysql_servers_restart handler reports the restart", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_servers_restart");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "srv",
    });
    expect(result).toEqual({ restarted: true });
    expect(mock.calls[0]?.method).toBe("POST");
  });

  test("mysql_operations_list handler returns the operation list", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "op" }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_operations_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({});
    expect(result).toEqual({ value: [{ name: "op" }] });
  });

  test("mysql_firewall_rules_create_or_update handler PUTs the rule", async () => {
    const mock = makeFetch([jsonResponse(FIREWALL_RULE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_firewall_rules_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "testrg",
      serverName: "srv",
      firewallRuleName: "rule1",
      body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" } },
    });
    expect(result).toEqual(FIREWALL_RULE);
    expect(mock.calls[0]?.method).toBe("PUT");
  });
});

describe("Zod schemas", () => {
  test("ServersListInput rejects unknown properties", () => {
    expect(ServersListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("ServersListInput rejects an empty subscription id", () => {
    expect(ServersListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ServersCreateInput requires the body", () => {
    expect(
      ServersCreateInput.safeParse({ subscriptionId: "s", resourceGroupName: "rg", serverName: "srv" }).success
    ).toBe(false);
    expect(
      ServersCreateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        body: { location: "westus", properties: { createMode: "Default" } },
      }).success
    ).toBe(true);
  });
});
