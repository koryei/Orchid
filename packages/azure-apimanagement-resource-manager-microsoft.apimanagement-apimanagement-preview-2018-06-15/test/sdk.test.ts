import { describe, expect, test } from "bun:test";
import {
  API_VERSION,
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SubscriptionKeys,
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

function empty(status = 204, headers: Record<string, string> = {}): Response {
  return new Response(null, { status, headers });
}

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const keys: SubscriptionKeys = { ...scope, sid: "sid-1" };
const templatePath =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/subscriptions";
const expectedPath =
  "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/subscriptions";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(8);
    const endpointKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(endpointKeys).size).toBe(8);
    expect(endpointKeys).toContain(`GET ${templatePath}`);
    expect(endpointKeys).toContain(`HEAD ${templatePath}/{sid}`);
    expect(endpointKeys).toContain(`POST ${templatePath}/{sid}/regeneratePrimaryKey`);
    expect(endpointKeys).toContain(`POST ${templatePath}/{sid}/regenerateSecondaryKey`);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("Subscription_"))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("subscriptionList adds api-version, paging and OData filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "s1" }], nextLink: "next" }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const page = await client.subscriptionList(scope, { $filter: "state eq 'active'", $top: 5, $skip: 10 });
    expect(page.nextLink).toBe("next");
    expect(page.value).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(expectedPath);
    expect(url.searchParams.get("api-version")).toBe(API_VERSION);
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$skip")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("subscriptionGetEntityTag performs HEAD and reads the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => empty(200, { ETag: "W/\"etag-1\"" }));
    const client = createClient({ fetch });
    const etag = await client.subscriptionGetEntityTag(keys);
    expect(etag).toBe("W/\"etag-1\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${expectedPath}/sid-1`);
  });

  test("subscriptionCreateOrUpdate sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sid-1" }, 201));
    const client = new OrchidClient({ fetch });
    const body = { properties: { ownerId: "/users/u1", scope: "/products/p1", displayName: "dev" } };
    const created = await client.subscriptionCreateOrUpdate(keys, body, { ifMatch: "etag-9", notify: true });
    expect(created.name).toBe("sid-1");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("true");
  });

  test("subscriptionUpdate and subscriptionDelete use PATCH and DELETE", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.subscriptionUpdate(keys, { properties: { displayName: "renamed" } }, { ifMatch: "etag-2" });
    await client.subscriptionDelete(keys);
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-2");
    expect(calls[1]?.headers.get("If-Match")).toBe("*");
  });

  test("regenerate key operations POST to their dedicated paths", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    await client.subscriptionRegeneratePrimaryKey(keys);
    await client.subscriptionRegenerateSecondaryKey(keys);
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      `POST ${expectedPath}/sid-1/regeneratePrimaryKey`,
      `POST ${expectedPath}/sid-1/regenerateSecondaryKey`,
    ]);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.subscriptionList(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.subscriptionGet(keys).catch((err: unknown) => err);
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
    await expect(client.subscriptionList(scope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.subscriptionGet(keys)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.subscriptionList(scope, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/subscriptions", {})).toThrow("Unsupported protocol");
    const missing = new OrchidClient();
    expect(() => missing.buildUrl("/subscriptions/{subscriptionId}", {})).toThrow(
      "Missing required path parameter: subscriptionId"
    );
  });

  test("encodes path parameters to block traversal injection", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/{sid}", { sid: "../../etc/passwd" });
    expect(url.pathname).toBe("/subscriptions/..%2F..%2Fetc%2Fpasswd");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.subscriptionList(scope)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(toolKeys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("subscription_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sid-1", properties: { state: "active" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "subscription_get");
    if (!tool) {
      throw new Error("subscription_get tool missing");
    }
    const result = await tool.handler(keys);
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "sid-1", properties: { state: "active" } });
    expect(calls).toHaveLength(1);
  });

  test("subscription_list handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscription_list", { ...scope, $top: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscription_list", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("mutating tools return confirmation payloads", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("subscription_delete", keys);
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("{\"deleted\":true}");
    const regenerated = await server.callTool("subscription_regenerate_primary_key", keys);
    expect(regenerated.content[0]?.text).toBe("{\"regenerated\":\"primary\"}");
    const updated = await server.callTool("subscription_update", { ...keys, properties: { displayName: "x" } });
    expect(updated.content[0]?.text).toBe("{\"updated\":true}");
    expect(calls.map((call) => call.method)).toEqual(["DELETE", "POST", "PATCH"]);
  });

  test("create_or_update tool forwards the body and returns the contract", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "sid-1" }, 200));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("subscription_create_or_update", {
      ...keys,
      properties: { ownerId: "/users/u1", scope: "/products/p1" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { ownerId: "/users/u1", scope: "/products/p1" },
    });
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({ value: [] })).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(8);
  });
});
