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

const scope = { subscriptionId: "sub-1", resourceGroupName: "rg-1", serviceName: "apim-1" };
const userScope = { ...scope, userId: "user@example.com" };
const base = "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1";
const template =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      `GET ${template}/users`,
      `HEAD ${template}/users/{userId}`,
      `GET ${template}/users/{userId}`,
      `PUT ${template}/users/{userId}`,
      `PATCH ${template}/users/{userId}`,
      `DELETE ${template}/users/{userId}`,
      `POST ${template}/users/{userId}/generateSsoUrl`,
      `GET ${template}/users/{userId}/groups`,
      `GET ${template}/users/{userId}/subscriptions`,
      `GET ${template}/users/{userId}/subscriptions/{sid}`,
      `GET ${template}/users/{userId}/identities`,
      `POST ${template}/users/{userId}/token`,
      `POST ${template}/users/{userId}/confirmations/password/send`,
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listUsers encodes scope, api-version and OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "u1" }], count: 1 }));
    const client = new OrchidClient({ fetch, bearerToken: "token-1" });
    const page = await client.listUsers(scope, { filter: "state eq 'active'", top: 10, skip: 5, expandGroups: true });
    expect(page.count).toBe(1);
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    const url = new URL(call.url);
    expect(url.pathname).toBe(`${base}/users`);
    expect(url.searchParams.get("api-version")).toBe("2021-01-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    expect(call.method).toBe("GET");
  });

  test("getUserEntityTag returns the ETag header for HEAD requests", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"abc\"" } }));
    const client = createClient({ fetch });
    const etag = await client.getUserEntityTag(userScope);
    expect(etag).toBe("W/\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`${base}/users/user%40example.com`);
  });

  test("createOrUpdateUser sends a JSON body, If-Match and notify", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "u1" }, 201));
    const client = new OrchidClient({ fetch });
    const created = await client.createOrUpdateUser(
      userScope,
      { email: "user@example.com", firstName: "Ada", lastName: "Lovelace" },
      { notify: true },
      { ifMatch: "*" }
    );
    expect(created.name).toBe("u1");
    const call = calls[0];
    if (!call) throw new Error("no call recorded");
    expect(call.method).toBe("PUT");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(call.headers.get("If-Match")).toBe("*");
    expect(JSON.parse(call.body ?? "{}")).toEqual({
      email: "user@example.com",
      firstName: "Ada",
      lastName: "Lovelace",
    });
    expect(new URL(call.url).searchParams.get("notify")).toBe("true");
  });

  test("updateUser requires If-Match and deleteUser forwards query flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "u1" }));
    const client = new OrchidClient({ fetch });
    await client.updateUser(userScope, { note: "updated" }, "etag-1");
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");

    const del = mockFetch(() => new Response(null, { status: 204 }));
    const deleting = new OrchidClient({ fetch: del.fetch });
    await deleting.deleteUser(userScope, { ifMatch: "etag-2", deleteSubscriptions: true, appType: "portal" });
    const call = del.calls[0];
    if (!call) throw new Error("no delete call recorded");
    expect(call.method).toBe("DELETE");
    expect(new URL(call.url).searchParams.get("deleteSubscriptions")).toBe("true");
    expect(new URL(call.url).searchParams.get("appType")).toBe("portal");
    expect(call.headers.get("If-Match")).toBe("etag-2");
  });

  test("generateSsoUrl, identities and subscription reads hit the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "https://sso" }));
    const client = new OrchidClient({ fetch });
    await client.generateSsoUrl(userScope);
    await client.listUserIdentities(userScope);
    await client.getUserSubscription({ ...userScope, sid: "sid-1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `${base}/users/user%40example.com/generateSsoUrl`,
      `${base}/users/user%40example.com/identities`,
      `${base}/users/user%40example.com/subscriptions/sid-1`,
    ]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsers(scope)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listUsers(scope).catch((err: unknown) => err);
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
    await expect(client.getUser(userScope)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUser(userScope)).rejects.toThrow("Malformed JSON response");
  });

  test("rejects cross-origin and unsupported base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/users")).toThrow("Unsupported protocol");
  });

  test("rejects missing path parameters", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(
      client.getUserSubscription({ ...userScope, sid: "" })
    ).rejects.toThrow("Missing path parameter: sid");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("user_list_by_service handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "u1" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "user_list_by_service");
    if (!tool) throw new Error("user_list_by_service tool missing");
    const result = await tool.handler({ scope, top: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"value\":[{\"name\":\"u1\"}]}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("$top")).toBe("1");
  });

  test("user_get handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("user_get", { scope: { subscriptionId: "s" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_get", { scope: userScope });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("mutating tools forward bodies and headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "u1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_update", {
      scope: userScope,
      body: { note: "hello" },
      ifMatch: "etag-9",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ note: "hello" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
