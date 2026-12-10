import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import {
  AUTH_RULE,
  AUTH_RULE_LIST,
  HC_PATH,
  HYBRID,
  HYBRID_LIST,
  HYBRID_RESOURCE,
  KEYS,
  NAME_CHECK,
  NAMESPACE,
  NAMESPACE_LIST,
  NAMESPACE_RESOURCE,
  NS_PATH,
  OPERATIONS,
  RELAY,
  RESOURCE_GROUP,
  RULE,
  SUB_ID,
  WCF_LIST,
  WCF_RESOURCE,
  WR_PATH,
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

const NS_PARAMS = { resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE } as const;
const NS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(40);
    expect(keys).toContain("GET /providers/Microsoft.Relay/operations");
    expect(keys).toContain(
      `POST ${NS_TEMPLATE}/WcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/regenerateKeys`
    );
  });
});

describe("OrchidClient", () => {
  test("listOperations hits the provider operations path with api-version and bearer auth", async () => {
    const { fetch, calls } = mockFetch(() => json(OPERATIONS));
    const client = new OrchidClient({ fetch, accessToken: "token-123", subscriptionId: SUB_ID });
    const result = await client.listOperations();
    expect(result).toEqual(OPERATIONS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe("/providers/Microsoft.Relay/operations");
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2016-07-01");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("namespace CRUD interpolates path params and sends JSON bodies", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NAMESPACE_RESOURCE, 200)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const fetched = await client.getNamespace(NS_PARAMS);
    expect(fetched.name).toBe(NAMESPACE);
    const created = await client.createOrUpdateNamespace(NS_PARAMS, { location: "West US" });
    expect(created.sku).toEqual({ name: "Standard", tier: "Standard" });
    const updated = await client.updateNamespace(NS_PARAMS, { tags: { a: "b" } });
    expect(updated.location).toBe("West US");
    const deleted = await client.deleteNamespace(NS_PARAMS);
    expect(deleted).toBeUndefined();
    expect(calls.map((call) => call.method)).toEqual(["GET", "PUT", "PATCH", "DELETE"]);
    expect(calls.every((call) => call.url.pathname === NS_PATH)).toBe(true);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ location: "West US" });
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("namespace listings and name availability use the documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("CheckNameAvailability") ? json(NAME_CHECK) : json(NAMESPACE_LIST)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const all = await client.listNamespaces();
    expect(all.value).toHaveLength(1);
    const inGroup = await client.listNamespacesByResourceGroup(RESOURCE_GROUP);
    expect(inGroup.value?.[0]?.name).toBe(NAMESPACE);
    const availability = await client.checkNameAvailability({ name: NAMESPACE });
    expect(availability.nameAvailable).toBe(true);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `/subscriptions/${SUB_ID}/providers/Microsoft.Relay/Namespaces`,
      `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Relay/Namespaces`,
      `/subscriptions/${SUB_ID}/providers/Microsoft.Relay/CheckNameAvailability`,
    ]);
    expect(calls[2]?.method).toBe("POST");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ name: NAMESPACE });
  });

  test("namespace authorization rules including keys and regeneration", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("listKeys") || url.pathname.endsWith("regenerateKeys")) return json(KEYS);
      if (url.pathname.endsWith("AuthorizationRules")) return json(AUTH_RULE_LIST);
      return json(AUTH_RULE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const ruleParams = { ...NS_PARAMS, authorizationRuleName: RULE };
    const list = await client.listNamespaceAuthorizationRules(NS_PARAMS);
    expect(list.value?.[0]?.name).toBe(RULE);
    const posted = await client.postNamespaceAuthorizationRules(NS_PARAMS);
    expect(posted.value).toHaveLength(1);
    const got = await client.getNamespaceAuthorizationRule(ruleParams);
    expect(got.properties.rights).toEqual(["Listen", "Send"]);
    const rule: typeof AUTH_RULE = { properties: { rights: ["Listen"] } };
    await client.createOrUpdateNamespaceAuthorizationRule(ruleParams, rule);
    const keys = await client.listNamespaceKeys(ruleParams);
    expect(keys.keyName).toBe(RULE);
    const regenerated = await client.regenerateNamespaceKeys(ruleParams, { policyKey: "PrimaryKey" });
    expect(regenerated.primaryKey).toBe("primary-key-value");
    await client.postNamespaceAuthorizationRule(ruleParams);
    await client.deleteNamespaceAuthorizationRule(ruleParams);
    expect(calls.some((call) => call.url.pathname.endsWith(`/AuthorizationRules/${RULE}/listKeys`))).toBe(true);
    expect(calls.some((call) => call.url.pathname.endsWith(`/AuthorizationRules/${RULE}/regenerateKeys`))).toBe(true);
    const regenerateCall = calls.find((call) => call.url.pathname.endsWith("/regenerateKeys"));
    expect(JSON.parse(regenerateCall?.body ?? "{}")).toEqual({ policyKey: "PrimaryKey" });
  });

  test("hybrid connection lifecycle and authorization rules", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("ListKeys") || url.pathname.endsWith("regenerateKeys")) return json(KEYS);
      if (url.pathname.endsWith("authorizationRules")) return json(AUTH_RULE_LIST);
      if (url.pathname.includes("authorizationRules")) return json(AUTH_RULE);
      if (url.pathname.endsWith("HybridConnections")) return json(HYBRID_LIST);
      return json(HYBRID_RESOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const hybridParams = { ...NS_PARAMS, hybridConnectionName: HYBRID };
    const ruleParams = { ...hybridParams, authorizationRuleName: RULE };
    const list = await client.listHybridConnections(NS_PARAMS);
    expect(list.value?.[0]?.name).toBe(HYBRID);
    const got = await client.getHybridConnection(hybridParams);
    expect(got.properties?.requiresClientAuthorization).toBe(true);
    await client.createOrUpdateHybridConnection(hybridParams, { properties: { userMetadata: "x" } });
    await client.listHybridConnectionAuthorizationRules(hybridParams);
    await client.postHybridConnectionAuthorizationRules(hybridParams);
    await client.getHybridConnectionAuthorizationRule(ruleParams);
    await client.postHybridConnectionAuthorizationRule(ruleParams);
    await client.createOrUpdateHybridConnectionAuthorizationRule(ruleParams, AUTH_RULE);
    await client.listHybridConnectionKeys(ruleParams);
    await client.regenerateHybridConnectionKeys(ruleParams, { policyKey: "SecondaryKey" });
    await client.deleteHybridConnectionAuthorizationRule(ruleParams);
    await client.deleteHybridConnection(hybridParams);
    expect(calls[0]?.url.pathname).toBe(`${NS_PATH}/HybridConnections`);
    expect(calls[1]?.url.pathname).toBe(HC_PATH);
    expect(calls.filter((call) => call.url.pathname.endsWith("ListKeys"))).toHaveLength(1);
    expect(calls.at(-1)?.method).toBe("DELETE");
    expect(calls.at(-1)?.url.pathname).toBe(HC_PATH);
  });

  test("WCF relay lifecycle and authorization rules", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("ListKeys") || url.pathname.endsWith("regenerateKeys")) return json(KEYS);
      if (url.pathname.endsWith("authorizationRules")) return json(AUTH_RULE_LIST);
      if (url.pathname.includes("authorizationRules")) return json(AUTH_RULE);
      if (url.pathname.endsWith("WcfRelays")) return json(WCF_LIST);
      return json(WCF_RESOURCE);
    });
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const wcfParams = { ...NS_PARAMS, relayName: RELAY };
    const ruleParams = { ...wcfParams, authorizationRuleName: RULE };
    const list = await client.listWcfRelays(NS_PARAMS);
    expect(list.value?.[0]?.properties?.relayType).toBe("NetTcp");
    const got = await client.getWcfRelay(wcfParams);
    expect(got.name).toBe(RELAY);
    await client.createOrUpdateWcfRelay(wcfParams, { properties: { relayType: "Http" } });
    await client.listWcfRelayAuthorizationRules(wcfParams);
    await client.postWcfRelayAuthorizationRules(wcfParams);
    await client.getWcfRelayAuthorizationRule(ruleParams);
    await client.postWcfRelayAuthorizationRule(ruleParams);
    await client.createOrUpdateWcfRelayAuthorizationRule(ruleParams, AUTH_RULE);
    await client.listWcfRelayKeys(ruleParams);
    await client.regenerateWcfRelayKeys(ruleParams, { policyKey: "PrimaryKey" });
    await client.deleteWcfRelayAuthorizationRule(ruleParams);
    await client.deleteWcfRelay(wcfParams);
    expect(calls[0]?.url.pathname).toBe(`${NS_PATH}/WcfRelays`);
    expect(calls[1]?.url.pathname).toBe(WR_PATH);
    expect(calls.at(-1)?.url.pathname).toBe(WR_PATH);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "429" }, 429, { "Retry-After": "0" }) : json(NAMESPACE_RESOURCE)
    );
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNamespace(NS_PARAMS)).resolves.toEqual(NAMESPACE_RESOURCE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listNamespaces().catch((err: unknown) => err);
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
    await expect(client.getNamespace(NS_PARAMS)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listNamespaces()).rejects.toThrow("Malformed JSON response");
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
    expect(() => ftpClient.buildUrl("/operations")).toThrow("Unsupported protocol");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listNamespaces({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("resolves a lazily refreshed token once per request", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE_RESOURCE));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.getNamespace(NS_PARAMS);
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

  test("namespaces_list handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json(NAMESPACE_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const tool = tools.find((entry) => entry.name === "namespaces_list");
    if (!tool) {
      throw new Error("namespaces_list tool missing");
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
      namespaceName: "abc",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("namespaces_get", {
      subscriptionId: SUB_ID,
      resourceGroupName: RESOURCE_GROUP,
      namespaceName: NAMESPACE,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("namespace create, update and delete round-trip through the SDK", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json(NAMESPACE_RESOURCE)
    );
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE };
    const created = await server.callTool("namespaces_create_or_update", {
      ...base,
      namespace: { location: "West US" },
    });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").name).toBe(NAMESPACE);
    const updated = await server.callTool("namespaces_update", { ...base, parameters: { tags: { a: "b" } } });
    expect(updated.isError).toBeUndefined();
    const deleted = await server.callTool("namespaces_delete", base);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("null");
    expect(calls.map((call) => call.method)).toEqual(["PUT", "PATCH", "DELETE"]);
  });

  test("keys, hybrid and WCF tools dispatch to the right endpoints", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      if (init?.method === "DELETE") return new Response(null, { status: 204 });
      if (url.pathname.endsWith("ListKeys") || url.pathname.endsWith("regenerateKeys")) return json(KEYS);
      if (url.pathname.endsWith("HybridConnections")) return json(HYBRID_LIST);
      if (url.pathname.endsWith("WcfRelays")) return json(WCF_LIST);
      if (url.pathname.includes("HybridConnections")) return json(HYBRID_RESOURCE);
      if (url.pathname.includes("WcfRelays")) return json(WCF_RESOURCE);
      return json(AUTH_RULE);
    });
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const base = { subscriptionId: SUB_ID, resourceGroupName: RESOURCE_GROUP, namespaceName: NAMESPACE };
    await server.callTool("namespaces_list_keys", { ...base, authorizationRuleName: RULE });
    await server.callTool("namespaces_regenerate_keys", {
      ...base,
      authorizationRuleName: RULE,
      parameters: { policyKey: "PrimaryKey" },
    });
    const hybrid = await server.callTool("hybrid_connections_list_by_namespace", base);
    expect(hybrid.isError).toBeUndefined();
    const wcf = await server.callTool("wcf_relays_list_by_namespace", base);
    expect(wcf.isError).toBeUndefined();
    const hybridKeys = await server.callTool("hybrid_connections_list_keys", {
      ...base,
      hybridConnectionName: HYBRID,
      authorizationRuleName: RULE,
    });
    expect(hybridKeys.isError).toBeUndefined();
    expect(JSON.parse(hybridKeys.content[0]?.text ?? "{}").keyName).toBe(RULE);
    expect(calls.map((call) => call.url.pathname)).toEqual([
      `${NS_PATH}/AuthorizationRules/${RULE}/listKeys`,
      `${NS_PATH}/AuthorizationRules/${RULE}/regenerateKeys`,
      `${NS_PATH}/HybridConnections`,
      `${NS_PATH}/WcfRelays`,
      `${HC_PATH}/authorizationRules/${RULE}/ListKeys`,
    ]);
  });

  test("unknown tools return an error result and listTools enumerates every endpoint", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
