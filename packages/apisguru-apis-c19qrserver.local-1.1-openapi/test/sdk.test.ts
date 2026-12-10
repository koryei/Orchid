import { describe, expect, test } from "bun:test";
import { C19ApiError, C19Client, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): C19Client {
  return new C19Client({
    baseUrl: "http://c19qrserver.local",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("C19Client", () => {
  test("login posts credentials without a token header", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { token: "abc", login_id: 1, name: "Jane", admin: true, read_only: false })
    );
    const client = makeClient(fetch);
    const res = await client.login({ email: "jane@example.com", password: "hunter2", source: "web" });
    expect(res.token).toBe("abc");
    expect(res.login_id).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/login");
    expect(calls[0]?.headers.get("token")).toBeNull();
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      email: "jane@example.com",
      password: "hunter2",
      source: "web",
    });
  });

  test("logout sends the token header and tolerates an empty body", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.logout()).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/logout");
    expect(calls[0]?.headers.get("token")).toBe("test-token");
  });

  test("createSignin posts the signin payload and returns the result", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { result: 1 }));
    const client = makeClient(fetch);
    const res = await client.createSignin({ name: "John Q. Public", phone: "(111)222-3333", dt: 1593409124.23 });
    expect(res.result).toBe(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signin");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      name: "John Q. Public",
      phone: "(111)222-3333",
      dt: 1593409124.23,
    });
  });

  test("listSignins forwards paging query parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ id: 5, name: "A", phone: "1" }]));
    const client = makeClient(fetch);
    const rows = await client.listSignins({ less_than: 5, return_count: 10 });
    expect(rows).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signins?less_than=5&return_count=10");
  });

  test("listSignins omits undefined paging parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await client.listSignins();
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signins");
  });

  test("getSignin interpolates the signinId path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: 7, name: "B", phone: "2" }));
    const client = makeClient(fetch);
    const row = await client.getSignin(7);
    expect(row.id).toBe(7);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signin/7");
  });

  test("updateSignin puts the body and returns a user record", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: 7, name: "B", admin: false }));
    const client = makeClient(fetch);
    const res = await client.updateSignin(7, { name: "B", phone: "2" });
    expect(res.id).toBe(7);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signin/7");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "B", phone: "2" });
  });

  test("deleteSignin issues a DELETE", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteSignin(7)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signin/7");
  });

  test("createUser posts a user payload and returns the reset code", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { email: "user@example.com", guid: "d5e53b3a-ffc1-4436-b085-04aaed5ec861" })
    );
    const client = makeClient(fetch);
    const res = await client.createUser({ name: "Jane Doe", email: "user@example.com", admin: true });
    expect(res.guid).toBe("d5e53b3a-ffc1-4436-b085-04aaed5ec861");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/user");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      name: "Jane Doe",
      email: "user@example.com",
      admin: true,
    });
  });

  test("listUsers and getUser read team member records", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(200, [{ id: 1 }]) : jsonResponse(200, { id: 2, name: "Two" })
    );
    const client = makeClient(fetch);
    const all = await client.listUsers();
    const one = await client.getUser(2);
    expect(all).toEqual([{ id: 1 }]);
    expect(one.name).toBe("Two");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/users");
    expect(calls[1]?.url).toBe("http://c19qrserver.local/user/2");
  });

  test("deleteUser issues a DELETE on the user path", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await expect(client.deleteUser(3)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/user/3");
  });

  test("changePassword and verifyPasswordChange post JSON bodies", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await client.changePassword({ old_password: "hunter3", password: "hunter4" });
    await client.verifyPasswordChange({ guid: "code-1", password: "hunter5" });
    expect(calls[0]?.url).toBe("http://c19qrserver.local/changePassword");
    expect(calls[1]?.url).toBe("http://c19qrserver.local/verifyPasswordChange");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ old_password: "hunter3", password: "hunter4" });
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ guid: "code-1", password: "hunter5" });
  });

  test("requestPasswordReset returns the generated code", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { email: "user@example.com", guid: "code-2" }));
    const client = makeClient(fetch);
    const res = await client.requestPasswordReset({ email: "user@example.com" });
    expect(res.guid).toBe("code-2");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/requestPasswordReset");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "Key Failure" }) : jsonResponse(200, [{ id: 1 }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const rows = await client.listSignins();
    expect(rows).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { message: "rate limited" }, { "Retry-After": "0" })
        : jsonResponse(200, { token: "fresh" })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const res = await client.login({ email: "a@b.co", password: "x" });
    expect(res.token).toBe("fresh");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a C19ApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { message: "Login Failed" }));
    const client = makeClient(fetch);
    const err = await client.listUsers().catch((caught: unknown) => caught);
    expect(err instanceof C19ApiError).toBe(true);
    const apiError = err as C19ApiError;
    expect(apiError.status).toBe(401);
    expect(apiError.apiMessage).toBe("Login Failed");
  });

  test("refreshes the token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    let counter = 0;
    const client = new C19Client({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listUsers();
    await client.listUsers();
    expect(calls[0]?.headers.get("token")).toBe("token-1");
    expect(calls[1]?.headers.get("token")).toBe("token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and appends query strings", () => {
    const url = buildUrl("http://c19qrserver.local", "/signin/{signinId}", { signinId: 12 }, { q: "a b" });
    expect(url).toBe("http://c19qrserver.local/signin/12?q=a+b");
  });

  test("preserves a base path prefix", () => {
    const url = buildUrl("http://c19qrserver.local/api/v1", "/users");
    expect(url).toBe("http://c19qrserver.local/api/v1/users");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("http://c19qrserver.local", "/signin/{signinId}", { signinId: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/users")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("http://c19qrserver.local", "/signin/{signinId}")).toThrow(
      "Missing required path parameter: signinId"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("http://c19qrserver.local", "/users", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("login tool reaches the SDK client without auth", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { token: "t1", login_id: 1 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("login", { email: "a@b.co", password: "pw" }, client);
    expect(result).toEqual({ token: "t1", login_id: 1 });
    expect(calls[0]?.url).toBe("http://c19qrserver.local/login");
    expect(calls[0]?.headers.get("token")).toBeNull();
  });

  test("create_signin tool validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { result: 1 }));
    const client = makeClient(fetch);
    const result = await callMcpTool("create_signin", { name: "Jane", phone: "555" }, client);
    expect(result).toEqual({ result: 1 });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ name: "Jane", phone: "555" });
  });

  test("get_signin handler interpolates the path parameter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { id: 9, name: "K", phone: "5" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_signin", { signinId: 9 }, client);
    expect(result).toEqual({ id: 9, name: "K", phone: "5" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signin/9");
  });

  test("list_signins handler forwards paging parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, []));
    const client = makeClient(fetch);
    await callMcpTool("list_signins", { less_than: 20, return_count: 5 }, client);
    expect(calls[0]?.url).toBe("http://c19qrserver.local/signins?less_than=20&return_count=5");
  });

  test("create_user handler forwards the payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { email: "u@e.com", guid: "g" }));
    const client = makeClient(fetch);
    const body = { name: "Jane Doe", email: "u@e.com", admin: true, read_only: false };
    const result = await callMcpTool("create_user", body, client);
    expect(result).toEqual({ email: "u@e.com", guid: "g" });
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("delete_user handler deletes by id", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 200 }));
    const client = makeClient(fetch);
    await callMcpTool("delete_user", { userId: 4 }, client);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("http://c19qrserver.local/user/4");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_signin");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ signinId: 1, extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ signinId: "1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ signinId: 1 }).success).toBe(true);
  });

  test("request_password_reset rejects a malformed email", () => {
    const tool = MCP_TOOLS_BY_NAME.get("request_password_reset");
    expect(tool?.inputSchema.safeParse({ email: "not-an-email" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ email: "user@example.com" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });

  test("SDK_ENDPOINTS covers all fourteen documented operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(14);
  });
});
