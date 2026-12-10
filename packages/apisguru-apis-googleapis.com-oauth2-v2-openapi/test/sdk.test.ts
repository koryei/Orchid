import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OAuth2Client,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolNameFor } from "../src/mcp";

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

const BASE = "https://www.googleapis.com";

describe("endpoint manifest", () => {
  test("covers every operation of the OpenAPI document", () => {
    expect(SDK_ENDPOINTS).toHaveLength(3);
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /oauth2/v2/tokeninfo",
      "GET /oauth2/v2/userinfo",
      "GET /userinfo/v2/me",
    ]);
    const byId = new Map(SDK_ENDPOINTS.map((entry) => [entry.operationId, entry]));
    expect(byId.get("oauth2.userinfo.v2.me.get")?.path).toBe("/userinfo/v2/me");
  });
});

describe("OAuth2Client", () => {
  test("getTokeninfo posts to the tokeninfo endpoint with query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ audience: "demo", expires_in: 3600, verified_email: true })
    );
    const client = new OAuth2Client({ fetch });
    const info = await client.getTokeninfo({ access_token: "abc", prettyPrint: false });
    expect(info).toEqual({ audience: "demo", expires_in: 3600, verified_email: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/oauth2/v2/tokeninfo");
    expect(url.searchParams.get("access_token")).toBe("abc");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getUserinfo and getUserinfoV2Me hit the userinfo endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ email: "user@example.com", id: "1" }));
    const client = createClient({ fetch, accessToken: "token" });
    expect(await client.getUserinfo({ fields: "email" })).toEqual({ email: "user@example.com", id: "1" });
    expect(await client.getUserinfoV2Me({ quotaUser: "quota" })).toEqual({
      email: "user@example.com",
      id: "1",
    });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/oauth2/v2/userinfo");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("fields")).toBe("email");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/userinfo/v2/me");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("quotaUser")).toBe("quota");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token");
  });

  test("call() forwards query parameters, drops empty values and serialises bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new OAuth2Client({ fetch });
    await client.call("oauth2.tokeninfo", {
      query: { id_token: "id", alt: "json", skip: undefined, blank: "" },
      body: { note: "payload" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/oauth2/v2/tokeninfo");
    expect(url.searchParams.get("id_token")).toBe("id");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(url.searchParams.has("blank")).toBe(false);
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ note: "payload" });
  });

  test("rejects path traversal, unknown operations and missing path parameters", () => {
    const client = new OAuth2Client({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/userinfo/{id}", { id: "../secret" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/userinfo/{id}", { id: "a/b" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/userinfo/{id}", { id: "" })).toThrow("Empty path parameter");
    expect(client.buildUrl("/userinfo/{id}", { id: "user 1" }).pathname).toBe("/userinfo/user%201");
    expect(() => client.endpoint("oauth2.nope.nope")).toThrow("Unknown operation");
    expect(() => client.buildUrl("/userinfo/{id}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and keeps the base path prefix", () => {
    expect(() => new OAuth2Client({ baseUrl: "ftp://example.test" }).buildUrl("/userinfo/v2/me")).toThrow(
      "Unsupported protocol"
    );
    expect(new OAuth2Client({ baseUrl: "https://example.test/api/" }).buildUrl("/userinfo/v2/me").toString()).toBe(
      "https://example.test/api/userinfo/v2/me"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "rate" }, 429, { "Retry-After": "0" }) : json({ email: "retried@example.com" })
    );
    const client = new OAuth2Client({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getUserinfo()).resolves.toEqual({ email: "retried@example.com" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OAuth2Client({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getUserinfoV2Me().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "missing" }, 404));
    const client = new OAuth2Client({ fetch, maxRetries: 3 });
    await expect(client.getUserinfo()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OAuth2Client({ fetch, maxRetries: 0 });
    await expect(client.getUserinfo()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection in custom headers and tokens", async () => {
    const { fetch } = mockFetch(() => json({}));
    await expect(
      new OAuth2Client({ fetch, headers: { "X-Bad": "a\r\nInjected: 1" }, maxRetries: 0 }).getUserinfo()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    await expect(
      new OAuth2Client({ fetch, accessToken: "abc\ndef", maxRetries: 0 }).getUserinfo()
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OAuth2Client({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getUserinfo({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("builds one tool per endpoint with strict Zod schemas and handlers", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
    expect(toolNameFor("oauth2.userinfo.v2.me.get")).toBe("userinfo_v2_me_get");
    expect(toolNameFor("oauth2.tokeninfo")).toBe("tokeninfo");
  });

  test("tokeninfo schema validates the documented query parameters", () => {
    const tool = MCP_TOOLS.find((entry) => entry.operationId === "oauth2.tokeninfo");
    if (!tool) {
      throw new Error("tokeninfo tool missing");
    }
    expect(tool.inputSchema.safeParse({ query: { access_token: "abc", alt: "json" } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ query: { alt: "xml" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { quotaUser: "x".repeat(41) } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ query: { access_token: 5 } }).success).toBe(false);
  });

  test("handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json({ email: "user@example.com", id: "7" }));
    const tools = createMcpTools(new OAuth2Client({ fetch }));
    const tool = tools.find((entry) => entry.operationId === "oauth2.userinfo.get");
    if (!tool) {
      throw new Error("userinfo tool missing");
    }
    const result = await tool.handler({ query: { fields: "email" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"email\":\"user@example.com\",\"id\":\"7\"}");
    expect(calls[0]?.url).toBe(`${BASE}/oauth2/v2/userinfo?fields=email`);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const server = createMcpServer(new OAuth2Client({ fetch, maxRetries: 0 }));
    const name = toolNameFor("oauth2.userinfo.get");
    const invalid = await server.callTool(name, { extra: true });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool(name, {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new OAuth2Client({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toBe("Unknown tool: does_not_exist");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-oauth2-v2-openapi");
    expect(server.version).toBe("v2");
  });
});
