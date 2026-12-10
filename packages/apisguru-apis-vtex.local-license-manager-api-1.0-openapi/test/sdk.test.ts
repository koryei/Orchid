import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

const EXPECTED_ENDPOINTS = [
  "GET /api/license-manager/site/pvt/logins/list/paged",
  "GET /api/license-manager/site/pvt/roles/list/paged",
  "POST /api/license-manager/users",
  "GET /api/license-manager/users/{userId}",
  "GET /api/license-manager/users/{userId}/roles",
  "PUT /api/license-manager/users/{userId}/roles",
  "DELETE /api/license-manager/users/{userId}/roles/{roleId}",
  "GET /api/vlm/account",
  "GET /api/vlm/account/stores",
  "GET /api/vlm/appkeys",
  "POST /api/vlm/appkeys",
  "PUT /api/vlm/appkeys/{id}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getListUsers forwards paging query params and credentials", async () => {
    const payload = { items: [{ email: "a@b.com", id: "1", name: "user" }], paging: { page: 1, pages: 1, perPage: 1, total: 1 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, appKey: "key-1", appToken: "token-1" });
    const result = await client.getListUsers({ numItems: 5, pageNumber: 2, sort: "name", sortType: "DSC" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/license-manager/site/pvt/logins/list/paged");
    expect(url.searchParams.get("numItems")).toBe("5");
    expect(url.searchParams.get("pageNumber")).toBe("2");
    expect(url.searchParams.get("sort")).toBe("name");
    expect(url.searchParams.get("sortType")).toBe("DSC");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-1");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getListRoles uses the roles path and default base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [], paging: { page: 1, pages: 1, perPage: 10, total: 0 } }));
    const client = createClient({ fetch });
    await client.getListRoles();
    expect(calls[0]?.url).toBe("https://vtex.local/api/license-manager/site/pvt/roles/list/paged");
  });

  test("createUser posts the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ email: "new@user.com", id: "abc", name: "New User" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://acme.vtexcommercestable.com.br" });
    const created = await client.createUser({ email: "new@user.com", name: "New User" });
    expect(created.id).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://acme.vtexcommercestable.com.br/api/license-manager/users");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "new@user.com", name: "New User" });
  });

  test("getUser interpolates and encodes the userId path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "a b", name: "user" }));
    const client = new OrchidClient({ fetch });
    await client.getUser({ userId: "a b" });
    expect(calls[0]?.url).toBe("https://vtex.local/api/license-manager/users/a%20b");
  });

  test("getRolesByUser and putRolesInUser target the roles path", async () => {
    const { fetch, calls } = mockFetch((url, init) =>
      init?.method === "PUT" ? new Response(null, { status: 204 }) : json([{ id: 957, name: "Call center operator" }])
    );
    const client = new OrchidClient({ fetch });
    const roles = await client.getRolesByUser({ userId: "user-1" });
    expect(roles).toHaveLength(1);
    await client.putRolesInUser({ userId: "user-1", roleIds: [9000, 9111] });
    expect(calls[1]?.method).toBe("PUT");
    expect(calls[1]?.url).toBe("https://vtex.local/api/license-manager/users/user-1/roles");
    expect(JSON.parse(calls[1]?.body ?? "[]")).toEqual([9000, 9111]);
  });

  test("removeRoleFromUser deletes with both path params and a 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.removeRoleFromUser({ userId: "u1", roleId: "957" })).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://vtex.local/api/license-manager/users/u1/roles/957");
  });

  test("getAccount and getByAccount decode account payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/stores")
        ? json([{ hosts: ["loja.example.com"], id: 1213, name: "example" }])
        : json({ accountName: "apiexamples", id: "71fe", isActive: true })
    );
    const client = new OrchidClient({ fetch });
    const account = await client.getAccount();
    expect(account.accountName).toBe("apiexamples");
    const stores = await client.getByAccount();
    expect(stores[0]?.name).toBe("example");
    expect(calls).toHaveLength(2);
  });

  test("app key endpoints: list, create and update", async () => {
    const { fetch, calls } = mockFetch((_url, init) => {
      if (init?.method === "POST") {
        return json({ appKey: "k", appToken: "t", createdIn: "2020", id: "1", isActive: true, label: "l" });
      }
      if (init?.method === "PUT") {
        return new Response(null, { status: 200 });
      }
      return json([{ appKey: "k", createdIn: "2020", id: "1", isActive: true, label: "l" }]);
    });
    const client = new OrchidClient({ fetch });
    const keys = await client.getAppKeysFromAccount();
    expect(keys[0]?.label).toBe("l");
    const created = await client.createNewAppKey({ label: "my new appkey" });
    expect(created.appToken).toBe("t");
    await client.updateAppkey({ id: "1", body: { isActive: false } });
    expect(calls[2]?.method).toBe("PUT");
    expect(calls[2]?.url).toBe("https://vtex.local/api/vlm/appkeys/1");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ isActive: false });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getByAccount()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "Unexpected error" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.updateAppkey({ id: "1", body: { isActive: true } }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Message: "Unexpected error" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "Invalid UserId" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUser({ userId: "bad" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getAccount()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" } });
    await expect(client.getAccount()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects missing path parameters and cross-origin base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/api/license-manager/users/{userId}")).toThrow("Missing path parameter");
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/api/vlm/account")).toThrow("Unsupported protocol");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getAccount({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_list_users handler executes the SDK call", async () => {
    const payload = { items: [], paging: { page: 1, pages: 1, perPage: 10, total: 0 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_list_users");
    if (!tool) {
      throw new Error("get_list_users tool missing");
    }
    const result = await tool.handler({ numItems: 3, pageNumber: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("numItems")).toBe("3");
  });

  test("create_user validates input and posts the body", async () => {
    const { fetch, calls } = mockFetch(() => json({ email: "x@y.com", id: "id-1", name: "X" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_user", { email: "not-an-email", name: "X" });
    expect(invalid.isError).toBe(true);
    const created = await server.callTool("create_user", { email: "x@y.com", name: "X" });
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").id).toBe("id-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "x@y.com", name: "X" });
  });

  test("mutation handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ HttpStatusCode: 400, Message: "Token not exists" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("update_app_key", { id: "1", isActive: false });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("role mutation handlers succeed on 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const put = await server.callTool("put_roles_in_user", { userId: "u1", roleIds: [1, 2] });
    expect(put.isError).toBeUndefined();
    expect(put.content[0]?.text).toBe("Roles added");
    const removed = await server.callTool("remove_role_from_user", { userId: "u1", roleId: "9" });
    expect(removed.content[0]?.text).toBe("Role removed");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
