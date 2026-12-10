import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MySQLManagementClient,
  SDK_ENDPOINTS,
  buildPath,
  createClient,
  sanitizePathParam,
} from "../src/client.js";
import {
  FirewallRulesCreateOrUpdateInput,
  MCP_TOOLS,
  ServersCreateOrUpdateInput,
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
  id: "/subscriptions/sub-1/resourceGroups/TestGroup/providers/Microsoft.DBforMySQL/servers/testserver",
  location: "onebox",
  name: "testserver",
  properties: {
    administratorLogin: "cloudsa",
    fullyQualifiedDomainName: "testserver.test-vm1.onebox.xdb.mscds.com",
    sslEnforcement: "Enabled",
    storageMB: 1024,
    userVisibleState: "Ready",
    version: "5.6",
  },
  sku: { capacity: 100, name: "MYSQLS3M100", tier: "Basic" },
  tags: { elasticServer: "1" },
  type: "Microsoft.DBforMySQL/servers",
};

const DATABASE = {
  id: "/subscriptions/sub-1/resourceGroups/TestGroup/providers/Microsoft.DBforMySQL/servers/testserver/databases/db1",
  name: "db1",
  properties: { charset: "utf8", collation: "utf8_general_ci" },
  type: "Microsoft.DBforMySQL/servers/databases",
};

const FIREWALL_RULE = {
  id: "/subscriptions/sub-1/resourceGroups/TestGroup/providers/Microsoft.DBforMySQL/servers/testserver/firewallRules/rule1",
  name: "rule1",
  properties: { endIpAddress: "255.255.255.255", startIpAddress: "0.0.0.0" },
  type: "Microsoft.DBforMySQL/servers/firewallRules",
};

