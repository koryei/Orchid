import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, SimpliVpnClient, createClient } from "../src/client.js";
import {
  EmptyInput,
  LoginInput,
  MCP_TOOLS,
  RegisterInput,
  UsernameInput,
  createEnableUserTool,
  createGetServersTool,
  createLoginTool,
  createRegisterTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  contentType: string | null;
  body: string | null;
}

const SERVERS_SAMPLE = [{ id: 1, name: "us-east-1", country: "US" }];
const LOGIN_SAMPLE = { token: "jwt-token-value" };

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all seven SimpliVPN operations", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /server-summaries",
      "GET /servers",
      "POST /disable-user",
      "POST /enable-user",
      "POST /login",
      "POST /register",
      "POST /username-available",
    ]);
    const operationIds = SDK_ENDPOINTS.map((entry) => entry.operationId);
    expect(operationIds).toContain("DisableUser");
    expect(operationIds).toContain("UsernameAvailable");
  });

  test("MCP_TOOLS mirrors the SDK endpoints with schemas and handlers", () => {
    const toolKeys = MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("login")?.path).toBe("/login");
    expect(findTool("get_servers")?.method).toBe("GET");
    expect(findTool("missing")).toBeUndefined();
  });
});

describe("SimpliVpnClient", () => {
  test("getServers sends a GET with the bearer token", async () => {
    const mock = makeFetch([jsonResponse(SERVERS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, token: "user-token" });
    const result = await client.getServers();

    expect(result.status).toBe(200);
    expect(Array.isArray(result.body)).toBe(true);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBe("Bearer user-token");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.simplivpn.net");
    expect(url.pathname).toBe("/servers");
  });

  test("getServerSummaries hits /server-summaries", async () => {
    const mock = makeFetch([jsonResponse([{ server: "us-east-1", sessions: 4 }])]);
    const client = new SimpliVpnClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await client.getServerSummaries();

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/server-summaries");
  });

  test("login posts credentials and caches the returned token", async () => {
    const mock = makeFetch([jsonResponse(LOGIN_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    expect(client.credential).toBeUndefined();

    await client.login({ username: "alice", password: "s3cret" });
    expect(client.credential).toBe("jwt-token-value");

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(call?.authorization).toBeNull();
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ username: "alice", password: "s3cret" });
  });

  test("register uses the admin API key and forwards await", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "admin-key" });
    await client.register({ username: "bob", password: "hunter2", await: true });

    const call = mock.calls[0];
    expect(call?.authorization).toBe("Bearer admin-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ username: "bob", password: "hunter2", await: true });
  });

  test("disableUser and enableUser post the username body", async () => {
    const mock = makeFetch([jsonResponse({}), jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, token: "tkn" });
    await client.disableUser({ username: "carol" });
    await client.enableUser({ username: "carol" });

    expect(mock.calls[0]?.url).toContain("/disable-user");
    expect(mock.calls[1]?.url).toContain("/enable-user");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({ username: "carol" });
  });

  test("usernameAvailable posts to /username-available", async () => {
    const mock = makeFetch([jsonResponse({ available: true })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "admin-key" });
    const result = await client.usernameAvailable({ username: "dave" });

    expect(result.body).toEqual({ available: true });
    expect(mock.calls[0]?.url).toContain("/username-available");
  });

  test("rejects an empty username before making a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.usernameAvailable({ username: "  " })).rejects.toThrow(
      "username must be a non-empty string"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After, then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "slow down" }, 429, { "Retry-After": "0" }),
      jsonResponse(SERVERS_SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, token: "tkn" });
    const result = await client.getServers();

    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "unauthorized" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getServers()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getServers()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SERVERS_SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getServers()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("enable_user handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createEnableUserTool({ fetch: mock.fetch, token: "tkn" });
    const parsed = tool.inputSchema.safeParse({ username: "erin" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls.length).toBe(1);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ username: "erin" });
  });

  test("login handler forwards credentials", async () => {
    const mock = makeFetch([jsonResponse(LOGIN_SAMPLE)]);
    const tool = createLoginTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ username: "alice", password: "pw" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.body).toEqual(LOGIN_SAMPLE);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/login");
  });

  test("register handler forwards await when provided", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tool = createRegisterTool({ fetch: mock.fetch, apiKey: "admin-key" });
    const parsed = tool.inputSchema.safeParse({ username: "bob", password: "pw", await: false });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      username: "bob",
      password: "pw",
      await: false,
    });
  });

  test("get_servers handler works with an empty input object", async () => {
    const mock = makeFetch([jsonResponse(SERVERS_SAMPLE)]);
    const tool = createGetServersTool({ fetch: mock.fetch, token: "tkn" });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(1);
  });

  test("schemas enforce required fields and reject unknown properties", () => {
    expect(UsernameInput.safeParse({}).success).toBe(false);
    expect(UsernameInput.safeParse({ username: "" }).success).toBe(false);
    expect(LoginInput.safeParse({ username: "a" }).success).toBe(false);
    expect(RegisterInput.safeParse({ username: "a", password: "b", extra: 1 }).success).toBe(false);
    expect(EmptyInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(EmptyInput.safeParse({}).success).toBe(true);
  });
});
