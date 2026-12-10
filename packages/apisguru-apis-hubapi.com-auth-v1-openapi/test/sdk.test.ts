import { describe, expect, test } from "bun:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { AuthApiError, AuthClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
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
  extra: { maxRetries?: number; baseDelayMs?: number; token?: string } = {}
): AuthClient {
  return new AuthClient({
    baseUrl: "https://api.hubapi.com",
    token: extra.token ?? "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const accessTokenInfo = {
  app_id: 1234,
  expires_in: 1800,
  hub_domain: "example.hubspot.com",
  hub_id: 42,
  scopes: ["oauth", "crm.objects.contacts.read"],
  token: "access-abc",
  token_type: "access",
  user: "dev@example.com",
  user_id: 7,
};

const refreshTokenInfo = {
  client_id: "client-1",
  hub_domain: "example.hubspot.com",
  hub_id: 42,
  scopes: ["oauth"],
  token: "refresh-abc",
  token_type: "refresh",
  user: "dev@example.com",
  user_id: 7,
};

const tokenResponse = {
  access_token: "new-access",
  expires_in: 1800,
  refresh_token: "new-refresh",
  token_type: "bearer",
};

describe("AuthClient", () => {
  test("getAccessToken issues an authenticated GET and returns the token info", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, accessTokenInfo));
    const client = makeClient(fetch);
    const info = await client.getAccessToken("access-abc");
    expect(info).toEqual(accessTokenInfo);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.hubapi.com/oauth/v1/access-tokens/access-abc");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
  });

  test("getRefreshToken interpolates the token into the refresh-tokens path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, refreshTokenInfo));
    const client = makeClient(fetch);
    const info = await client.getRefreshToken("refresh-abc");
    expect(info.client_id).toBe("client-1");
    expect(calls[0]?.url).toBe("https://api.hubapi.com/oauth/v1/refresh-tokens/refresh-abc");
  });

  test("deleteRefreshToken accepts a 204 No Content response", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(client.deleteRefreshToken("refresh-abc")).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.hubapi.com/oauth/v1/refresh-tokens/refresh-abc");
  });

  test("createToken posts a urlencoded form body and returns the token payload", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, tokenResponse));
    const client = makeClient(fetch);
    const result = await client.createToken({
      client_id: "client-1",
      client_secret: "shhh",
      code: "auth-code",
      grant_type: "authorization_code",
      redirect_uri: "https://app.example.com/callback",
    });
    expect(result).toEqual(tokenResponse);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(String(calls[0]?.body));
    expect(form.get("grant_type")).toBe("authorization_code");
    expect(form.get("code")).toBe("auth-code");
    expect(form.get("redirect_uri")).toBe("https://app.example.com/callback");
    expect(form.get("refresh_token")).toBeNull();
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { message: "unavailable" }) : jsonResponse(200, accessTokenInfo)
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const info = await client.getAccessToken("access-abc");
    expect(info.hub_id).toBe(42);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { message: "slow down" }, { "Retry-After": "0" }) : jsonResponse(200, tokenResponse)
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.createToken({ grant_type: "refresh_token", refresh_token: "refresh-abc" });
    expect(result.access_token).toBe("new-access");
    expect(calls).toHaveLength(2);
  });

  test("surfaces an AuthApiError carrying the status and parsed body", async () => {
    const errorBody = {
      category: "VALIDATION_ERROR",
      correlationId: "aeb5f871-7f07-4993-9211-075dc63e7cbf",
      message: "Invalid input",
    };
    const { fetch } = mockTransport(() => jsonResponse(400, errorBody));
    const client = makeClient(fetch);
    const err = await client.getAccessToken("bad-token").catch((e: unknown) => e);
    expect(err instanceof AuthApiError).toBe(true);
    const apiError = err as AuthApiError;
    expect(apiError.status).toBe(400);
    expect(apiError.asApiErrorBody()?.category).toBe("VALIDATION_ERROR");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, accessTokenInfo));
    let counter = 0;
    const client = new AuthClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.getAccessToken("a");
    await client.getAccessToken("b");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});

describe("buildUrl", () => {
  test("encodes path parameters and drops undefined query values", () => {
    const url = buildUrl("https://api.hubapi.com", "/oauth/v1/access-tokens/{token}", { token: "a b" }, {
      limit: 10,
      cursor: undefined,
    });
    expect(url).toBe("https://api.hubapi.com/oauth/v1/access-tokens/a%20b?limit=10");
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.hubapi.com", "/oauth/v1/access-tokens/{token}", { token: "../admin" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/oauth/v1/token")).toThrow();
  });

  test("rejects CRLF injection through path values", () => {
    expect(() => buildUrl("https://api.hubapi.com", "/oauth/v1/token/{token}", { token: "a\r\nX: 1" })).toThrow();
  });

  test("requires every path placeholder to be supplied", () => {
    expect(() => buildUrl("https://api.hubapi.com", "/oauth/v1/access-tokens/{token}")).toThrow(
      "Missing required path parameter: token"
    );
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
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

  test("get_access_token_info handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, accessTokenInfo));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_access_token_info", { token: "access-abc" }, client);
    expect(result).toEqual(accessTokenInfo);
    expect(calls[0]?.url).toBe("https://api.hubapi.com/oauth/v1/access-tokens/access-abc");
  });

  test("archive_refresh_token handler performs the DELETE", async () => {
    const { fetch, calls } = mockTransport(() => new Response(null, { status: 204 }));
    const client = makeClient(fetch);
    await expect(callMcpTool("archive_refresh_token", { token: "refresh-abc" }, client)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.hubapi.com/oauth/v1/refresh-tokens/refresh-abc");
  });

  test("create_token handler validates and forwards the form body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, tokenResponse));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_token",
      { body: { grant_type: "refresh_token", refresh_token: "refresh-abc", client_id: "client-1" } },
      client
    );
    expect(result).toEqual(tokenResponse);
    const form = new URLSearchParams(String(calls[0]?.body));
    expect(form.get("grant_type")).toBe("refresh_token");
    expect(form.get("refresh_token")).toBe("refresh-abc");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_access_token_info");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ token: "abc", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ token: "abc" }).success).toBe(true);
    const createToken = MCP_TOOLS_BY_NAME.get("create_token");
    expect(createToken?.inputSchema.safeParse({ body: { grant_type: "authorization_code" } }).success).toBe(false);
    expect(createToken?.inputSchema.safeParse({ body: { grant_type: "refresh_token" } }).success).toBe(false);
    expect(createToken?.inputSchema.safeParse({ body: { grant_type: "refresh_token", refresh_token: "r" } }).success).toBe(
      true
    );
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
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package resolves under the expected packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-hubapi.com-auth-v1-openapi", "test"))).toBe(true);
  });
});
