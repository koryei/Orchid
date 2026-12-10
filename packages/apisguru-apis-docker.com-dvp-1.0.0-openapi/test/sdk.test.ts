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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const ALL_ENDPOINTS = [
  "GET /",
  "GET /namespaces/{namespace}",
  "GET /namespaces/{namespace}/pulls/exports/years",
  "GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}",
  "GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}",
  "GET /namespaces/{namespace}/pulls/exports/years/{year}/{timespantype}/{timespan}/{dataview}",
  "POST /v2/users/2fa-login",
  "POST /v2/users/login",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect([...keys].sort()).toEqual([...ALL_ENDPOINTS].sort());
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getNamespaces calls the analytics root and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json({ namespaces: ["acme", "globex"] }));
    const client = new OrchidClient({ fetch, token: "jwt-token" });
    const result = await client.getNamespaces();
    expect(result.namespaces).toEqual(["acme", "globex"]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://hub.docker.com/api/publisher/analytics/v1/");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
  });

  test("getNamespace interpolates and encodes the namespace path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ namespace: "acme", extraRepos: ["tooling"] }));
    const client = createClient({ fetch });
    const result = await client.getNamespace("acme corp");
    expect(result.namespace).toBe("acme");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/publisher/analytics/v1/namespaces/acme%20corp");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("getNamespaceYears and getNamespaceTimespans build the nested paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/years") ? json({ years: [{ year: 2023 }] }) : json({ weeks: [{ week: 12 }] })
    );
    const client = new OrchidClient({ fetch });
    const years = await client.getNamespaceYears("acme");
    expect(years.years).toEqual([{ year: 2023 }]);
    const timespans = await client.getNamespaceTimespans("acme", 2023, "weeks");
    expect(timespans).toEqual({ weeks: [{ week: 12 }] });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/publisher/analytics/v1/namespaces/acme/pulls/exports/years"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/api/publisher/analytics/v1/namespaces/acme/pulls/exports/years/2023/weeks"
    );
  });

  test("getNamespaceTimespanMetadata and getNamespaceDataByTimespan reach the deep paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/summary")
        ? json({ data: [{ url: "https://example.test/export.csv", size: 42 }] })
        : json({ month: 5 })
    );
    const client = new OrchidClient({ fetch });
    const metadata = await client.getNamespaceTimespanMetadata("acme", 2023, "months", 5);
    expect(metadata).toEqual({ month: 5 });
    const data = await client.getNamespaceDataByTimespan("acme", 2023, "months", 5, "summary");
    expect(data.data?.[0]?.size).toBe(42);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/api/publisher/analytics/v1/namespaces/acme/pulls/exports/years/2023/months/5"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/api/publisher/analytics/v1/namespaces/acme/pulls/exports/years/2023/months/5/summary"
    );
  });

  test("postUsersLogin sends a JSON body to the hub host without an auth header", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "issued" }));
    const client = new OrchidClient({ fetch, token: "should-not-be-sent" });
    const result = await client.postUsersLogin({ username: "me", password: "pat" });
    expect(result.token).toBe("issued");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://hub.docker.com/v2/users/login");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ username: "me", password: "pat" });
  });

  test("postUsers2FALogin posts the intermediate token and code", async () => {
    const { fetch, calls } = mockFetch(() => json({ token: "final" }));
    const client = new OrchidClient({ fetch });
    const result = await client.postUsers2FALogin({ login_2fa_token: "mid", code: "123456" });
    expect(result.token).toBe("final");
    expect(calls[0]?.url).toBe("https://hub.docker.com/v2/users/2fa-login");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ login_2fa_token: "mid", code: "123456" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ namespaces: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getNamespaces()).resolves.toEqual({ namespaces: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getNamespaces().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getNamespace("acme")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getNamespaces()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts in flight requests through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getNamespaces({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsafe path parameters and non-http base URLs", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getNamespace("../secrets")).rejects.toThrow("Unsafe path parameter");
    const ftpClient = new OrchidClient({ fetch, baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences in configured header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.getNamespaces()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...keys].sort()).toEqual([...ALL_ENDPOINTS].sort());
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("handlers execute the SDK calls for a read and a write operation", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/login") ? json({ token: "issued" }) : json({ namespaces: ["acme"] })
    );
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const list = tools.find((entry) => entry.name === "get_namespaces");
    const login = tools.find((entry) => entry.name === "post_users_login");
    if (!list || !login) {
      throw new Error("expected MCP tools are missing");
    }
    const listResult = await list.handler({});
    expect(listResult.isError).toBeUndefined();
    expect(listResult.content[0]?.text).toBe("{\"namespaces\":[\"acme\"]}");
    const loginResult = await login.handler({ username: "me", password: "pat" });
    expect(loginResult.isError).toBeUndefined();
    expect(calls).toHaveLength(2);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_namespace_timespans", { namespace: "acme", year: 2023 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_namespace", { namespace: "acme" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(ALL_ENDPOINTS.length);
    expect(server.version).toBe("1.0.0");
  });
});
