import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  ACCESS_KEYS,
  CACHE,
  CACHE_LIST,
  CACHE_NAME,
  CACHE_PATH,
  FIREWALL_RULE,
  FIREWALL_RULE_LIST,
  FORCE_REBOOT,
  LINKED_NAME,
  LINKED_SERVER,
  LINKED_SERVER_LIST,
  OPERATIONS,
  PATCH_SCHEDULE,
  PATCH_SCHEDULE_LIST,
  RESOURCE_GROUP,
  RULE_NAME,
  SUB_ID,
  UPGRADE_NOTIFICATIONS,
} from "./fixtures";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type MockHandler = (url: URL, init: RequestInit | undefined, call: number) => Response;

function mockFetch(handler: MockHandler): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url,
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

const CACHE_PARAMS = { resourceGroupName: RESOURCE_GROUP, name: CACHE_NAME } as const;
const SUBSCRIPTION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.Cache";
const RESOURCE_GROUP_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Cache`;

describe("SDK endpoint manifest", () => {
  test("covers all 26 OpenAPI operations with unique method/path pairs", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(26);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(26);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/providers/Microsoft.Cache/operations",
      operationId: "Operations_List",
    });
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "LinkedServer_Create")).toBe(true);
    expect(SDK_ENDPOINTS.some((entry) => entry.operationId === "PatchSchedules_Delete")).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listRedis hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listRedis();
    expect(result).toEqual(CACHE_LIST);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Cache/Redis`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("listOperations reads the provider operations path", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result.value).toHaveLength(1);
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Cache/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2018-03-01");
  });

  test("getRedis interpolates the resource group and cache name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getRedis(CACHE_PARAMS);
    expect(result.properties.sku?.name).toBe("Standard");
    expect(calls[0]?.url.pathname).toBe(CACHE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createRedis sends the PUT body as JSON and returns the created resource", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const body = {
      location: "West US",
      properties: { sku: { name: "Standard", family: "C", capacity: 1 } },
    } as const;
    const created = await client.createRedis(CACHE_PARAMS, body);
    expect(created.name).toBe(CACHE_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
  });

  test("updateRedis uses PATCH and deleteRedis tolerates a 204 response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CACHE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const updated = await client.updateRedis(CACHE_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("West US");
    const deleted = await client.deleteRedis(CACHE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[1]?.url.pathname).toBe(CACHE_PATH);
  });

  test("firewall rule CRUD hits the nested firewallRules paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      return json(url.pathname.endsWith("/firewallRules") ? FIREWALL_RULE_LIST : FIREWALL_RULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RESOURCE_GROUP, cacheName: CACHE_NAME, ruleName: RULE_NAME };
    const listed = await client.listFirewallRules(CACHE_NAME, RESOURCE_GROUP);
    expect(listed.value).toHaveLength(1);
    await client.getFirewallRule(params);
    await client.createOrUpdateFirewallRule(params, { properties: { startIP: "1.1.1.1", endIP: "1.1.1.2" } });
    await client.deleteFirewallRule(params);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${RESOURCE_GROUP_PATH}/Redis/${CACHE_NAME}/firewallRules`,
      `GET ${CACHE_PATH}/firewallRules/${RULE_NAME}`,
      `PUT ${CACHE_PATH}/firewallRules/${RULE_NAME}`,
      `DELETE ${CACHE_PATH}/firewallRules/${RULE_NAME}`,
    ]);
  });

  test("patch schedule list, get, put and delete use the default path segment", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      return json(url.pathname.endsWith("/patchSchedules") ? PATCH_SCHEDULE_LIST : PATCH_SCHEDULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listPatchSchedulesByRedisResource(CACHE_NAME, RESOURCE_GROUP);
    await client.getPatchSchedule(CACHE_PARAMS);
    await client.createOrUpdatePatchSchedule(CACHE_PARAMS, PATCH_SCHEDULE);
    await client.deletePatchSchedule(CACHE_PARAMS);
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `GET ${CACHE_PATH}/patchSchedules`,
      `GET ${CACHE_PATH}/patchSchedules/default`,
      `PUT ${CACHE_PATH}/patchSchedules/default`,
      `DELETE ${CACHE_PATH}/patchSchedules/default`,
    ]);
  });

  test("linked server list, get, create and delete dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("/linkedServers")) return json(LINKED_SERVER_LIST);
      return json(LINKED_SERVER, init?.method === "PUT" ? 201 : 200);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const params = { resourceGroupName: RESOURCE_GROUP, name: CACHE_NAME, linkedServerName: LINKED_NAME };
    const listed = await client.listLinkedServers(CACHE_PARAMS);
    expect(listed.value?.[0]?.properties?.serverRole).toBe("Secondary");
    await client.getLinkedServer(params);
    await client.createLinkedServer(params, {
      properties: {
        linkedRedisCacheId: "/subscriptions/x/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache2",
        linkedRedisCacheLocation: "West US",
        serverRole: "Secondary",
      },
    });
    await client.deleteLinkedServer(params);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
    expect(calls[3]?.url.pathname).toBe(`${CACHE_PATH}/linkedServers/${LINKED_NAME}`);
  });

  test("key operations post to listKeys and regenerateKey", async () => {
    const { fetch, calls } = mockFetch(() => json(ACCESS_KEYS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const keys = await client.listKeys(CACHE_PARAMS);
    expect(keys.primaryKey).toBe("primary-1");
    const regenerated = await client.regenerateKey(CACHE_PARAMS, { keyType: "Primary" });
    expect(regenerated.secondaryKey).toBe("secondary-1");
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${CACHE_PATH}/listKeys`,
      `POST ${CACHE_PATH}/regenerateKey`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyType: "Primary" });
  });

  test("forceReboot, exportData and importData post their bodies", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/forceReboot") ? json(FORCE_REBOOT) : new Response(null, { status: 202 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const reboot = await client.forceReboot(CACHE_PARAMS, { rebootType: "AllNodes" });
    expect(reboot.message).toBe("reboot operation enqueued");
    await client.exportData(CACHE_PARAMS, { container: "exports", prefix: "backup" });
    await client.importData(CACHE_PARAMS, { files: ["https://blob/one.rdb"] });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CACHE_PATH}/forceReboot`,
      `${CACHE_PATH}/export`,
      `${CACHE_PATH}/import`,
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ container: "exports", prefix: "backup" });
  });

  test("listUpgradeNotifications sends the required history query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(UPGRADE_NOTIFICATIONS));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.listUpgradeNotifications(CACHE_PARAMS, 5000);
    expect(result.value?.[0]?.name).toBe("notification1");
    expect(calls[0]?.url.searchParams.get("history")).toBe("5000");
    expect(calls[0]?.url.pathname).toBe(`${CACHE_PATH}/listUpgradeNotifications`);
  });

  test("checkNameAvailability posts the body to the subscription scoped path", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNameAvailability({ name: CACHE_NAME, type: "Microsoft.Cache/redis" });
    expect(result).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(`/subscriptions/${SUB_ID}/providers/Microsoft.Cache/CheckNameAvailability`);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: CACHE_NAME, type: "Microsoft.Cache/redis" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(CACHE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRedis(CACHE_PARAMS)).resolves.toEqual(CACHE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listRedis().catch((err: unknown) => err);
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
    await expect(client.getRedis(CACHE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRedis()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/Redis")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in configured header values", async () => {
    const { fetch } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(client.listRedis()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listRedis({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getRedis(CACHE_PARAMS);
    expect(refreshes).toBe(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("honours the api-version override per call", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_LIST));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listRedis({ apiVersion: "2019-07-01" });
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2019-07-01");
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

  test("tool paths match the OpenAPI path templates exactly", () => {
    const specPaths = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(specPaths.has(`${tool.method} ${tool.path}`)).toBe(true);
    }
    const operations = MCP_TOOLS.find((tool) => tool.name === "operations_list");
    expect(operations?.path).toBe("/providers/Microsoft.Cache/operations");
    expect(operations?.method).toBe("GET");
    const sub = MCP_TOOLS.find((tool) => tool.name === "redis_check_name_availability");
    expect(sub?.path).toBe(`${SUBSCRIPTION_BASE}/CheckNameAvailability`);
    expect(sub?.method).toBe("POST");
  });

  test("redis_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(CACHE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "redis_list");
    if (!tool) {
      throw new Error("redis_list tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(CACHE_LIST));
  });

  test("redis_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("redis_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: "",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("redis_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      name: CACHE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("redis_create, redis_update and redis_delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(CACHE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, name: CACHE_NAME };
    const created = await server.callTool("redis_create", {
      ...base,
      parameters: {
        location: "West US",
        properties: { sku: { name: "Standard", family: "C", capacity: 1 } },
      },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(CACHE_NAME);
    const updated = await server.callTool("redis_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("redis_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("firewall rule tools dispatch to the nested endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      return json(url.pathname.endsWith("/firewallRules") ? FIREWALL_RULE_LIST : FIREWALL_RULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
      ruleName: RULE_NAME,
    };
    await server.callTool("firewall_rules_list_by_redis_resource", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
    });
    const fetched = await server.callTool("firewall_rules_get", base);
    expect(fetched.isError).toBeUndefined();
    const put = await server.callTool("firewall_rules_create_or_update", {
      ...base,
      properties: { startIP: "192.168.1.1", endIP: "192.168.1.4" },
    });
    expect(put.isError).toBeUndefined();
    await server.callTool("firewall_rules_delete", base);
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE"]);
  });

  test("patch schedule and linked server tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.includes("linkedServers")) return json(LINKED_SERVER);
      if (url.pathname.endsWith("/patchSchedules")) return json(PATCH_SCHEDULE_LIST);
      return json(PATCH_SCHEDULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, name: CACHE_NAME };
    await server.callTool("patch_schedules_list_by_redis_resource", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      cacheName: CACHE_NAME,
    });
    await server.callTool("patch_schedules_get", base);
    const put = await server.callTool("patch_schedules_create_or_update", {
      ...base,
      parameters: { properties: PATCH_SCHEDULE.properties },
    });
    expect(put.isError).toBeUndefined();
    await server.callTool("linked_server_list", base);
    const linked = await server.callTool("linked_server_get", { ...base, linkedServerName: LINKED_NAME });
    expect(linked.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CACHE_PATH}/patchSchedules`,
      `${CACHE_PATH}/patchSchedules/default`,
      `${CACHE_PATH}/patchSchedules/default`,
      `${CACHE_PATH}/linkedServers`,
      `${CACHE_PATH}/linkedServers/${LINKED_NAME}`,
    ]);
  });

  test("key, reboot, export, import and notification tools dispatch correctly", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/forceReboot")) return json(FORCE_REBOOT);
      if (url.pathname.endsWith("/listKeys") || url.pathname.endsWith("/regenerateKey")) return json(ACCESS_KEYS);
      if (url.pathname.endsWith("/listUpgradeNotifications")) return json(UPGRADE_NOTIFICATIONS);
      return new Response(null, { status: 202 });
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, name: CACHE_NAME };
    const keys = await server.callTool("redis_list_keys", base);
    expect(keys.isError).toBeUndefined();
    await server.callTool("redis_regenerate_key", { ...base, parameters: { keyType: "Secondary" } });
    const reboot = await server.callTool("redis_force_reboot", { ...base, parameters: { rebootType: "AllNodes" } });
    expect(reboot.content[0]?.text).toBe(JSON.stringify(FORCE_REBOOT));
    await server.callTool("redis_export_data", { ...base, parameters: { container: "c", prefix: "p" } });
    await server.callTool("redis_import_data", { ...base, parameters: { files: ["f.rdb"] } });
    await server.callTool("redis_list_upgrade_notifications", { ...base, history: 5000 });
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${CACHE_PATH}/listKeys`,
      `${CACHE_PATH}/regenerateKey`,
      `${CACHE_PATH}/forceReboot`,
      `${CACHE_PATH}/export`,
      `${CACHE_PATH}/import`,
      `${CACHE_PATH}/listUpgradeNotifications`,
    ]);
  });

  test("linked server create and delete plus patch schedule delete run through the server", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 200 }) : json(LINKED_SERVER, 201)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, name: CACHE_NAME };
    const created = await server.callTool("linked_server_create", {
      ...base,
      linkedServerName: LINKED_NAME,
      parameters: {
        properties: {
          linkedRedisCacheId: "/subscriptions/x/resourceGroups/rg1/providers/Microsoft.Cache/Redis/cache2",
          linkedRedisCacheLocation: "West US",
          serverRole: "Secondary",
        },
      },
    });
    expect(created.isError).toBeUndefined();
    await server.callTool("linked_server_delete", { ...base, linkedServerName: LINKED_NAME });
    await server.callTool("patch_schedules_delete", base);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "DELETE", "DELETE"]);
  });

  test("operations and name availability tools hit their endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json(OPERATIONS) : new Response(null, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const ops = await server.callTool("operations_list", {});
    expect(ops.isError).toBeUndefined();
    expect(JSON.parse(ops.content[0]?.text ?? "{}").value).toHaveLength(1);
    const check = await server.callTool("redis_check_name_availability", {
      subscriptionId: SUB_ID,
      name: CACHE_NAME,
      type: "Microsoft.Cache/redis",
    });
    expect(check.isError).toBeUndefined();
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      "GET /providers/Microsoft.Cache/operations",
      `POST /subscriptions/${SUB_ID}/providers/Microsoft.Cache/CheckNameAvailability`,
    ]);
  });

  test("redis_list_by_resource_group scopes the listing to one resource group", async () => {
    const { fetch, calls } = mockFetch(() => json(CACHE_LIST));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool("redis_list_by_resource_group", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Cache/Redis`
    );
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
