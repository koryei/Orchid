import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AccessTokenData,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
      "POST /v2/device",
      "POST /v2/token",
      "POST /v2/token/revoke",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("generateDeviceCode posts a form-encoded body to /v2/device", async () => {
    const payload = {
      device_code: "d".repeat(40),
      user_code: "ABC123",
      verification_uri: "http://npr.org/device",
      expires_in: 1800,
      interval: 5,
    };
    const { fetch, calls } = mockFetch(() => json(payload, 201));
    const client = new OrchidClient({ fetch });
    const result = await client.generateDeviceCode({
      client_id: "client-id",
      client_secret: "client-secret",
      scope: "identity.readonly",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://authorization.api.npr.org/v2/device");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("client_id")).toBe("client-id");
    expect(form.get("client_secret")).toBe("client-secret");
    expect(form.get("scope")).toBe("identity.readonly");
  });

  test("createToken sends only the provided grant parameters", async () => {
    const token: AccessTokenData = {
      access_token: "access-token",
      token_type: "Bearer",
      expires_in: 3600,
      refresh_token: "refresh-token",
    };
    const { fetch, calls } = mockFetch(() => json(token));
    const client = createClient({ fetch });
    const result = await client.createToken({
      grant_type: "authorization_code",
      client_id: "client-id",
      client_secret: "client-secret",
      code: "auth-code",
      redirect_uri: "https://app.example/callback",
    });
    expect(result).toEqual(token);
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("grant_type")).toBe("authorization_code");
    expect(form.get("code")).toBe("auth-code");
    expect(form.get("redirect_uri")).toBe("https://app.example/callback");
    expect(form.has("username")).toBe(false);
  });

  test("revokeToken forwards the Authorization header and token body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/auth/" });
    const result = await client.revokeToken("Bearer client-token", {
      token: "user-token",
      token_type_hint: "refresh_token",
    });
    expect(result).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/auth/v2/token/revoke");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer client-token");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("token")).toBe("user-token");
    expect(form.get("token_type_hint")).toBe("refresh_token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down", type: "error" }, 429, { "Retry-After": "0" })
        : json({ access_token: "a", token_type: "Bearer", expires_in: 10 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.createToken({
      grant_type: "client_credentials",
      client_id: "id",
      client_secret: "secret",
    });
    expect(result.access_token).toBe("a");
    expect(result.token_type).toBe("Bearer");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "maintenance", type: "error" }, 503, { "Retry-After": "0" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .generateDeviceCode({ client_id: "id", client_secret: "secret" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "maintenance", type: "error" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid", type: "error" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.createToken({ grant_type: "password", client_id: "id", client_secret: "secret" })
    ).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.generateDeviceCode({ client_id: "id", client_secret: "secret" })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.generateDeviceCode(
        { client_id: "id", client_secret: "secret" },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/token")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: b" } });
    await expect(client.revokeToken("Bearer t", { token: "t" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v2/device", "POST /v2/token", "POST /v2/token/revoke"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generate_device_code handler executes the SDK call", async () => {
    const payload = {
      device_code: "d".repeat(40),
      user_code: "XYZ789",
      verification_uri: "http://npr.org/device",
      expires_in: 1800,
      interval: 5,
    };
    const { fetch } = mockFetch(() => json(payload, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "generate_device_code");
    if (!tool) {
      throw new Error("generate_device_code tool missing");
    }
    const result = await tool.handler({ client_id: "id", client_secret: "secret" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(payload));
  });

  test("create_token validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials", type: "error" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_token", { grant_type: "nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_token", {
      grant_type: "client_credentials",
      client_id: "id",
      client_secret: "secret",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("revoke_token handler revokes through the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("revoke_token", {
      authorization: "Bearer client-token",
      token: "user-token",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer client-token");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
