import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  CONFIGURATION,
  CONFIGURATION_LIST,
  CONFIG_NAME,
  CONFIGURATION_PATH,
  DATABASE,
  DATABASE_LIST,
  DATABASE_NAME,
  DATABASE_PATH,
  FIREWALL_RULE,
  FIREWALL_RULE_LIST,
  FIREWALL_RULE_NAME,
  FIREWALL_RULE_PATH,
  LOCATION,
  NAME_AVAILABILITY,
  OPERATIONS,
  PERFORMANCE_TIERS,
  RESOURCE_GROUP,
  SECURITY_ALERT_POLICY,
  SERVER,
  SERVER_LIST,
  SERVER_NAME,
  SERVER_PATH,
  SUB_ID,
  VNET_RULE,
  VNET_RULE_LIST,
  VNET_RULE_NAME,
  VNET_RULE_PATH,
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

const SERVER_PARAMS = { resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME } as const;
const PROVIDER_PATH = "/providers/Microsoft.DBforPostgreSQL";
const SUBSCRIPTION_PATH = `/subscriptions/{subscriptionId}${PROVIDER_PATH}`;
const SERVER_TEMPLATE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}/servers/{serverName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      `GET ${PROVIDER_PATH}/operations`,
      `POST ${SUBSCRIPTION_PATH}/checkNameAvailability`,
      `GET ${SUBSCRIPTION_PATH}/locations/{locationName}/performanceTiers`,
      `GET ${SUBSCRIPTION_PATH}/servers`,
      `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}${PROVIDER_PATH}/servers`,
      `DELETE ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}`,
      `PATCH ${SERVER_TEMPLATE}`,
      `PUT ${SERVER_TEMPLATE}`,
      `GET ${SERVER_TEMPLATE}/Replicas`,
      `GET ${SERVER_TEMPLATE}/configurations`,
      `GET ${SERVER_TEMPLATE}/configurations/{configurationName}`,
      `PUT ${SERVER_TEMPLATE}/configurations/{configurationName}`,
      `GET ${SERVER_TEMPLATE}/databases`,
      `DELETE ${SERVER_TEMPLATE}/databases/{databaseName}`,
      `GET ${SERVER_TEMPLATE}/databases/{databaseName}`,
      `PUT ${SERVER_TEMPLATE}/databases/{databaseName}`,
      `GET ${SERVER_TEMPLATE}/firewallRules`,
      `DELETE ${SERVER_TEMPLATE}/firewallRules/{firewallRuleName}`,
      `GET ${SERVER_TEMPLATE}/firewallRules/{firewallRuleName}`,
      `PUT ${SERVER_TEMPLATE}/firewallRules/{firewallRuleName}`,
      `GET ${SERVER_TEMPLATE}/logFiles`,
      `POST ${SERVER_TEMPLATE}/restart`,
      `GET ${SERVER_TEMPLATE}/securityAlertPolicies/{securityAlertPolicyName}`,
      `PUT ${SERVER_TEMPLATE}/securityAlertPolicies/{securityAlertPolicyName}`,
      `GET ${SERVER_TEMPLATE}/virtualNetworkRules`,
      `DELETE ${SERVER_TEMPLATE}/virtualNetworkRules/{virtualNetworkRuleName}`,
      `GET ${SERVER_TEMPLATE}/virtualNetworkRules/{virtualNetworkRuleName}`,
      `PUT ${SERVER_TEMPLATE}/virtualNetworkRules/{virtualNetworkRuleName}`,
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(29);
  });
});

