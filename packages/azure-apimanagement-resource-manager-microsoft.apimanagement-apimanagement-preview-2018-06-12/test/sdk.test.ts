import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const scope = { resourceGroupName: "rg-1", serviceName: "apim-1", subscriptionId: "sub-1" };
const USER_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/users/{userId}";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(12);
    expect(keys).toContain(`HEAD ${USER_PATH}`);
    expect(keys).toContain(`POST ${USER_PATH}/confirmations/password/send`);
  });
});

describe("OrchidClient", () => {
  test("listUsers builds the management-plane URL with api-version and OData query", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [{ name: "u1" }], count: 1 }));
    const client = new OrchidClient({ fetch });
    const result = await client.listUsers({ ...scope, filter: "state eq 'active'", top: 10, skip: 5, expandGroups: true });
    expect(result.count).toBe(1);
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    const url = new URL(call.url);
    expect(call.method).toBe("GET");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe(
      "/subscriptions/sub-1/resourceGroups/rg-1/providers/Microsoft.ApiManagement/service/apim-1/users"
    );
    expect(url.searchParams.get("api-version")).toBe("2018-06-01-preview");
    expect(url.searchParams.get("$filter")).toBe("state eq 'active'");
    expect(url.searchParams.get("$top")).toBe("10");
    expect(url.searchParams.get("$skip")).toBe("5");
    expect(url.searchParams.get("expandGroups")).toBe("true");
    expect(call.headers.get("Accept")).toBe("application/json");
  });

  test("getUserEntityTag issues HEAD and returns the ETag header", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "\"abc\"" } }));
    const client = createClient({ fetch });
    const etag = await client.getUserEntityTag({ ...scope, userId: "u1" });
    expect(etag).toBe("\"abc\"");
    expect(calls[0]?.method).toBe("HEAD");
    expect(new URL(calls[0]?.url ?? "").pathname.endsWith("/users/u1")).toBe(true);
  });

  test("getUser decodes JSON and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "u1", properties: { email: "a@b.c" } }));
    const client = new OrchidClient({ fetch, getAccessToken: async () => "token-123" });
    const user = await client.getUser({ ...scope, userId: "u1" });
    expect(user.properties).toEqual({ email: "a@b.c" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
  });

  test("createOrUpdateUser sends the JSON body and If-Match header", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "u1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.createOrUpdateUser({ ...scope, userId: "u1", ifMatch: "*", body: { properties: { email: "a@b.c" } } });
    const call = calls[0];
    if (!call) {
      throw new Error("no request recorded");
    }
    expect(call.method).toBe("PUT");
    expect(call.headers.get("If-Match")).toBe("*");
    expect(call.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call.body ?? "{}")).toEqual({ properties: { email: "a@b.c" } });
  });

  test("updateUser and deleteUser forward required If-Match and query flags", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? new Response(null, { status: 204 }) : new Response(null, { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    await client.updateUser({ ...scope, userId: "u1", ifMatch: "etag-1", body: { properties: { note: "n" } } });
    await client.deleteUser({ ...scope, userId: "u1", ifMatch: "etag-2", deleteSubscriptions: true, notify: false });
    expect(calls[0]?.method).toBe("PATCH");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
    expect(calls[1]?.method).toBe("DELETE");
    const url = new URL(calls[1]?.url ?? "");
    expect(url.searchParams.get("deleteSubscriptions")).toBe("true");
    expect(url.searchParams.get("notify")).toBe("false");
  });

  test("generateSsoUrl, identities, groups and subscriptions hit their sub-paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: "https://portal/sso" }));
    const client = new OrchidClient({ fetch });
    await client.generateSsoUrl({ ...scope, userId: "u1" });
    await client.listUserIdentities({ ...scope, userId: "u1" });
    await client.listUserGroups({ ...scope, userId: "u1", top: 2 });
    await client.listUserSubscriptions({ ...scope, userId: "u1" });
    const paths = calls.map((c) => new URL(c.url).pathname.replace(/^.*\/users\/u1/, ""));
    expect(paths).toEqual(["/generateSsoUrl", "/identities", "/groups", "/subscriptions"]);
    expect(calls.map((c) => c.method)).toEqual(["POST", "GET", "GET", "GET"]);
  });

  test("getSharedAccessToken posts the token parameters and sendPasswordConfirmation posts the confirmation", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ value: "sas" }) : new Response(null, { status: 204 })
    );
    const client = new OrchidClient({ fetch });
    const token = await client.getSharedAccessToken({
      ...scope,
      userId: "u1",
      body: { properties: { keyType: "primary", expiry: "2030-01-01T00:00:00Z" } },
    });
    await client.sendPasswordConfirmation({ ...scope, userId: "u1" });
    expect(token.value).toBe("sas");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname.endsWith("/confirmations/password/send")).toBe(true);
  });

  test("retries 429 honouring Retry-After and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ value: [] })
    );
    const client = new OrchidClient({ fetch, maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listUsers(scope);
    expect(result).toEqual({ value: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, maxRetries: 1, baseDelayMs: 1 });
    const error = await client.getUser({ ...scope, userId: "u1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.listUsers(scope)).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const broken = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(broken.getUser({ ...scope, userId: "u1" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects unsafe path parameters, missing path parameters and non-http protocols", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getUser({ ...scope, userId: "../evil" })).rejects.toThrow("Unsafe path parameter");
    await expect(client.listUsers({ ...scope, resourceGroupName: "" })).rejects.toThrow("Empty path parameter");
    await expect(client.listUsers({ resourceGroupName: "rg", serviceName: "s" })).rejects.toThrow(
      "Missing path parameter: subscriptionId"
    );
    const ftp = new OrchidClient({ fetch, baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/x", {})).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(12);
    expect(new Set(keys).size).toBe(12);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("user_get handler validates input and executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ name: "u1", properties: { email: "a@b.c" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "user_get");
    if (!tool) {
      throw new Error("user_get tool missing");
    }
    const invalid = await tool.handler({ ...scope });
    expect(invalid.isError).toBe(true);
    const ok = await tool.handler({ ...scope, userId: "u1" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toContain("a@b.c");
  });

  test("user_list_by_service validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("user_list_by_service", { resourceGroupName: "rg" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("user_list_by_service", scope);
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("user_delete handler forwards the If-Match ETag and returns a status text", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("user_delete", { ...scope, userId: "u1", ifMatch: "etag-9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("deleted");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-9");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(12);
    expect(server.name.startsWith("azure-apimanagement")).toBe(true);
  });
});
