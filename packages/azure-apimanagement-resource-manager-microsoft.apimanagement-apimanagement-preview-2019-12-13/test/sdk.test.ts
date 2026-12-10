import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
    const body = typeof init?.body === "string" ? init.body : undefined;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const empty = (status: number, headers: Record<string, string> = {}): Response =>
  new Response(null, { status, headers });

const service = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const subscription = { ...service, sid: "sub-1" };

const SUBSCRIPTIONS_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";

const SUBSCRIPTIONS_PATH =
  "/subscriptions/00000000-0000-0000-0000-000000000000/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/subscriptions";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain(`GET ${SUBSCRIPTIONS_TEMPLATE}`);
    expect(keys).toContain(`HEAD ${SUBSCRIPTIONS_TEMPLATE}/{sid}`);
    expect(keys).toContain(`POST ${SUBSCRIPTIONS_TEMPLATE}/{sid}/listSecrets`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Subscription_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listSubscriptions forwards OData paging parameters and api-version", async () => {
    const payload = { value: [{ id: "sub-1", name: "sub-1" }], count: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.listSubscriptions({ ...service, filter: "state eq 'active'", top: 10, skip: 5 });
    expect(result.data).toEqual(payload as never);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(SUBSCRIPTIONS_PATH);
    expect(url.searchParams.get("api-version")).toBe("2019-12-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("getSubscription returns the entity and its ETag header", async () => {
    const entity = { id: "sub-1", properties: { displayName: "Orchid" } };
    const { fetch, calls } = mockFetch(() => json(entity, 200, { ETag: "\"tag-1\"" }));
    const client = createClient({ fetch });
    const result = await client.getSubscription(subscription);
    expect(result.data).toEqual(entity as never);
    expect(result.etag).toBe("\"tag-1\"");
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SUBSCRIPTIONS_PATH}/sub-1`);
  });

  test("getSubscriptionEntityTag issues a HEAD request with no body", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: "\"tag-2\"" }));
    const client = new OrchidClient({ fetch });
    const result = await client.getSubscriptionEntityTag(subscription);
    expect(result.status).toBe(200);
    expect(result.etag).toBe("\"tag-2\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateSubscription sends the JSON body, notify flag and If-Match", async () => {
    const body = { properties: { displayName: "Orchid", scope: "/products/1" } };
    const { fetch, calls } = mockFetch(() => json({ id: "sub-1" }, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createOrUpdateSubscription({
      ...subscription,
      body,
      notify: true,
      ifMatch: "\"tag-1\"",
    });
    expect(result.status).toBe(201);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe(JSON.stringify(body));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"tag-1\"");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("true");
  });

  test("updateSubscription requires If-Match and handles a 204 response", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.updateSubscription({
      ...subscription,
      body: { properties: { displayName: "renamed" } },
      ifMatch: "\"tag-3\"",
    });
    expect(result.status).toBe(204);
    expect(result.data).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"tag-3\"");
  });

  test("deleteSubscription sends DELETE with the entity ETag", async () => {
    const { fetch, calls } = mockFetch(() => empty(200));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteSubscription({ ...subscription, ifMatch: "*" });
    expect(result.status).toBe(200);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("regeneratePrimaryKey, regenerateSecondaryKey and listSecrets hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/listSecrets") ? json({ primaryKey: "p", secondaryKey: "s" }) : empty(204)
    );
    const client = new OrchidClient({ fetch });
    await client.regeneratePrimaryKey(subscription);
    await client.regenerateSecondaryKey(subscription);
    const secrets = await client.listSecrets(subscription);
    expect(secrets.data).toEqual({ primaryKey: "p", secondaryKey: "s" } as never);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `POST ${SUBSCRIPTIONS_PATH}/sub-1/regeneratePrimaryKey`,
      `POST ${SUBSCRIPTIONS_PATH}/sub-1/regenerateSecondaryKey`,
      `POST ${SUBSCRIPTIONS_PATH}/sub-1/listSecrets`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSubscriptions(service)).resolves.toMatchObject({ status: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSubscriptions(service).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSubscription(subscription)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listSubscriptions(service)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSubscriptions(service, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Unsupported protocol");
    const httpClient = new OrchidClient();
    expect(() => httpClient.listSubscriptions({ ...service, serviceName: "" })).toThrow(
      "Missing required path parameter: serviceName"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_list handler executes the SDK call", async () => {
    const payload = { value: [{ id: "sub-1" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_list");
    if (!tool) {
      throw new Error("subscription_list tool missing");
    }
    const result = await tool.handler({ ...service, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "null")).toEqual(payload as never);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("subscription_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_get", { subscriptionId: "", resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscription_get", subscription);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("subscription_update requires If-Match and forwards it to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const missing = await server.callTool("subscription_update", { ...subscription, body: {} });
    expect(missing.isError).toBe(true);
    const ok = await server.callTool("subscription_update", {
      ...subscription,
      body: { properties: { displayName: "x" } },
      ifMatch: "\"tag-9\"",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "null")).toEqual({ status: 204, etag: null } as never);
    expect(calls[0]?.headers.get("If-Match")).toBe("\"tag-9\"");
  });

  test("unknown tools return an error result but the catalogue stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
