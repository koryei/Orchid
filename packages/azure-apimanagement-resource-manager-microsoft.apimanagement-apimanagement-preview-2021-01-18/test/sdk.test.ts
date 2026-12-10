import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  type FetchLike,
  type ScopeParams,
  type SubscriptionParams,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url, method: init?.method ?? "GET", headers, body });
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

const scope: ScopeParams = {
  subscriptionId: "sub-0001",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const subscription: SubscriptionParams = { ...scope, sid: "sid-0001" };

const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}" +
  "/providers/Microsoft.ApiManagement/service/{serviceName}";
const SUBSCRIPTIONS_TEMPLATE = `${SERVICE_TEMPLATE}/subscriptions`;
const SUBSCRIPTION_TEMPLATE = `${SUBSCRIPTIONS_TEMPLATE}/{sid}`;

const SERVICE_PATH =
  "/subscriptions/sub-0001/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid";
const SUBSCRIPTION_PATH = `${SERVICE_PATH}/subscriptions/sid-0001`;

const SPEC_ENDPOINTS: readonly string[] = [
  `GET ${SUBSCRIPTIONS_TEMPLATE}`,
  `HEAD ${SUBSCRIPTION_TEMPLATE}`,
  `GET ${SUBSCRIPTION_TEMPLATE}`,
  `PUT ${SUBSCRIPTION_TEMPLATE}`,
  `PATCH ${SUBSCRIPTION_TEMPLATE}`,
  `DELETE ${SUBSCRIPTION_TEMPLATE}`,
  `POST ${SUBSCRIPTION_TEMPLATE}/regeneratePrimaryKey`,
  `POST ${SUBSCRIPTION_TEMPLATE}/regenerateSecondaryKey`,
  `POST ${SUBSCRIPTION_TEMPLATE}/listSecrets`,
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual([...SPEC_ENDPOINTS].sort());
    expect(new Set(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).size).toBe(SPEC_ENDPOINTS.length);
  });

  test("fillPath substitutes and encodes template parameters", () => {
    expect(fillPath("/a/{x}/b/{y}", { x: "1", y: "a b/c" })).toBe("/a/1/b/a%20b%2Fc");
    expect(() => fillPath("/a/{x}", {})).toThrow("Missing path parameter: x");
  });
});

describe("OrchidClient", () => {
  test("listSubscriptions sends OData paging params and the api-version", async () => {
    const page = { value: [{ name: "sid-0001" }], count: 1, nextLink: "next" };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch });
    const result = await client.listSubscriptions({ ...scope, filter: "state eq 'active'", top: 5, skip: 10 });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe(`${SERVICE_PATH}/subscriptions`);
    expect(calls[0]?.url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(calls[0]?.url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(calls[0]?.url.searchParams.get("$top")).toBe("5");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("10");
  });

  test("getSubscriptionEntityTag issues HEAD and returns the ETag", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: '"abc"' } }));
    const client = createClient({ fetch });
    await expect(client.getSubscriptionEntityTag(subscription)).resolves.toBe('"abc"');
    expect(calls[0]?.method).toBe("HEAD");
    expect(calls[0]?.url.pathname).toBe(SUBSCRIPTION_PATH);
  });

  test("getSubscription returns the contract plus ETag and status", async () => {
    const contract = { name: "sid-0001", properties: { displayName: "Orchid", state: "active" } };
    const { fetch } = mockFetch(() => json(contract, 200, { ETag: '"v2"' }));
    const client = new OrchidClient({ fetch });
    const result = await client.getSubscription(subscription);
    expect(result.data).toEqual(contract);
    expect(result.etag).toBe('"v2"');
    expect(result.status).toBe(200);
  });

  test("createOrUpdateSubscription PUTs the body with If-Match and state-change query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sid-0001" }, 201));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.createOrUpdateSubscription(
      subscription,
      { properties: { ownerId: "user-1", scope: "/products/p1" } },
      { notify: true, appType: "portal", ifMatch: '"v1"' }
    );
    expect(result.status).toBe(201);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe('"v1"');
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.url.searchParams.get("notify")).toBe("true");
    expect(calls[0]?.url.searchParams.get("appType")).toBe("portal");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { ownerId: "user-1", scope: "/products/p1" },
    });
  });

  test("updateSubscription PATCHes and deleteSubscription DELETEs with If-Match", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json({ name: "sid-0001" })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.updateSubscription(
      subscription,
      { properties: { displayName: "Renamed" } },
      { ifMatch: '"v3"' }
    );
    expect(updated.data).toEqual({ name: "sid-0001" });
    const deleted = await client.deleteSubscription(subscription, { ifMatch: '"v3"' });
    expect(deleted.status).toBe(204);
    expect(calls[1]?.method).toBe("DELETE");
    expect(calls[1]?.headers.get("If-Match")).toBe('"v3"');
  });

  test("regeneratePrimaryKey, regenerateSecondaryKey and listSecrets POST to their paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets")
        ? json({ primaryKey: "pk", secondaryKey: "sk" })
        : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    await client.regeneratePrimaryKey(subscription);
    await client.regenerateSecondaryKey(subscription);
    const secrets = await client.listSubscriptionSecrets(subscription);
    expect(secrets.data).toEqual({ primaryKey: "pk", secondaryKey: "sk" });
    expect(calls.map((call) => `${call.method} ${call.url.pathname}`)).toEqual([
      `POST ${SUBSCRIPTION_PATH}/regeneratePrimaryKey`,
      `POST ${SUBSCRIPTION_PATH}/regenerateSecondaryKey`,
      `POST ${SUBSCRIPTION_PATH}/listSecrets`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "TooManyRequests" } }, 429, { "Retry-After": "1" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSubscriptions(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSubscription(subscription).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "NotFound" } }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSubscription(subscription)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSubscriptions(scope)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSubscriptions(scope, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and keeps requests same-origin (SSRF guard)", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/subscriptions")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(client.buildUrl("/subscriptions").origin).toBe("https://management.azure.com");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.listSubscriptions(scope)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(keys).toEqual([...SPEC_ENDPOINTS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_get handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "sid-0001", properties: { state: "active" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_get");
    if (!tool) {
      throw new Error("subscription_get tool missing");
    }
    const result = await tool.handler(subscription);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      name: "sid-0001",
      properties: { state: "active" },
    });
  });

  test("subscription_delete validates If-Match and reports the HTTP status", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_delete", subscription);
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("subscription_delete", { ...subscription, ifMatch: '"v1"' });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("deleted (HTTP 204)");
  });

  test("subscription_list_secrets handler returns keys and maps failures to tool errors", async () => {
    const { fetch } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ primaryKey: "pk" }) : json({ error: { message: "forbidden" } }, 403)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const ok = await server.callTool("subscription_list_secrets", subscription);
    expect(ok.content[0]?.text).toBe('{"primaryKey":"pk"}');
    const failure = await server.callTool("subscription_list_secrets", subscription);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("subscription_list handler forwards paging input", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    await server.callTool("subscription_list", { ...scope, top: 2, skip: 4 });
    expect(calls[0]?.url.searchParams.get("$top")).toBe("2");
    expect(calls[0]?.url.searchParams.get("$skip")).toBe("4");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
  });
});
