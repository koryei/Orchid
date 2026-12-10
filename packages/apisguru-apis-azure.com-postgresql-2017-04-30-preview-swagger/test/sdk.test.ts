import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type FirewallRule,
  type LogFileListResult,
  type Server,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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

const SERVER: Server = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforPostgreSQL/servers/srv",
  location: "westus",
  name: "srv",
  properties: {
    administratorLogin: "cloudsa",
    fullyQualifiedDomainName: "srv.postgres.database.azure.com",
    sslEnforcement: "Enabled",
    storageMB: 5120,
    userVisibleState: "Ready",
    version: "9.6",
  },
  sku: { capacity: 100, name: "PGSQLB100", tier: "Basic" },
  type: "Microsoft.DBforPostgreSQL/servers",
};

const FIREWALL_RULE: FirewallRule = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforPostgreSQL/servers/srv/firewallRules/rule1",
  name: "rule1",
  properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" },
  type: "Microsoft.DBforPostgreSQL/servers/firewallRules",
};

const LOG_FILES: LogFileListResult = {
  value: [
    {
      id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforPostgreSQL/servers/srv/logFiles/postgresql.log",
      name: "postgresql.log",
      properties: { name: "postgresql.log", sizeInKB: 4, type: "text", url: "https://example.test/log" },
      type: "Microsoft.DBforPostgreSQL/servers/logFiles",
    },
  ],
};

const SCOPE = { subscriptionId: "sub", resourceGroupName: "rg", serverName: "srv" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /providers/Microsoft.DBforPostgreSQL/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.DBforPostgreSQL/checkNameAvailability"
    );
    expect(keys).toContain(
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/databases/{databaseName}"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("serversGet hits the ARM server path with api-version and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.serversGet(SCOPE);
    expect(result).toEqual(SERVER);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.DBforPostgreSQL/servers/srv"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-04-30-preview");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("path segments are encoded and missing segments rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = createClient({ fetch });
    await client.serversListByResourceGroup({ subscriptionId: "sub id", resourceGroupName: "rg/1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.DBforPostgreSQL/servers"
    );
    expect(() => client.serversGet({ ...SCOPE, serverName: "" })).toThrow("Missing required path parameter");
  });

  test("serversCreate sends PUT with a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.serversCreate(SCOPE, {
      location: "westus",
      properties: {
        createMode: "Default",
        administratorLogin: "cloudsa",
        administratorLoginPassword: "secret",
        version: "9.6",
      },
    });
    expect(result.name).toBe("srv");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      location: "westus",
      properties: {
        createMode: "Default",
        administratorLogin: "cloudsa",
        administratorLoginPassword: "secret",
        version: "9.6",
      },
    });
  });

  test("serversUpdate issues PATCH and serversDelete tolerates 202", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(SERVER) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.serversUpdate(SCOPE, { properties: { sslEnforcement: "Disabled" } });
    expect(updated.properties?.sslEnforcement).toBe("Enabled");
    await client.serversDelete(SCOPE);
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("firewallRulesCreateOrUpdate PUTs the rule and list returns the collection", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json(FIREWALL_RULE, 200) : json({ value: [FIREWALL_RULE] })
    );
    const client = new OrchidClient({ fetch });
    const rule = await client.firewallRulesCreateOrUpdate(
      { ...SCOPE, firewallRuleName: "rule1" },
      FIREWALL_RULE
    );
    expect(rule.properties.startIpAddress).toBe("0.0.0.0");
    const list = await client.firewallRulesListByServer(SCOPE);
    expect(list.value).toHaveLength(1);
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/firewallRules")).toBe(true);
  });

  test("logFilesListByServer returns the log file collection", async () => {
    const { fetch } = mockFetch(() => json(LOG_FILES));
    const client = new OrchidClient({ fetch });
    const result = await client.logFilesListByServer(SCOPE);
    expect(result.value?.[0]?.properties?.sizeInKB).toBe(4);
  });

  test("checkNameAvailabilityExecute POSTs the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, reason: "", message: "" }));
    const client = new OrchidClient({ fetch });
    const result = await client.checkNameAvailabilityExecute(
      { subscriptionId: "sub" },
      { name: "srv", type: "Microsoft.DBforPostgreSQL/servers" }
    );
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "srv",
      type: "Microsoft.DBforPostgreSQL/servers",
    });
  });

  test("subscription-wide lists hit their documented paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.serversList({ subscriptionId: "sub" });
    await client.performanceTiersList({ subscriptionId: "sub" });
    await client.locationBasedPerformanceTierList({ subscriptionId: "sub", locationName: "westus" });
    await client.operationsList();
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/subscriptions/sub/providers/Microsoft.DBforPostgreSQL/servers",
      "/subscriptions/sub/providers/Microsoft.DBforPostgreSQL/performanceTiers",
      "/subscriptions/sub/providers/Microsoft.DBforPostgreSQL/locations/westus/performanceTiers",
      "/providers/Microsoft.DBforPostgreSQL/operations",
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SERVER)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.serversGet(SCOPE)).resolves.toEqual(SERVER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 404, message: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.serversGet(SCOPE)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.DBforPostgreSQL/operations")).toThrow(
      "Unsupported protocol"
    );
    const injected = new OrchidClient({ accessToken: "bad\r\nX-Evil: 1" });
    await expect(injected.operationsList()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.operationsList({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(22);
    expect(new Set(keys).size).toBe(22);
    expect(keys).toContain("GET /providers/Microsoft.DBforPostgreSQL/operations");
    expect(keys).toContain(
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.DBforPostgreSQL/servers/{serverName}/firewallRules/{firewallRuleName}"
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("servers_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(SERVER));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "servers_get");
    if (!tool) {
      throw new Error("servers_get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVER));
  });

  test("servers_delete handler serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "servers_delete");
    if (!tool) {
      throw new Error("servers_delete tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("databases_get", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("databases_get", { ...SCOPE, databaseName: "db1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

    test("returns serialized data and errors on unknown tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LOG_FILES)).fetch }));
    const ok = await server.callTool("log_files_list_by_server", SCOPE);
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(LOG_FILES));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(22);
  });

  test("firewall_rules_create_or_update forwards the body", async () => {
    const { fetch, calls } = mockFetch(() => json(FIREWALL_RULE, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "firewall_rules_create_or_update");
    if (!tool) {
      throw new Error("firewall_rules_create_or_update tool missing");
    }
    const result = await tool.handler({
      ...SCOPE,
      firewallRuleName: "rule1",
      body: { properties: { startIpAddress: "0.0.0.0", endIpAddress: "255.255.255.255" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}").properties.endIpAddress).toBe("255.255.255.255");
  });
});