const CONFIGURATION = {
  id: "/subscriptions/sub-1/resourceGroups/TestGroup/providers/Microsoft.DBforMySQL/servers/testserver/configurations/event_scheduler",
  name: "event_scheduler",
  properties: {
    allowedValues: "ON,OFF,DISABLED",
    dataType: "Enumeration",
    defaultValue: "OFF",
    description: "Indicates the status of the Event Scheduler.",
    source: "system-default",
    value: "OFF",
  },
  type: "Microsoft.DBforMySQL/servers/configurations",
};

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
  test("SDK_ENDPOINTS covers all 22 MySQL management operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(22);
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
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/performanceTiers")).toBe(true);
    expect(keys.has("GET /subscriptions/{subscriptionId}/providers/Microsoft.DBforMySQL/servers")).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers"
      )
    ).toBe(true);
    expect(
      keys.has(
        "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/databases/{databaseName}"
      )
    ).toBe(true);
    expect(
      keys.has(
        "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}/logFiles"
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
    expect(findTool("mysql_servers_get")?.path).toBe(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}"
    );
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("path handling", () => {
  test("buildPath substitutes every template parameter", () => {
    expect(
      buildPath("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforMySQL/servers/{serverName}", {
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        serverName: "srv-1",
      })
    ).toBe("/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.DBforMySQL/servers/srv-1");
  });

  test("buildPath throws on a missing parameter", () => {
    expect(() => buildPath("/subscriptions/{subscriptionId}", {})).toThrow("Missing required path parameter");
  });

  test("sanitizePathParam blocks traversal, encoded dots and CRLF", () => {
    expect(sanitizePathParam("sub-1")).toBe("sub-1");
    expect(() => sanitizePathParam("../../etc/passwd")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a%2eb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\r\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
  });
});

describe("MySQLManagementClient", () => {
  test("listOperations calls the operations endpoint with api-version", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ name: "Microsoft.DBforMySQL/servers/read" }] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listOperations();

    expect(result?.value?.[0]?.name).toBe("Microsoft.DBforMySQL/servers/read");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.DBforMySQL/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-30-preview");
  });

  test("checkNameAvailability posts the body", async () => {
    const mock = makeFetch([jsonResponse({ nameAvailable: true, message: "", reason: "" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.checkNameAvailability({
      subscriptionId: "sub-1",
      body: { name: "testserver", type: "Microsoft.DBforMySQL/servers" },
    });

    expect(result?.nameAvailable).toBe(true);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ name: "testserver", type: "Microsoft.DBforMySQL/servers" }));
  });

  test("listServersByResourceGroup scopes the path to the resource group", async () => {
    const mock = makeFetch([jsonResponse({ value: [SERVER] })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listServersByResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "TestGroup" });

    expect(result?.value?.[0]?.properties?.userVisibleState).toBe("Ready");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/TestGroup/providers/Microsoft.DBforMySQL/servers"
    );
  });

  test("createOrUpdateServer issues a PUT with the create body", async () => {
    const mock = makeFetch([jsonResponse(SERVER, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateServer({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      body: {
        location: "onebox",
        properties: {
          createMode: "Default",
          administratorLogin: "cloudsa",
          administratorLoginPassword: "secret",
          version: "5.6",
        },
        sku: { name: "MYSQLS3M100", tier: "Basic", capacity: 100 },
      },
    });

    expect(result?.name).toBe("testserver");
    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.body).toContain("createMode");
  });

  test("updateServer issues a PATCH", async () => {
    const mock = makeFetch([jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateServer({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      body: { properties: { sslEnforcement: "Disabled" } },
    });

    expect(mock.calls[0]?.method).toBe("PATCH");
    expect(mock.calls[0]?.body).toBe(JSON.stringify({ properties: { sslEnforcement: "Disabled" } }));
  });

  test("deleteServer accepts 202 Accepted", async () => {
    const mock = makeFetch([emptyResponse(202)]);
    const client = createClient({ fetch: mock.fetch });
    await client.deleteServer({ subscriptionId: "sub-1", resourceGroupName: "TestGroup", serverName: "testserver" });

    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getConfiguration resolves the configuration name into the path", async () => {
    const mock = makeFetch([jsonResponse(CONFIGURATION)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getConfiguration({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      configurationName: "event_scheduler",
    });

    expect(result?.properties?.value).toBe("OFF");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/TestGroup/providers/Microsoft.DBforMySQL/servers/testserver/configurations/event_scheduler"
    );
  });

  test("createOrUpdateDatabase PUTs the database body", async () => {
    const mock = makeFetch([jsonResponse(DATABASE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateDatabase({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      databaseName: "db1",
      body: { properties: { charset: "utf8", collation: "utf8_general_ci" } },
    });

    expect(result?.properties?.collation).toBe("utf8_general_ci");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("deleteDatabase accepts 204 NoContent", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const client = new MySQLManagementClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.deleteDatabase({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      databaseName: "db1",
    });

    expect(mock.calls[0]?.url).toStartWith("https://example.test/subscriptions/sub-1/");
    expect(mock.calls[0]?.method).toBe("DELETE");
  });

  test("getFirewallRule returns the rule", async () => {
    const mock = makeFetch([jsonResponse(FIREWALL_RULE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getFirewallRule({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      firewallRuleName: "rule1",
    });

    expect(result?.properties?.endIpAddress).toBe("255.255.255.255");
  });

  test("createOrUpdateFirewallRule returns a 201 Created rule", async () => {
    const mock = makeFetch([jsonResponse(FIREWALL_RULE, 201)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.createOrUpdateFirewallRule({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      firewallRuleName: "rule1",
      body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" } },
    });

    expect(result?.name).toBe("rule1");
    expect(mock.calls[0]?.method).toBe("PUT");
  });

  test("listLogFiles returns the log file list", async () => {
    const mock = makeFetch([
      jsonResponse({ value: [{ name: "mysql-slow-testserver-2017042102.log", properties: { sizeInKB: 1 } }] }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listLogFiles({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
    });

    expect(result?.value?.[0]?.properties?.sizeInKB).toBe(1);
  });

  test("retries a 429 response with Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(SERVER)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.getServer({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "srv" });

    expect(result?.name).toBe("testserver");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 twice before giving up and throws ApiError", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(
      client.getServer({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "srv" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(
      client.getServer({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "srv" })
    ).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listOperations()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty subscription id before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.listServers({ subscriptionId: "" })).rejects.toThrow("subscriptionId is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-test": "a\r\nb" } });

    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects a non-http base URL protocol", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listOperations()).rejects.toThrow("Unsupported protocol");
  });

  test("aborts a request that exceeds the timeout", async () => {
    const slowFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = createClient({ fetch: slowFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.listOperations()).rejects.toThrow("aborted");
  });
});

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
    expect(result).toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.DBforMySQL/servers"
    );
  });

  test("mysql_firewall_rules_create_or_update sends the rule body", async () => {
    const mock = makeFetch([jsonResponse(FIREWALL_RULE)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_firewall_rules_create_or_update");
    expect(entry).toBeDefined();
    if (!entry) return;

    const parsed = entry.inputSchema.safeParse({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      firewallRuleName: "rule1",
      body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" } },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await entry.handler(parsed.data);
    expect(mock.calls[0]?.method).toBe("PUT");
    expect(mock.calls[0]?.body).toContain("255.255.255.255");
  });

  test("mysql_databases_delete handler resolves a 204", async () => {
    const mock = makeFetch([emptyResponse(204)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_databases_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      databaseName: "db1",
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
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      databaseName: "db1",
    });
    expect(result).toEqual(DATABASE);
  });

  test("mysql_servers_delete handler accepts a 200 response", async () => {
    const mock = makeFetch([emptyResponse(200)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_servers_delete");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", resourceGroupName: "rg", serverName: "srv" });
    expect(result).toEqual({ deleted: true });
  });

  test("mysql_configurations_get handler returns the configuration", async () => {
    const mock = makeFetch([jsonResponse(CONFIGURATION)]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_configurations_get");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({
      subscriptionId: "sub-1",
      resourceGroupName: "TestGroup",
      serverName: "testserver",
      configurationName: "event_scheduler",
    });
    expect(result).toEqual(CONFIGURATION);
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

  test("mysql_location_based_performance_tier_list handler builds the location path", async () => {
    const mock = makeFetch([jsonResponse({ value: [{ id: "Basic", backupRetentionDays: 7 }] })]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = tools.find((tool) => tool.name === "mysql_location_based_performance_tier_list");
    expect(entry).toBeDefined();
    if (!entry) return;

    const result = await entry.handler({ subscriptionId: "sub-1", locationName: "WestUS" });
    expect(result).toEqual({ value: [{ id: "Basic", backupRetentionDays: 7 }] });
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub-1/providers/Microsoft.DBforMySQL/locations/WestUS/performanceTiers"
    );
  });
});

describe("Zod schemas", () => {
  test("ServersListInput rejects unknown properties", () => {
    expect(ServersListInput.safeParse({ subscriptionId: "s", unexpected: true }).success).toBe(false);
  });

  test("ServersListInput rejects an empty subscription id", () => {
    expect(ServersListInput.safeParse({ subscriptionId: "" }).success).toBe(false);
  });

  test("ServersCreateOrUpdateInput requires location and properties", () => {
    expect(
      ServersCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        body: { properties: { createMode: "Default" } },
      }).success
    ).toBe(false);
    expect(
      ServersCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        body: { location: "westus", properties: { createMode: "Default" } },
      }).success
    ).toBe(true);
  });

  test("FirewallRulesCreateOrUpdateInput requires both IP addresses", () => {
    expect(
      FirewallRulesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        firewallRuleName: "rule1",
        body: { properties: { startIpAddress: "0.0.0.0" } },
      }).success
    ).toBe(false);
    expect(
      FirewallRulesCreateOrUpdateInput.safeParse({
        subscriptionId: "s",
        resourceGroupName: "rg",
        serverName: "srv",
        firewallRuleName: "rule1",
        body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "1.1.1.1" } },
      }).success
    ).toBe(true);
  });
});
