import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  AVAILABILITY,
  HUB,
  HUB_LIST,
  HUB_NAME,
  HUB_PATH,
  HUB_RULE_PATH,
  KEYS,
  LOCATION,
  NAMESPACE,
  NAMESPACE_LIST,
  NAMESPACE_NAME,
  NAMESPACE_PATH,
  NAMESPACE_RULE_PATH,
  PNS_CREDENTIALS,
  RESOURCE_GROUP,
  RULE,
  RULE_LIST,
  RULE_NAME,
  SUB_ID,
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

const NAMESPACE_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE_NAME } as const;
const HUB_PARAMS = { ...NAMESPACE_PARAMS, notificationHubName: HUB_NAME } as const;
const NAMESPACE_RULE_PARAMS = { ...NAMESPACE_PARAMS, authorizationRuleName: RULE_NAME } as const;
const HUB_RULE_PARAMS = { ...HUB_PARAMS, authorizationRuleName: RULE_NAME } as const;

const SPEC_ENDPOINTS: readonly string[] = [
  "POST /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability",
  "GET /subscriptions/{subscriptionId}/providers/Microsoft.NotificationHubs/namespaces",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
  "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/listKeys",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/checkNotificationHubAvailability",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules",
  "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}",
  "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}",
  "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/listKeys",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/AuthorizationRules/{authorizationRuleName}/regenerateKeys",
  "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.NotificationHubs/namespaces/{namespaceName}/notificationHubs/{notificationHubName}/pnsCredentials",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([...SPEC_ENDPOINTS]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SPEC_ENDPOINTS.length);
  });

  test("MCP tools mirror SDK_ENDPOINTS one-to-one", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const sdk = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path} ${entry.operationId}`));
    const mcp = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path} ${tool.operationId}`));
    expect(mcp).toEqual(sdk);
  });
});

