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

const SCOPE = {
  subscriptionId: "sub-1",
  resourceGroupName: "rg-1",
  serviceName: "apim-1",
  userId: "user-1",
};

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users",
      "HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}",
      "PUT /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}",
      "PATCH /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}",
      "DELETE /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/generateSsoUrl",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/groups",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/subscriptions",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/subscriptions/{sid}",
      "GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/identities",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/token",
      "POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/confirmations/password/send",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(13);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listUsers builds the templated URL with api-version, filter and auth", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "u1" }], count: 1 }));
    const client = new OrchidClient({ fetch, accessToken: "token-123" });
    const result = await client.listUsers({ ...SCOPE, filter: "state eq 'active'", top: 10, skip: 5, expandGroups: true });
    expect(result.value).toEqual([{ name: "u1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/users"
    );
    expect(url.searchParams.get("api-version")).toBe("2020-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUser encodes path segments and decodes the JSON body", async () => {
    const user = { name: "user-1", properties: { email: "a@b.c" } };
    const { fetch, calls } = mockFetch(() => json(user, 200, { ETag: "\"abc\"" }));
    const client = createClient({ fetch, baseUrl: "https://management.azure.com/" });
    const result = await client.getUser({ ...SCOPE, userId: "a/b c" });
    expect(result).toEqual(user);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/users/a%2Fb%20c")).toBe(true);
    expect(calls[0]?.method).toBe("GET");
  });

  test("headUser surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "W/\"v1\"" } }));
    const client = new OrchidClient({ fetch });
    const tag = await client.headUser({ ...SCOPE });
    expect(tag.etag).toBe("W/\"v1\"");
    expect(calls[0]?.method).toBe("HEAD");
  });

  test("createOrUpdateUser sends the JSON body, If-Match and notify query", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "user-1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateUser({
      ...SCOPE,
      notify: false,
      ifMatch: "*",
      body: { properties: { email: "a@b.c", firstName: "A", lastName: "B" } },
    });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("false");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      properties: { email: "a@b.c", firstName: "A", lastName: "B" },
    });
  });

  test("updateUser requires If-Match and uses PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "user-1" }));
    const client = new OrchidClient({ fetch });
    await client.updateUser({ ...SCOPE, ifMatch: "\"etag\"", body: { properties: { note: "n" } } });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("\"etag\"");
  });

  test("deleteUser resolves on 204 and forwards the App-Type header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(
      client.deleteUser({ ...SCOPE, ifMatch: "*", deleteSubscriptions: true, notify: true, appType: "developerPortal" })
    ).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.headers.get("App-Type")).toBe("developerPortal");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(url.searchParams.get("notify")).toBe("true");
  });

  test("generateSsoUrl, subscription, identity and token calls hit their paths", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/generateSsoUrl")) return json({ value: "https://portal/sso" });
      if (url.pathname.endsWith("/subscriptions/sid-1")) return json({ name: "sid-1" });
      if (url.pathname.endsWith("/subscriptions")) return json({ value: [{ name: "s1" }] });
      if (url.pathname.endsWith("/identities")) return json({ value: [{ provider: "Aad", id: "x" }] });
      if (url.pathname.endsWith("/groups")) return json({ value: [{ name: "g1" }] });
      if (url.pathname.endsWith("/token")) return json({ value: "shared-token" });
      return new Response(null, { status: 204 });
    });
    const client = new OrchidClient({ fetch });

    expect((await client.generateSsoUrl(SCOPE)).value).toBe("https://portal/sso");
    expect((await client.getUserSubscription({ ...SCOPE, sid: "sid-1" })).name).toBe("sid-1");
    expect((await client.listUserSubscriptions(SCOPE)).value).toEqual([{ name: "s1" }]);
    expect((await client.listUserIdentities(SCOPE)).value).toEqual([{ provider: "Aad", id: "x" }]);
    expect((await client.listUserGroups(SCOPE)).value).toEqual([{ name: "g1" }]);
    expect(
      (await client.getSharedAccessToken({ ...SCOPE, body: { properties: { keyType: "primary" } } })).value
    ).toBe("shared-token");
    await expect(client.sendUserConfirmationPassword({ ...SCOPE, appType: "developerPortal" })).resolves.toBeUndefined();

    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "GET", "GET", "GET", "POST", "POST"]);
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listUsers(SCOPE)).resolves.toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser(SCOPE)).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getUser(SCOPE)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUser(SCOPE, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://management.azure.com" });
    expect(() => client.buildUrl("/users", {})).toThrow("Unsupported protocol");
    const ok = new OrchidClient();
    expect(() => ok.buildUrl("/users/{userId}", {})).toThrow("Missing path parameter: userId");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.getUser(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("user_get handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "user-1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "user_get");
    if (!tool) {
      throw new Error("user_get tool missing");
    }
    const result = await tool.handler(SCOPE);
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"user-1\"}");
    expect(calls[0]?.method).toBe("GET");
  });

  test("user_update handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("user_update", { ...SCOPE, ifMatch: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_update", { ...SCOPE, ifMatch: "*", note: "n" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("user_delete and confirmation handlers return success markers", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("user_delete", { ...SCOPE, ifMatch: "*" });
    expect(deleted.isError).toBeUndefined();
    expect(deleted.content[0]?.text).toBe("deleted");
    const sent = await server.callTool("user_confirmation_password_send", SCOPE);
    expect(sent.content[0]?.text).toBe("sent");
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