describe("OrchidClient", () => {
  test("listServers hits the subscription servers path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listServers();
    expect(result).toEqual(SERVER_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}${PROVIDER_PATH}/servers`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2017-12-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getServer interpolates resource group and server name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getServer(SERVER_PARAMS);
    expect(result.sku?.name).toBe("B_Gen4_1");
    expect(result.properties?.version).toBe("9.5");
    expect(calls[0]?.url.pathname).toBe(SERVER_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createServer sends the PUT body and updateServer uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = {
      location: "westus",
      properties: { createMode: "Default" as const, administratorLogin: "testuser", administratorLoginPassword: "secret123" },
      sku: { name: "B_Gen4_1", tier: "Basic" as const },
    };
    const created = await client.createServer(SERVER_PARAMS, body);
    expect(created.name).toBe(SERVER_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    await client.updateServer(SERVER_PARAMS, { tags: { ElasticServer: "1" }, sku: { name: "GP_Gen4_2" } });
    expect(calls[1]?.method).toBe("PATCH");
  });

  test("deleteServer and restartServer tolerate empty 200/202 responses", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 202 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(client.deleteServer(SERVER_PARAMS)).resolves.toBeUndefined();
    await expect(client.restartServer(SERVER_PARAMS)).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `DELETE ${SERVER_PATH}`,
      `POST ${SERVER_PATH}/restart`,
    ]);
  });

  test("configuration endpoints read and write the configuration sub-path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/configurations") ? json(CONFIGURATION_LIST) : json(CONFIGURATION)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const list = await client.listConfigurations(SERVER_PARAMS);
    expect(list.value?.[0]?.name).toBe(CONFIG_NAME);
    const child = { ...SERVER_PARAMS, childName: CONFIG_NAME };
    const one = await client.getConfiguration(child);
    expect(one.properties?.dataType).toBe("Boolean");
    await client.updateConfiguration(child, { properties: { value: "off" } });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SERVER_PATH}/configurations`,
      `GET ${CONFIGURATION_PATH}`,
      `PUT ${CONFIGURATION_PATH}`,
    ]);
  });

  test("database endpoints cover list, get, put and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      return url.pathname.endsWith("/databases") ? json(DATABASE_LIST) : json(DATABASE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const child = { ...SERVER_PARAMS, childName: DATABASE_NAME };
    const list = await client.listDatabases(SERVER_PARAMS);
    expect(list.value?.[0]?.properties?.charset).toBe("UTF8");
    await client.getDatabase(child);
    await client.createOrUpdateDatabase(child, DATABASE);
    await expect(client.deleteDatabase(child)).resolves.toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SERVER_PATH}/databases`,
      `GET ${DATABASE_PATH}`,
      `PUT ${DATABASE_PATH}`,
      `DELETE ${DATABASE_PATH}`,
    ]);
  });

  test("firewall rule endpoints cover list, get, put and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return url.pathname.endsWith("/firewallRules") ? json(FIREWALL_RULE_LIST) : json(FIREWALL_RULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const child = { ...SERVER_PARAMS, childName: FIREWALL_RULE_NAME };
    const list = await client.listFirewallRules(SERVER_PARAMS);
    expect(list.value?.[0]?.properties.startIpAddress).toBe("0.0.0.0");
    await client.getFirewallRule(child);
    await client.createOrUpdateFirewallRule(child, FIREWALL_RULE);
    await client.deleteFirewallRule(child);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SERVER_PATH}/firewallRules`,
      `GET ${FIREWALL_RULE_PATH}`,
      `PUT ${FIREWALL_RULE_PATH}`,
      `DELETE ${FIREWALL_RULE_PATH}`,
    ]);
  });

  test("virtual network rule endpoints cover list, get, put and delete", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      return url.pathname.endsWith("/virtualNetworkRules") ? json(VNET_RULE_LIST) : json(VNET_RULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const child = { ...SERVER_PARAMS, childName: VNET_RULE_NAME };
    const list = await client.listVirtualNetworkRules(SERVER_PARAMS);
    expect(list.value?.[0]?.name).toBe(VNET_RULE_NAME);
    await client.getVirtualNetworkRule(child);
    await client.createOrUpdateVirtualNetworkRule(child, VNET_RULE);
    await client.deleteVirtualNetworkRule(child);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SERVER_PATH}/virtualNetworkRules`,
      `GET ${VNET_RULE_PATH}`,
      `PUT ${VNET_RULE_PATH}`,
      `DELETE ${VNET_RULE_PATH}`,
    ]);
  });

  test("security alert policy endpoints read and write the policy sub-path", async () => {
    const { fetch, calls } = mockFetch(() => json(SECURITY_ALERT_POLICY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const child = { ...SERVER_PARAMS, childName: "Default" };
    const policy = await client.getSecurityAlertPolicy(child);
    expect(policy.properties?.state).toBe("Disabled");
    await client.createOrUpdateSecurityAlertPolicy(child, SECURITY_ALERT_POLICY);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${SERVER_PATH}/securityAlertPolicies/Default`,
      `PUT ${SERVER_PATH}/securityAlertPolicies/Default`,
    ]);
  });

  test("provider, subscription and location endpoints resolve their templates", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listOperations();
    await client.checkNameAvailability({ name: SERVER_NAME, type: "Microsoft.DBforPostgreSQL/servers" });
    await client.listPerformanceTiers(LOCATION);
    await client.listByResourceGroup(RESOURCE_GROUP);
    await client.listReplicas(SERVER_PARAMS);
    await client.listLogFiles(SERVER_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PROVIDER_PATH}/operations`,
      `POST /subscriptions/${SUB_ID}${PROVIDER_PATH}/checkNameAvailability`,
      `GET /subscriptions/${SUB_ID}${PROVIDER_PATH}/locations/${LOCATION}/performanceTiers`,
      `GET /subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}${PROVIDER_PATH}/servers`,
      `GET ${SERVER_PATH}/Replicas`,
      `GET ${SERVER_PATH}/logFiles`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(SERVER)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getServer(SERVER_PARAMS)).resolves.toEqual(SERVER);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listServers().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 3 });
    await expect(client.getServer(SERVER_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listServers()).rejects.toThrow("Malformed JSON response");
  });

  test("blocks path traversal, missing parameters and non-http base URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "../other" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: SUB_ID });
    expect(() => ftpClient.buildUrl("/servers")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listServers({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(SERVER));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getServer(SERVER_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(SDK_ENDPOINTS.length);
  });

  test("servers_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(SERVER_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "servers_list");
    if (!tool) {
      throw new Error("servers_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(SERVER_LIST));
  });

  test("servers_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("servers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: "AB",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("servers_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      serverName: SERVER_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("servers_create, servers_update and servers_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(SERVER)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME };
    const created = await server.callTool("servers_create", {
      ...base,
      server: {
        location: "westus",
        properties: { createMode: "Default", administratorLogin: "testuser", administratorLoginPassword: "secret123" },
      },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(SERVER_NAME);
    const updated = await server.callTool("servers_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("servers_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("child resource tools dispatch to the matching endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") {
        return new Response(null, { status: 200 });
      }
      if (url.pathname.endsWith("/configurations")) {
        return json(CONFIGURATION_LIST);
      }
      if (url.pathname.endsWith("/databases")) {
        return json(DATABASE_LIST);
      }
      if (url.pathname.endsWith("/firewallRules")) {
        return json(FIREWALL_RULE_LIST);
      }
      if (url.pathname.endsWith("/virtualNetworkRules")) {
        return json(VNET_RULE_LIST);
      }
      if (url.pathname.includes("/securityAlertPolicies/")) {
        return json(SECURITY_ALERT_POLICY);
      }
      if (url.pathname.includes("/databases/")) {
        return json(DATABASE);
      }
      if (url.pathname.includes("/firewallRules/")) {
        return json(FIREWALL_RULE);
      }
      if (url.pathname.includes("/configurations/")) {
        return json(CONFIGURATION);
      }
      return json(VNET_RULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME };
    const config = { ...base, childName: CONFIG_NAME };
    const database = { ...base, childName: DATABASE_NAME };
    const firewall = { ...base, childName: FIREWALL_RULE_NAME };
    const vnet = { ...base, childName: VNET_RULE_NAME };

    const configurations = await server.callTool("configurations_list_by_server", base);
    expect(configurations.isError).toBeUndefined();
    await server.callTool("configurations_get", config);
    await server.callTool("configurations_create_or_update", { ...config, configuration: CONFIGURATION });
    const databases = await server.callTool("databases_list_by_server", base);
    expect(databases.isError).toBeUndefined();
    await server.callTool("databases_get", database);
    await server.callTool("databases_create_or_update", { ...database, database: DATABASE });
    await server.callTool("databases_delete", database);
    const rules = await server.callTool("firewall_rules_list_by_server", base);
    expect(rules.isError).toBeUndefined();
    await server.callTool("firewall_rules_get", firewall);
    await server.callTool("firewall_rules_create_or_update", { ...firewall, firewallRule: FIREWALL_RULE });
    await server.callTool("firewall_rules_delete", firewall);
    const networks = await server.callTool("virtual_network_rules_list_by_server", base);
    expect(networks.isError).toBeUndefined();
    await server.callTool("virtual_network_rules_get", vnet);
    await server.callTool("virtual_network_rules_create_or_update", { ...vnet, virtualNetworkRule: VNET_RULE });
    await server.callTool("virtual_network_rules_delete", vnet);
    const policy = await server.callTool("server_security_alert_policies_get", { ...base, childName: "Default" });
    expect(policy.isError).toBeUndefined();
    const policyWrite = await server.callTool("server_security_alert_policies_create_or_update", {
      ...base,
      childName: "Default",
      securityAlertPolicy: SECURITY_ALERT_POLICY,
    });
    expect(policyWrite.isError).toBeUndefined();

    expect(calls).toHaveLength(16);
  });

  test("provider level tools dispatch to their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/operations")) {
        return json(OPERATIONS);
      }
      if (url.pathname.endsWith("/checkNameAvailability")) {
        return json(NAME_AVAILABILITY);
      }
      if (url.pathname.endsWith("/performanceTiers")) {
        return json(PERFORMANCE_TIERS);
      }
      if (url.pathname.endsWith("/restart")) {
        return new Response(null, { status: 200 });
      }
      return json(SERVER_LIST);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, serverName: SERVER_NAME };

    const operations = await server.callTool("operations_list", {});
    expect(operations.isError).toBeUndefined();
    const availability = await server.callTool("check_name_availability_execute", {
      subscriptionId: SUB_ID,
      name: SERVER_NAME,
    });
    expect(availability.isError).toBeUndefined();
    const tiers = await server.callTool("location_based_performance_tier_list", {
      subscriptionId: SUB_ID,
      locationName: LOCATION,
    });
    expect(tiers.isError).toBeUndefined();
    const byGroup = await server.callTool("servers_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(byGroup.isError).toBeUndefined();
    const replicas = await server.callTool("replicas_list_by_server", base);
    expect(replicas.isError).toBeUndefined();
    const logs = await server.callTool("log_files_list_by_server", base);
    expect(logs.isError).toBeUndefined();
    const restarted = await server.callTool("servers_restart", base);
    expect(restarted.isError).toBeUndefined();
    expect(restarted.content[0]?.text).toBe("null");

    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${PROVIDER_PATH}/operations`,
      `POST /subscriptions/${SUB_ID}${PROVIDER_PATH}/checkNameAvailability`,
      `GET /subscriptions/${SUB_ID}${PROVIDER_PATH}/locations/${LOCATION}/performanceTiers`,
      `GET /subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}${PROVIDER_PATH}/servers`,
      `GET ${SERVER_PATH}/Replicas`,
      `GET ${SERVER_PATH}/logFiles`,
      `POST ${SERVER_PATH}/restart`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.version).toBe("0.0.1");
  });
});