describe("OrchidClient", () => {
  test("listAllNamespaces hits the subscription path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listAllNamespaces();
    expect(result.value?.[0]?.name).toBe(NAMESPACE_NAME);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.NotificationHubs/namespaces`
    );
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-03-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("getNamespace interpolates resource group and namespace name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.getNamespace(NAMESPACE_PARAMS);
    expect(result.sku).toEqual({ name: "Standard", tier: "Standard", capacity: 1 });
    expect(calls[0]?.url.pathname).toBe(NAMESPACE_PATH);
    expect(calls[0]?.method).toBe("GET");
  });

  test("createOrUpdateNamespace sends the PUT body as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const created = await client.createOrUpdateNamespace(NAMESPACE_PARAMS, {
      location: LOCATION,
      sku: { name: "Free" },
    });
    expect(created.name).toBe(NAMESPACE_NAME);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ location: LOCATION, sku: { name: "Free" } });
  });

  test("patchNamespace uses PATCH and deleteNamespace tolerates a 204 No Content response", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NAMESPACE, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const patched = await client.patchNamespace(NAMESPACE_PARAMS, { tags: { env: "prod" } });
    expect(patched.location).toBe(LOCATION);
    const deleted = await client.deleteNamespace(NAMESPACE_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
  });

  test("checkNamespaceAvailability posts the request body to the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json(AVAILABILITY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const result = await client.checkNamespaceAvailability({ name: NAMESPACE_NAME, location: LOCATION });
    expect(result.isAvailiable).toBe(false);
    expect(calls[0]?.url.pathname).toBe(
      `/subscriptions/${SUB_ID}/providers/Microsoft.NotificationHubs/checkNamespaceAvailability`
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: NAMESPACE_NAME, location: LOCATION });
  });

  test("notification hub CRUD dispatches to the hub paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith("/pnsCredentials")) return json(PNS_CREDENTIALS);
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (url.pathname.endsWith("notificationHubs")) return json(HUB_LIST);
      return json(HUB);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const hubs = await client.listNotificationHubs(NAMESPACE_PARAMS);
    expect(hubs.value?.[0]?.name).toBe(HUB_NAME);
    await client.getNotificationHub(HUB_PARAMS);
    await client.createOrUpdateNotificationHub(HUB_PARAMS, {
      location: LOCATION,
      properties: { name: HUB_NAME },
    });
    await client.deleteNotificationHub(HUB_PARAMS);
    const credentials = await client.getPnsCredentials(HUB_PARAMS);
    expect(credentials.properties?.wnsCredential?.properties?.packageSid).toBe("ms-app://s-1-15-2");
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "PUT", "DELETE", "POST"]);
    expect(calls[1]?.url.pathname).toBe(HUB_PATH);
    expect(calls[4]?.url.pathname).toBe(`${HUB_PATH}/pnsCredentials`);
  });

  test("namespace authorization rules round-trip through list, get, put, delete, listKeys and regenerateKeys", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith("/listKeys") || url.pathname.endsWith("/regenerateKeys")) return json(KEYS);
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      if (init?.method === "PUT") return json(RULE);
      if (url.pathname.endsWith("/AuthorizationRules")) return json(RULE_LIST);
      return json(RULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const rules = await client.listNamespaceAuthorizationRules(NAMESPACE_PARAMS);
    expect(rules.value).toHaveLength(1);
    await client.getNamespaceAuthorizationRule(NAMESPACE_RULE_PARAMS);
    await client.createOrUpdateNamespaceAuthorizationRule(NAMESPACE_RULE_PARAMS, {
      location: LOCATION,
      properties: { rights: ["Manage", "Send", "Listen"] },
    });
    await client.deleteNamespaceAuthorizationRule(NAMESPACE_RULE_PARAMS);
    const keys = await client.listNamespaceKeys(NAMESPACE_RULE_PARAMS);
    expect(keys.keyName).toBe(RULE_NAME);
    const regenerated = await client.regenerateNamespaceKeys(NAMESPACE_RULE_PARAMS, { policyKey: "Primary Key" });
    expect(regenerated.primaryKey).toBe("primary-key-value");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NAMESPACE_PATH}/AuthorizationRules`,
      NAMESPACE_RULE_PATH,
      NAMESPACE_RULE_PATH,
      NAMESPACE_RULE_PATH,
      `${NAMESPACE_RULE_PATH}/listKeys`,
      `${NAMESPACE_RULE_PATH}/regenerateKeys`,
    ]);
    expect(calls[5]?.body).toBe(JSON.stringify({ policyKey: "Primary Key" }));
  });

  test("notification hub authorization rules and pns credentials use the hub sub-paths", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith("/listKeys") || url.pathname.endsWith("/regenerateKeys")) return json(KEYS);
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (init?.method === "PUT") return json(RULE);
      if (url.pathname.endsWith("/AuthorizationRules")) return json(RULE_LIST);
      if (url.pathname.endsWith("/pnsCredentials")) return json(PNS_CREDENTIALS);
      return json(RULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await client.listNotificationHubAuthorizationRules(HUB_PARAMS);
    await client.getNotificationHubAuthorizationRule(HUB_RULE_PARAMS);
    await client.createOrUpdateNotificationHubAuthorizationRule(HUB_RULE_PARAMS, {
      location: LOCATION,
      properties: { rights: ["Listen"] },
    });
    await client.deleteNotificationHubAuthorizationRule(HUB_RULE_PARAMS);
    await client.listNotificationHubKeys(HUB_RULE_PARAMS);
    await client.regenerateNotificationHubKeys(HUB_RULE_PARAMS, { policyKey: "Secondary Key" });
    const pns = await client.getPnsCredentials(HUB_PARAMS);
    expect(pns.properties?.wnsCredential?.properties?.packageSid).toBe("ms-app://s-1-15-2");
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${HUB_PATH}/AuthorizationRules`,
      HUB_RULE_PATH,
      HUB_RULE_PATH,
      HUB_RULE_PATH,
      `${HUB_RULE_PATH}/listKeys`,
      `${HUB_RULE_PATH}/regenerateKeys`,
      `${HUB_PATH}/pnsCredentials`,
    ]);
  });

  test("checkNotificationHubAvailability and listNamespaces target their own scopes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.includes("checkNotificationHubAvailability") ? AVAILABILITY : NAMESPACE_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const availability = await client.checkNotificationHubAvailability(NAMESPACE_PARAMS, {
      name: HUB_NAME,
      location: LOCATION,
    });
    expect(availability.name).toBe(NAMESPACE_NAME);
    const namespaces = await client.listNamespaces(RESOURCE_GROUP);
    expect(namespaces.value).toHaveLength(1);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NAMESPACE_PATH}/checkNotificationHubAvailability`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.NotificationHubs/namespaces`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(HUB)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNotificationHub(HUB_PARAMS)).resolves.toEqual(HUB);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAllNamespaces().catch((err: unknown) => err);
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
    await expect(client.getNamespace(NAMESPACE_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllNamespaces()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/namespaces")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listAllNamespaces({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getNamespace(NAMESPACE_PARAMS);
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

  test("namespaces_list_all handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "namespaces_list_all");
    if (!tool) {
      throw new Error("namespaces_list_all tool missing");
    }
    const result = await tool.handler({ subscriptionId: SUB_ID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(NAMESPACE_LIST));
  });

  test("namespaces_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NotFound" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const invalid = await server.callTool("namespaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: "a",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("namespaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("namespace create, patch and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NAMESPACE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE_NAME };
    const created = await server.callTool("namespaces_create_or_update", {
      ...base,
      parameters: { location: LOCATION, sku: { name: "Standard" } },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(NAMESPACE_NAME);
    const patched = await server.callTool("namespaces_patch", { ...base, parameters: { tags: { a: "b" } } });
    expect(patched.isError).toBeUndefined();
    const deleted = await server.callTool("namespaces_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("hub create, get, delete and pns credential tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (url.pathname.endsWith("/pnsCredentials")) return json(PNS_CREDENTIALS);
      if (init?.method === "DELETE") return new Response(null, { status: 200 });
      return json(HUB);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      notificationHubName: HUB_NAME,
    };
    const created = await server.callTool("notification_hubs_create_or_update", {
      ...base,
      parameters: { location: LOCATION, properties: { name: HUB_NAME } },
    });
    expect(created.isError).toBeUndefined();
    await server.callTool("notification_hubs_get", base);
    const pns = await server.callTool("notification_hubs_get_pns_credentials", base);
    expect(pns.isError).toBeUndefined();
    await server.callTool("notification_hubs_delete", base);
    expect(calls.map((call) => call.method)).toEqual(["PUT", "GET", "POST", "DELETE"]);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      HUB_PATH,
      HUB_PATH,
      `${HUB_PATH}/pnsCredentials`,
      HUB_PATH,
    ]);
  });

  test("authorization rule key tools list and regenerate through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const keys = await server.callTool("namespaces_list_keys", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      authorizationRuleName: RULE_NAME,
    });
    expect(keys.isError).toBeUndefined();
    const regenerated = await server.callTool("notification_hubs_regenerate_keys", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      notificationHubName: HUB_NAME,
      authorizationRuleName: RULE_NAME,
      parameters: { policyKey: "Primary Key" },
    });
    expect(regenerated.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NAMESPACE_RULE_PATH}/listKeys`,
      `${HUB_RULE_PATH}/regenerateKeys`,
    ]);
  });

  test("hub and namespace list tools return typed payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      json(url.pathname.endsWith("notificationHubs") ? HUB_LIST : RULE_LIST)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const hubs = await server.callTool("notification_hubs_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
    });
    expect(JSON.parse(hubs.content[0]?.text ?? "{}").value[0].name).toBe(HUB_NAME);
    const rules = await server.callTool("notification_hubs_list_authorization_rules", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE_NAME,
      notificationHubName: HUB_NAME,
    });
    expect(rules.isError).toBeUndefined();
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NAMESPACE_PATH}/notificationHubs`,
      `${HUB_PATH}/AuthorizationRules`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
