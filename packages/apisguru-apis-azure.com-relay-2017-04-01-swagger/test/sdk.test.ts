import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AccessKeys,
  type AuthorizationRule,
  type FetchLike,
  type RelayNamespace,
  type WcfRelay,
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

const NAMESPACE: RelayNamespace = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Relay/namespaces/ns-relay-01",
  location: "West US",
  name: "ns-relay-01",
  properties: {
    provisioningState: "Succeeded",
    serviceBusEndpoint: "https://ns-relay-01.servicebus.windows.net:443/",
  },
  sku: { name: "Standard", tier: "Standard" },
  tags: { tag1: "value1" },
  type: "Microsoft.Relay/Namespaces",
};

const RULE: AuthorizationRule = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Relay/namespaces/ns-relay-01/authorizationRules/rule-01",
  name: "rule-01",
  properties: { rights: ["Listen", "Send"] },
  type: "Microsoft.Relay/Namespaces/AuthorizationRules",
};

const KEYS: AccessKeys = {
  keyName: "rule-01",
  primaryKey: "primary-key-value",
  secondaryKey: "secondary-key-value",
};

const RELAY: WcfRelay = {
  id: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Relay/namespaces/ns-relay-01/wcfRelays/relay-01",
  name: "relay-01",
  properties: { relayType: "NetTcp", requiresTransportSecurity: true },
  type: "Microsoft.Relay/WcfRelays",
};

const BASE_PARAMS = {
  subscriptionId: "sub",
  resourceGroupName: "rg",
  namespaceName: "ns-relay-01",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique method/path pair", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    expect(keys).toContain("GET /providers/Microsoft.Relay/operations");
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/providers/Microsoft.Relay/checkNameAvailability"
    );
    expect(keys).toContain(
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}"
    );
    expect(keys).toContain(
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Relay/namespaces/{namespaceName}/wcfRelays/{relayName}/authorizationRules/{authorizationRuleName}/regenerateKeys"
    );
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("operationsList hits the operations path with api-version", async () => {
    const payload = { value: [{ name: "Microsoft.Relay/namespaces/write" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.operationsList();
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Relay/operations");
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("namespacesGet interpolates and encodes path params", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE));
    const client = createClient({ fetch });
    const result = await client.namespacesGet({
      subscriptionId: "sub id",
      resourceGroupName: "rg/1",
      namespaceName: "ns-relay-01",
    });
    expect(result).toEqual(NAMESPACE);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub%20id/resourceGroups/rg%2F1/providers/Microsoft.Relay/namespaces/ns-relay-01"
    );
    expect(url.searchParams.get("api-version")).toBe("2017-04-01");
  });

  test("namespacesCreateOrUpdate issues PUT with a JSON body and bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(NAMESPACE, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.namespacesCreateOrUpdate(BASE_PARAMS, NAMESPACE);
    expect(result).toEqual(NAMESPACE);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(NAMESPACE);
  });

  test("namespacesCheckNameAvailability posts the body to the subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ nameAvailable: true, reason: "None" }));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesCheckNameAvailability(
      { subscriptionId: "sub" },
      { name: "ns-relay-01" }
    );
    expect(result.nameAvailable).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/providers/Microsoft.Relay/checkNameAvailability"
    );
  });

  test("namespacesListKeys posts to listKeys and returns connection strings", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesListKeys({ ...BASE_PARAMS, authorizationRuleName: "rule-01" });
    expect(result).toEqual(KEYS);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Relay/namespaces/ns-relay-01/authorizationRules/rule-01/listKeys"
    );
  });

  test("namespacesRegenerateKeys posts the key type body", async () => {
    const { fetch, calls } = mockFetch(() => json(KEYS));
    const client = new OrchidClient({ fetch });
    await client.namespacesRegenerateKeys(
      { ...BASE_PARAMS, authorizationRuleName: "rule-01" },
      { keyType: "PrimaryKey" }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ keyType: "PrimaryKey" });
  });

  test("namespacesDelete tolerates an empty 200 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new OrchidClient({ fetch });
    const result = await client.namespacesDelete(BASE_PARAMS);
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("hybridConnectionsCreateOrUpdate and wcfRelaysGet target their own resources", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("wcfRelays") ? json(RELAY) : json({ name: "hc-01" })
    );
    const client = new OrchidClient({ fetch });
    await client.hybridConnectionsCreateOrUpdate(
      { ...BASE_PARAMS, hybridConnectionName: "hc-01" },
      { requiresClientAuthorization: true }
    );
    const relay = await client.wcfRelaysGet({ ...BASE_PARAMS, relayName: "relay-01" });
    expect(relay).toEqual(RELAY);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Relay/namespaces/ns-relay-01/hybridConnections/hc-01"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.Relay/namespaces/ns-relay-01/wcfRelays/relay-01"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RULE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.namespacesGetAuthorizationRule({ ...BASE_PARAMS, authorizationRuleName: "rule-01" })
    ).resolves.toEqual(RULE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ServiceUnavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ServiceUnavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "NotFound" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.wcfRelaysGet({ ...BASE_PARAMS, relayName: "relay-01" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.operationsList()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/providers/Microsoft.Relay/operations")).toThrow("Unsupported protocol");
    const client = new OrchidClient();
    expect(() => client.namespacesGet({ ...BASE_PARAMS, subscriptionId: "" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "bad\r\nX-Injected: 1" });
    await expect(client.operationsList()).rejects.toThrow("Invalid CRLF sequence in header value");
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
    expect(keys).toHaveLength(34);
    expect(new Set(keys).size).toBe(34);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operations_list handler executes the SDK call", async () => {
    const payload = { value: [{ name: "Microsoft.Relay/namespaces/read" }] };
    const { fetch } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "operations_list");
    if (!tool) {
      throw new Error("operations_list tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("namespaces_list_by_resource_group validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("namespaces_list_by_resource_group", { subscriptionId: "sub" });
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("namespaces_list_by_resource_group", {
      subscriptionId: "sub",
      resourceGroupName: "rg",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("wcf_relays_list_keys returns serialized keys and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(KEYS)).fetch }));
    const ok = await server.callTool("wcf_relays_list_keys", {
      ...BASE_PARAMS,
      relayName: "relay-01",
      authorizationRuleName: "rule-01",
    });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe(JSON.stringify(KEYS));
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(34);
  });

  test("hybrid_connections_delete handler deletes and serializes the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "hybrid_connections_delete");
    if (!tool) {
      throw new Error("hybrid_connections_delete tool missing");
    }
    const result = await tool.handler({ ...BASE_PARAMS, hybridConnectionName: "hc-01" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
