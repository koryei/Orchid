import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ApiManagementClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionScope,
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

const scope = {
  subscriptionId: "00000000-0000-0000-0000-000000000000",
  resourceGroupName: "rg-orchid",
  serviceName: "apim-orchid",
};

const subscriptionScope: SubscriptionScope = { ...scope, sid: "sub-1" };

const TEMPLATE_SERVICE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

const SERVICE_PATH = `/subscriptions/${scope.subscriptionId}/resourceGroups/${scope.resourceGroupName}/providers/Microsoft.ApiManagement/service/${scope.serviceName}`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(9);
    expect(new Set(keys).size).toBe(9);
    expect(keys).toContain(`GET ${TEMPLATE_SERVICE_PATH}/subscriptions`);
    expect(keys).toContain(`HEAD ${TEMPLATE_SERVICE_PATH}/subscriptions/{sid}`);
    expect(keys).toContain(`POST ${TEMPLATE_SERVICE_PATH}/subscriptions/{sid}/listSecrets`);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("Subscription_"))).toBe(true);
  });
});

describe("ApiManagementClient", () => {
  test("listSubscriptions sends OData filters and the api-version", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "sub-1" }], count: 1 }));
    const client = new ApiManagementClient({ fetch, accessToken: "token-abc" });
    const page = await client.listSubscriptions(scope, { filter: "name eq 'sub-1'", top: 5, skip: 2 });
    expect(page.count).toBe(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`${SERVICE_PATH}/subscriptions`);
    expect(url.searchParams.get("$filter")).toBe("name eq 'sub-1'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("2");
    expect(url.searchParams.get("api-version")).toBe("2022-09-01-preview");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
  });

  test("getSubscriptionEntityTag returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"tag-9\"" } }));
    const client = new ApiManagementClient({ fetch });
    const tag = await client.getSubscriptionEntityTag(subscriptionScope);
    expect(tag).toBe("W/\"tag-9\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/subscriptions/sub-1`);
  });

  test("createOrUpdateSubscription PUTs the body with If-Match and notify flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sub-1", properties: { displayName: "My sub" } }));
    const client = createClient({ fetch });
    const created = await client.createOrUpdateSubscription(
      subscriptionScope,
      { properties: { ownerId: "user-1", scope: "/products/p1", displayName: "My sub" } },
      { notify: true, appType: "developer", ifMatch: "W/\"1\"" }
    );
    expect(created.properties?.displayName).toBe("My sub");
    const call = calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.headers.get("If-Match")).toBe("W/\"1\"");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.searchParams.get("notifySubscriptionStateChange")).toBe("true");
    expect(url.searchParams.get("appType")).toBe("developer");
    expect(call?.body ? JSON.parse(call.body) : null).toEqual({
      properties: { ownerId: "user-1", scope: "/products/p1", displayName: "My sub" },
    });
  });

  test("updateSubscription PATCHes with the required If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sub-1", properties: { allowTracing: true } }));
    const client = new ApiManagementClient({ fetch });
    const updated = await client.updateSubscription(
      subscriptionScope,
      { properties: { allowTracing: true } },
      { ifMatch: "*" }
    );
    expect(updated.properties?.allowTracing).toBe(true);
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
  });

  test("deleteSubscription resolves on 204 and regenerate/listSecrets hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/listSecrets")) {
        return json({ primaryKey: "pk", secondaryKey: "sk" });
      }
      return new Response(null, { status: 204 });
    });
    const client = new ApiManagementClient({ fetch });
    await client.deleteSubscription(subscriptionScope, "W/\"2\"");
    await client.regeneratePrimaryKey(subscriptionScope);
    await client.regenerateSecondaryKey(subscriptionScope);
    const secrets = await client.listSubscriptionSecrets(subscriptionScope);
    expect(secrets.primaryKey).toBe("pk");
    expect(calls.map((c) => `${c.method} ${new URL(c.url).pathname.replace(SERVICE_PATH, "")}`)).toEqual([
      "DELETE /subscriptions/sub-1",
      "POST /subscriptions/sub-1/regeneratePrimaryKey",
      "POST /subscriptions/sub-1/regenerateSecondaryKey",
      "POST /subscriptions/sub-1/listSecrets",
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "sub-1" })
    );
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSubscription(subscriptionScope)).resolves.toEqual({ name: "sub-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new ApiManagementClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSubscription(subscriptionScope).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new ApiManagementClient({ fetch, maxRetries: 3 });
    await expect(client.getSubscription(subscriptionScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ApiManagementClient({ fetch, maxRetries: 0 });
    await expect(client.getSubscription(subscriptionScope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new ApiManagementClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getSubscription({ ...scope, sid: "../other" })).rejects.toThrow("Invalid path parameter");
    await expect(
      client.getSubscription({ subscriptionId: "", resourceGroupName: "rg", serviceName: "svc", sid: "s" })
    ).rejects.toThrow("Missing path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new ApiManagementClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new ApiManagementClient({ baseUrl: "https://management.azure.com" }).buildUrl("//evil.test/x")).toThrow(
      "URL origin mismatch"
    );
  });

  test("supports an async token provider and caller abort signal", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sub-1" }));
    const client = new ApiManagementClient({ fetch, accessToken: async () => "async-token" });
    await client.getSubscription(subscriptionScope);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer async-token");

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const abortClient = new ApiManagementClient({ fetch: aborting, maxRetries: 0 });
    await expect(abortClient.getSubscription(subscriptionScope, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(9);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "sub-1" }] }));
    const tools = createMcpTools(new ApiManagementClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_list");
    if (!tool) {
      throw new Error("subscription_list tool missing");
    }
    const result = await tool.handler(scope);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ value: [{ name: "sub-1" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${SERVICE_PATH}/subscriptions`);
  });

  test("subscription_get validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const invalid = await server.callTool("subscription_get", { ...scope });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscription_get", subscriptionScope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("subscription_list_secrets handler returns keys and unknown tools error", async () => {
    const { fetch } = mockFetch(() => json({ primaryKey: "pk", secondaryKey: "sk" }));
    const server = createMcpServer(new ApiManagementClient({ fetch }));
    const result = await server.callTool("subscription_list_secrets", subscriptionScope);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ primaryKey: "pk", secondaryKey: "sk" });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
