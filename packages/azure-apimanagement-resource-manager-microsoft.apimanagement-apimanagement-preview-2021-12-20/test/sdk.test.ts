import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SubscriptionClient,
  createClient,
  type ClientOptions,
  type FetchLike,
  type SubscriptionContract,
  type SubscriptionUpdateParameters,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

const BASE_OPTIONS: ClientOptions = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  serviceName: "apimService1",
};

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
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

function client(fetchImpl: FetchLike, overrides: Partial<ClientOptions> = {}): SubscriptionClient {
  return new SubscriptionClient({ ...BASE_OPTIONS, fetch: fetchImpl, maxRetries: 0, ...overrides });
}

const SID = "5a3d0e1c-0000-4000-8000-000000000001";
const SUBSCRIPTIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const SUBSCRIPTION_TEMPLATE = `${SUBSCRIPTIONS_TEMPLATE}/{sid}`;
const SUBSCRIPTION_PREFIX =
  "/subscriptions/subid/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1/subscriptions";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(9);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain(`GET ${SUBSCRIPTIONS_TEMPLATE}`);
    expect(keys).toContain(`DELETE ${SUBSCRIPTION_TEMPLATE}`);
    expect(keys).toContain(`GET ${SUBSCRIPTION_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${SUBSCRIPTION_TEMPLATE}`);
    expect(keys).toContain(`PATCH ${SUBSCRIPTION_TEMPLATE}`);
    expect(keys).toContain(`PUT ${SUBSCRIPTION_TEMPLATE}`);
    expect(keys).toContain(`POST ${SUBSCRIPTION_TEMPLATE}/regeneratePrimaryKey`);
    expect(keys).toContain(`POST ${SUBSCRIPTION_TEMPLATE}/regenerateSecondaryKey`);
    expect(keys).toContain(`POST ${SUBSCRIPTION_TEMPLATE}/listSecrets`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SubscriptionClient", () => {
  test("listSubscriptions forwards OData paging and api-version", async () => {
    const payload = { value: [{ name: SID, properties: { displayName: "Product subscription" } }], nextLink: "" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const result = await client(fetch).listSubscriptions({ filter: "state eq 'active'", top: 5, skip: 2 });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe(SUBSCRIPTION_PREFIX);
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
  });

  test("getSubscription resolves the sid path parameter", async () => {
    const entity: SubscriptionContract = { name: SID, properties: { state: "active", displayName: "sub" } };
    const { fetch, calls } = mockFetch(() => json(entity));
    const result = await client(fetch).getSubscription(SID);
    expect(result).toEqual(entity);
    expect(calls[0]?.url).toBe(
      `https://management.azure.com${SUBSCRIPTION_PREFIX}/${SID}?api-version=2021-12-01-preview`
    );
  });

  test("createOrUpdateSubscription sends JSON body, If-Match and notify/appType query", async () => {
    const created: SubscriptionContract = { name: SID, properties: { state: "submitted" } };
    const { fetch, calls } = mockFetch(() => json(created, 201, { ETag: "\"abc\"" }));
    const body = { properties: { ownerId: "/users/u1", scope: "/products/p1", displayName: "sub" } };
    const result = await client(fetch).createOrUpdateSubscription(SID, body, {
      ifMatch: "*",
      notify: true,
      appType: "developerPortal",
    });
    expect(result).toEqual(created);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(url.searchParams.get("notify")).toBe("true");
    expect(url.searchParams.get("appType")).toBe("developerPortal");
  });

  test("deleteSubscription sends If-Match and tolerates an empty body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    await client(fetch).deleteSubscription(SID, { ifMatch: "*" });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.url).toContain(`${SUBSCRIPTION_PREFIX}/${SID}?api-version=2021-12-01-preview`);
  });

  test("getSubscriptionEntityTag reads the ETag response header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"5d1b1c40\"" } }));
    const result = await client(fetch).getSubscriptionEntityTag(SID);
    expect(result.etag).toBe("\"5d1b1c40\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("updateSubscription sends PATCH with If-Match and body", async () => {
    const updated: SubscriptionContract = { name: SID, properties: { state: "active" } };
    const { fetch, calls } = mockFetch(() => json(updated));
    const body: SubscriptionUpdateParameters = { properties: { state: "active" } };
    const result = await client(fetch).updateSubscription(SID, body, "*");
    expect(result).toEqual(updated);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
  });

  test("regenerate key and listSecrets hit the right sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets")
        ? json({ key1: "primary-key", key2: "secondary-key" })
        : new Response(null, { status: 204 })
    );
    const sdk = client(fetch);
    await sdk.regeneratePrimaryKey(SID);
    await sdk.regenerateSecondaryKey(SID);
    const secrets = await sdk.listSubscriptionSecrets(SID);
    expect(secrets.key1).toBe("primary-key");
    expect(calls[0]?.url).toContain(`${SUBSCRIPTION_PREFIX}/${SID}/regeneratePrimaryKey`);
    expect(calls[1]?.url).toContain(`${SUBSCRIPTION_PREFIX}/${SID}/regenerateSecondaryKey`);
    expect(calls[2]?.url).toContain(`${SUBSCRIPTION_PREFIX}/${SID}/listSecrets`);
    expect(calls[2]?.method).toBe("POST");
  });

  test("sends a bearer token from a static token or async provider", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await client(fetch, { accessToken: "static-token" }).getSubscription(SID);
    await client(fetch, { getAccessToken: () => "dynamic-token" }).getSubscription(SID);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer static-token");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer dynamic-token");
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "throttled" } }, 429, { "Retry-After": "0" }) : json({ name: SID })
    );
    const result = await client(fetch, { maxRetries: 2, baseDelayMs: 1 }).getSubscription(SID);
    expect(result.name).toBe(SID);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unavailable" } }, 503));
    const error = await client(fetch, { maxRetries: 1, baseDelayMs: 1 })
      .getSubscription(SID)
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "Unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    await expect(client(fetch, { maxRetries: 3 }).getSubscription(SID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(client(fetch).getSubscription(SID)).rejects.toThrow("Malformed JSON response");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    await expect(client(fetchImpl).getSubscription(SID, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks path traversal and unsupported protocols", () => {
    const sdk = client(globalThis.fetch);
    expect(() => sdk.buildUrl(`${SUBSCRIPTION_PREFIX}/{sid}`, { sid: "../../secrets" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => sdk.buildUrl(`${SUBSCRIPTION_PREFIX}/{sid}`, { sid: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => sdk.buildUrl(`${SUBSCRIPTION_PREFIX}/{sid}`)).toThrow("Missing required path parameter");
    expect(() => client(globalThis.fetch, { baseUrl: "ftp://example.test" }).buildUrl(SUBSCRIPTION_PREFIX)).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(client(fetch).deleteSubscription(SID, { ifMatch: "*\r\nX-Injected: 1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("createClient factory requires subscription, resource group and service", () => {
    expect(createClient({ ...BASE_OPTIONS, fetch: globalThis.fetch })).toBeInstanceOf(SubscriptionClient);
    expect(() => new SubscriptionClient({ subscriptionId: "", resourceGroupName: "rg", serviceName: "svc" })).toThrow(
      "subscriptionId, resourceGroupName and serviceName are required"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: SID, properties: { displayName: "sub" } }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "subscription_get");
    if (!tool) {
      throw new Error("subscription_get tool missing");
    }
    const result = await tool.handler({ sid: SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("sub");
  });

  test("subscription_create_or_update validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "conflict" } }, 409));
    const server = createMcpServer(client(fetch));
    const invalid = await server.callTool("subscription_create_or_update", {
      sid: SID,
      properties: { ownerId: "/users/u1" },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscription_create_or_update", {
      sid: SID,
      properties: { ownerId: "/users/u1", scope: "/products/p1" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("409:")).toBe(true);
  });

  test("subscription_list_secrets handler returns the keys", async () => {
    const { fetch } = mockFetch(() => json({ key1: "primary-key", key2: "secondary-key" }));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("subscription_list_secrets", { sid: SID });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ key1: "primary-key", key2: "secondary-key" }));
  });

  test("subscription_get_entity_tag handler returns the raw ETag text", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"tag\"" } }));
    const tools = createMcpTools(client(fetch));
    const tool = tools.find((entry) => entry.name === "subscription_get_entity_tag");
    if (!tool) {
      throw new Error("subscription_get_entity_tag tool missing");
    }
    const result = await tool.handler({ sid: SID });
    expect(result.content[0]?.text).toBe("\"tag\"");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(client(globalThis.fetch));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
    expect(server.name).toBe(
      "azure-apimanagement-resource-manager-microsoft.apimanagement-apimanagement-preview-2021-12-20"
    );
  });
});
