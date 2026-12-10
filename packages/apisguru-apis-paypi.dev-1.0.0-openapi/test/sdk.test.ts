import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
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
      "POST /checkCode",
      "POST /sendCode",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sendCode posts the email as JSON with a bearer token", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "Verification email sent", success: true })
    );
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.sendCode({ email: "user@example.com" });
    expect(result.success).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://paypi.dev/sendCode");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "user@example.com" });
  });

  test("checkCode forwards email and code and drops undefined fields", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "email successfully verified", success: true })
    );
    const client = createClient({ fetch });
    const result = await client.checkCode({ email: "user@example.com", code: "123456" });
    expect(result).toEqual({ message: "email successfully verified", success: true });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      email: "user@example.com",
      code: "123456",
    });
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("omits undefined body members entirely", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "sent", success: true }));
    const client = new OrchidClient({ fetch });
    await client.sendCode({});
    expect(calls[0]?.body).toBe("{}");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down", success: false }, 429, { "Retry-After": "0" })
        : json({ message: "sent", success: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sendCode({ email: "user@example.com" })).resolves.toEqual({
      message: "sent",
      success: true,
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "service unavailable", success: false }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sendCode({ email: "user@example.com" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "service unavailable", success: false });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ message: "Authorization header value invalid", success: false }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.checkCode({ email: "user@example.com", code: "1" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sendCode({ email: "user@example.com" })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.checkCode({ email: "user@example.com" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sendCode")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ message: "sent", success: true }));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.sendCode({ email: "user@example.com" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /checkCode", "POST /sendCode"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("send_verification_code handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Verification email sent", success: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "send_verification_code");
    if (!tool) {
      throw new Error("send_verification_code tool missing");
    }
    const result = await tool.handler({ email: "user@example.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"message":"Verification email sent","success":true}');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "user@example.com" });
  });

  test("check_verification_code handler validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "ok", success: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("check_verification_code", { email: "not-an-email" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("check_verification_code", {
      email: "user@example.com",
      code: "123456",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      email: "user@example.com",
      code: "123456",
    });
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "Number of tries exceeded, please request a new code", success: false }, 403)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("check_verification_code", {
      email: "user@example.com",
      code: "000000",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
