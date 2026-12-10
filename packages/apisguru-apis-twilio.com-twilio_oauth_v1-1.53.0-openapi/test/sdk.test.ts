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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with its operationId", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/.well-known/openid-configuration",
      "GET /v1/certs",
      "POST /v1/device/code",
      "POST /v1/token",
      "GET /v1/userinfo",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "FetchOpenidDiscovery",
      "FetchCerts",
      "CreateDeviceCode",
      "CreateToken",
      "FetchUserInfo",
    ]);
  });
});

describe("OrchidClient", () => {
  test("fetchOpenidDiscovery decodes the discovery document from the oauth host", async () => {
    const doc = {
      issuer: "https://oauth.twilio.com",
      token_endpoint: "https://oauth.twilio.com/v1/token",
      scopes_supported: ["openid", "profile"],
    };
    const { fetch, calls } = mockFetch(() => json(doc));
    const client = new OrchidClient({ fetch });
    const result = await client.fetchOpenidDiscovery();
    expect(result).toEqual(doc);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://oauth.twilio.com/v1/.well-known/openid-configuration");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("fetchCerts sends HTTP Basic auth derived from account SID and token", async () => {
    const { fetch, calls } = mockFetch(() => json({ keys: [{ kid: "k1" }], url: "https://oauth.twilio.com/v1/certs" }));
    const client = createClient({ fetch, accountSid: "AC123", authToken: "secret" });
    const certs = await client.fetchCerts();
    expect(certs.url).toBe("https://oauth.twilio.com/v1/certs");
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:secret")}`);
  });

  test("createDeviceCode posts a form-urlencoded body with repeated Scopes", async () => {
    const payload = { device_code: "dc-1", user_code: "uc-1", expires_in: 600, interval: 5 };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.createDeviceCode({ ClientSid: "OA123", Scopes: ["openid", "profile"] });
    expect(result).toEqual(payload);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("ClientSid")).toBe("OA123");
    expect(form.getAll("Scopes")).toEqual(["openid", "profile"]);
    expect(form.has("Audiences")).toBe(false);
  });

  test("createToken forwards grant fields and omits undefined ones", async () => {
    const payload = { access_token: "at-1", access_token_expires_at: "2025-01-01T00:00:00Z" };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const client = new OrchidClient({ fetch });
    const token = await client.createToken({
      GrantType: "authorization_code",
      ClientSid: "OA123",
      Code: "auth-code",
      CodeVerifier: "verifier",
    });
    expect(token.access_token).toBe("at-1");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("GrantType")).toBe("authorization_code");
    expect(form.get("Code")).toBe("auth-code");
    expect(form.get("CodeVerifier")).toBe("verifier");
    expect(form.has("RefreshToken")).toBe(false);
  });

  test("fetchUserInfo returns consented subject claims", async () => {
    const user = { user_sid: "US00000000000000000000000000000000", email: "dev@example.test" };
    const { fetch, calls } = mockFetch(() => json(user));
    const client = new OrchidClient({ fetch });
    const info = await client.fetchUserInfo();
    expect(info.user_sid).toBe("US00000000000000000000000000000000");
    expect(calls[0]?.url).toBe("https://oauth.twilio.com/v1/userinfo");
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ keys: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.fetchCerts()).resolves.toEqual({ keys: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.fetchCerts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.fetchUserInfo()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.fetchCerts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts when the caller signal fires", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.fetchCerts({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://oauth.twilio.com" });
    expect(() => client.buildUrl("/v1/certs")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nB: c" } });
    await expect(client.fetchCerts()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/.well-known/openid-configuration",
      "GET /v1/certs",
      "POST /v1/device/code",
      "POST /v1/token",
      "GET /v1/userinfo",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("fetch_user_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ user_sid: "US1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fetch_user_info");
    if (!tool) {
      throw new Error("fetch_user_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"user_sid\":\"US1\"}");
  });

  test("create_token handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad grant" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_token", { GrantType: "authorization_code" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_token", { GrantType: "authorization_code", ClientSid: "OA1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_device_code handler returns the issued codes", async () => {
    const { fetch, calls } = mockFetch(() => json({ device_code: "dc", user_code: "uc" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_device_code", { ClientSid: "OA1", Scopes: ["openid"] });
    expect(result.isError).toBeUndefined();
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("ClientSid")).toBe("OA1");
    expect(form.get("Scopes")).toBe("openid");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
