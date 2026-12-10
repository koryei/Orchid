import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /oauth2/v1/tokeninfo",
      "GET /oauth2/v1/userinfo",
      "GET /userinfo/v2/me",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTokeninfo posts access_token and id_token as query params", async () => {
    const payload = { audience: "app.apps.googleusercontent.com", scope: "openid email", expires_in: 3600 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getTokeninfo({ accessToken: "ya29.token", idToken: "eyJ.id" });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://www.googleapis.com");
    expect(url.pathname).toBe("/oauth2/v1/tokeninfo");
    expect(url.searchParams.get("access_token")).toBe("ya29.token");
    expect(url.searchParams.get("id_token")).toBe("eyJ.id");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUserinfo forwards common Google parameters", async () => {
    const payload = { email: "user@example.com", name: "Ada", verified_email: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getUserinfo({
      alt: "json",
      fields: "email,name",
      key: "api-key",
      oauthToken: "oauth-token",
      prettyPrint: true,
      quotaUser: "quota-1",
      userIp: "127.0.0.1",
    });
    expect(result.email).toBe("user@example.com");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/oauth2/v1/userinfo");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("email,name");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(url.searchParams.get("oauth_token")).toBe("oauth-token");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(url.searchParams.get("userIp")).toBe("127.0.0.1");
  });

  test("getMe hits the v2 endpoint and sends the bearer token", async () => {
    const payload = { id: "1234", hd: "example.com", locale: "en" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "secret-token", baseUrl: "https://example.test/api/" });
    const result = await client.getMe();
    expect(result.hd).toBe("example.com");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/userinfo/v2/me");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getUserinfo({ fields: "", quotaUser: undefined });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate limited" }, 429, { "Retry-After": "0" }) : json({ email: "a@b.c" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMe()).resolves.toEqual({ email: "a@b.c" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTokeninfo({ accessToken: "t" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid_token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getUserinfo()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getMe()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getMe({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/oauth2/v1/userinfo")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getMe()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /oauth2/v1/tokeninfo",
      "GET /oauth2/v1/userinfo",
      "GET /userinfo/v2/me",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_tokeninfo handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ scope: "openid" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_tokeninfo");
    if (!tool) {
      throw new Error("get_tokeninfo tool missing");
    }
    const result = await tool.handler({ accessToken: "abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"scope\":\"openid\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("access_token")).toBe("abc");
  });

  test("get_userinfo handler validates input and forwards quotaUser", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "Ada" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_userinfo", { quotaUser: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_userinfo", { quotaUser: "quota-9", prettyPrint: false });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("quotaUser")).toBe("quota-9");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("get_me handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "boom" } }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_me", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
