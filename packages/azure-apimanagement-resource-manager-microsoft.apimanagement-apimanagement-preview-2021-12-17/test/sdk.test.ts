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
  body: string | null;
}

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
      body: typeof init?.body === "string" ? init.body : null,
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

const scope = { resourceGroupName: "rg-orchid", serviceName: "apim-orchid", subscriptionId: "sub-123" };

describe("SDK endpoint manifest", () => {
  test("covers all 13 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toContain("GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users");
    expect(keys).toContain("HEAD /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}");
    expect(keys).toContain("POST /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}/confirmations/password/send");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(keys).size).toBe(13);
  });
});

describe("OrchidClient", () => {
  test("listUsers builds the ARM path with api-version and OData query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "u1" }], count: 1 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", headers: { "X-Test": "yes" } });
    const page = await client.listUsers({ resourceGroupName: "rg-orchid", serviceName: "apim-orchid", top: 5, filter: "state eq 'active'" });
    expect(page.value).toEqual([{ name: "u1" }]);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-123/resourceGroups/rg-orchid/providers/Microsoft.ApiManagement/service/apim-orchid/users"
    );
    expect(url.searchParams.get("api-version")).toBe("2021-12-01-preview");
    expect(url.searchParams.get("$top")).toBe("5");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Test")).toBe("yes");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUserEntityTag issues a HEAD request and surfaces the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc123\"" } }));
    const client = createClient({ fetch, subscriptionId: "sub-123" });
    const tag = await client.getUserEntityTag({ ...scope, userId: "user-1" });
    expect(tag).toEqual({ etag: "\"abc123\"" });
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/users/user-1")).toBe(true);
  });

  test("createOrUpdateUser sends the JSON body, notify query and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "user-1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const created = await client.createOrUpdateUser({
      ...scope,
      userId: "user-1",
      notify: true,
      ifMatch: "*",
      body: { email: "a@b.test", firstName: "Ada", lastName: "Lovelace" },
    });
    expect(created).toEqual({ name: "user-1" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("If-Match")).toBe("*");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "a@b.test", firstName: "Ada", lastName: "Lovelace" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("notify")).toBe("true");
  });

  test("updateUser, getUser and getUserSubscription hit PATCH, GET and the nested subscription path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    await client.updateUser({ ...scope, userId: "user-1", ifMatch: "\"e1\"", body: { note: "hi" } });
    await client.getUser({ ...scope, userId: "user-1" });
    await client.getUserSubscription({ ...scope, userId: "user-1", sid: "sub-9" });
    expect(calls.map((c) => c.method)).toEqual(["PATCH", "GET", "GET"]);
    expect(calls[0]?.headers.get("If-Match")).toBe("\"e1\"");
    expect(new URL(calls[2]?.url ?? "").pathname.endsWith("/users/user-1/subscriptions/sub-9")).toBe(true);
  });

  test("deleteUser and sendPasswordConfirmation resolve without a body on 200/204", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 200 }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    await expect(client.deleteUser({ ...scope, userId: "user-1", ifMatch: "*", deleteSubscriptions: true })).resolves.toBeUndefined();
    await expect(client.sendPasswordConfirmation({ ...scope, userId: "user-1" })).resolves.toBeUndefined();
    expect(calls.map((c) => c.method)).toEqual(["DELETE", "POST"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("deleteSubscriptions")).toBe("true");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/users/user-1/confirmations/password/send")).toBe(true);
  });

  test("generateSsoUrl and getSharedAccessToken post the token body", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: "https://portal/sso" }) : json({ value: "token-xyz" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    const sso = await client.generateSsoUrl({ ...scope, userId: "user-1" });
    const token = await client.getSharedAccessToken({ ...scope, userId: "user-1", body: { keyType: "primary" } });
    expect(sso.value).toBe("https://portal/sso");
    expect(token.value).toBe("token-xyz");
    expect(calls.map((c) => c.method)).toEqual(["POST", "POST"]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ keyType: "primary" });
  });

  test("listUserGroups, listUserSubscriptions and listUserIdentities decode collections", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/groups")) return json({ value: [{ name: "g1" }] });
      if (url.pathname.endsWith("/identities")) return json({ value: [{ provider: "aad" }] });
      return json({ value: [{ name: "s1" }] });
    });
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123" });
    expect((await client.listUserGroups({ ...scope, userId: "user-1" })).value).toEqual([{ name: "g1" }]);
    expect((await client.listUserSubscriptions({ ...scope, userId: "user-1" })).value).toEqual([{ name: "s1" }]);
    expect((await client.listUserIdentities({ ...scope, userId: "user-1" })).value).toEqual([{ provider: "aad" }]);
    expect(calls).toHaveLength(3);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "user-1" })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUser({ ...scope, userId: "user-1" })).resolves.toEqual({ name: "user-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUser({ ...scope, userId: "user-1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", maxRetries: 3 });
    await expect(client.getUser({ ...scope, userId: "user-1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", maxRetries: 0 });
    await expect(client.getUser({ ...scope, userId: "user-1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-123", maxRetries: 0 });
    await expect(client.getUser({ ...scope, userId: "user-1" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/users")).toThrow("Unsupported protocol");
    const https = new OrchidClient();
    expect(() => https.buildUrl("/users/{userId}")).toThrow("Missing path parameter: userId");
  });

  test("injects the bearer token from getAccessToken", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "user-1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "sub-123", getAccessToken: () => "Bearer abc" });
    await client.getUser({ ...scope, userId: "user-1" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("user_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: "user-1", properties: { email: "a@b.test" } }));
    const tools = createMcpTools(new OrchidClient({ fetch, subscriptionId: "sub-123" }));
    const tool = tools.find((entry) => entry.name === "user_get");
    if (!tool) {
      throw new Error("user_get tool missing");
    }
    const result = await tool.handler({ ...scope, userId: "user-1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "user-1", properties: { email: "a@b.test" } });
  });

  test("user_list_by_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-123" }));
    const invalid = await server.callTool("user_list_by_service", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_list_by_service", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("user_create_or_update forwards the body and returns the created entity", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "user-1" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-123" }));
    const result = await server.callTool("user_create_or_update", {
      ...scope,
      userId: "user-1",
      body: { email: "a@b.test", firstName: "Ada", lastName: "Lovelace" },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PUT");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "a@b.test", firstName: "Ada", lastName: "Lovelace" });
  });

  test("user_delete handler reports the deletion envelope", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "sub-123" }));
    const result = await server.callTool("user_delete", { ...scope, userId: "user-1", ifMatch: "*" });
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ deleted: true });
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toContain("azure-apimanagement");
  });
});
