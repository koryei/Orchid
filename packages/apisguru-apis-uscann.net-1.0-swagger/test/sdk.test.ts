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

const status: { code: "success" | "failure"; message: string } = {
  code: "success",
  message: "ok",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /authentication/forgotPassword",
      "POST /authentication/register",
      "POST /authentication/setForgotPassword",
      "POST /authentication/token",
      "POST /authentication/validateMailToken",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("forgotPassword posts the EmailModel body", async () => {
    const { fetch, calls } = mockFetch(() => json(status));
    const client = new OrchidClient({ fetch });
    const result = await client.forgotPassword({ email: "ada@example.test" });
    expect(result).toEqual(status);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://apibeta.uscann.net/apiv1/authentication/forgotPassword");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ email: "ada@example.test" });
  });

  test("authenticateUser returns the JwtResponse and sends the bearer token", async () => {
    const jwt = { token: "abc", type: "Bearer", username: "ada", userId: 7 };
    const { fetch, calls } = mockFetch(() => json(jwt));
    const client = createClient({ fetch, token: "client-token" });
    const result = await client.authenticateUser({ username: "ada", password: "secret" });
    expect(result).toEqual(jwt);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apiv1/authentication/token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer client-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ username: "ada", password: "secret" });
  });

  test("register and validateMailToken hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(status));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.register({ companyName: "Acme", email: "a@b.test", password: "p", username: "u" });
    await client.validateMailToken({ activity: "reset", token: "tok" });
    expect(calls).toHaveLength(2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/authentication/register");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/authentication/validateMailToken");
  });

  test("setForgotPassword sends the optional password when provided", async () => {
    const { fetch, calls } = mockFetch(() => json(status));
    const client = new OrchidClient({ fetch });
    const result = await client.setForgotPassword({
      activity: "reset",
      token: "tok",
      password: "new-secret",
    });
    expect(result.code).toBe("success");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      activity: "reset",
      token: "tok",
      password: "new-secret",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(status)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.forgotPassword({ email: "a@b.test" })).resolves.toEqual(status);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "ko", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.forgotPassword({ email: "a@b.test" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "ko", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "unauthorized", message: "bad" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.authenticateUser({ username: "u", password: "p" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.forgotPassword({ email: "a@b.test" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.forgotPassword({ email: "a@b.test" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nInjected: 1" }, fetch: mockFetch(() => json(status)).fetch });
    return expect(client.forgotPassword({ email: "a@b.test" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /authentication/forgotPassword",
      "POST /authentication/register",
      "POST /authentication/setForgotPassword",
      "POST /authentication/token",
      "POST /authentication/validateMailToken",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("authenticate_user handler executes the SDK call", async () => {
    const jwt = { token: "abc", type: "Bearer" };
    const { fetch, calls } = mockFetch(() => json(jwt));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "authenticate_user");
    if (!tool) {
      throw new Error("authenticate_user tool missing");
    }
    const result = await tool.handler({ username: "ada", password: "secret" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(jwt));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/apiv1/authentication/token");
  });

  test("all five tools execute their handlers against the mock server", async () => {
    const { fetch, calls } = mockFetch(() => json(status));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const results = [
      await server.callTool("forgot_password", { email: "a@b.test" }),
      await server.callTool("register_customer", {
        companyName: "Acme",
        email: "a@b.test",
        password: "p",
        username: "u",
        number1: 3,
      }),
      await server.callTool("set_forgot_password", { activity: "reset", token: "tok" }),
      await server.callTool("authenticate_user", { username: "u", password: "p" }),
      await server.callTool("validate_mail_token", { activity: "reset", token: "tok" }),
    ];
    for (const result of results) {
      expect(result.isError).toBeUndefined();
      expect(result.content[0]?.text).toBe(JSON.stringify(status));
    }
    expect(calls).toHaveLength(5);
  });

  test("tool handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "unauthorized", message: "bad" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("authenticate_user", { username: "u" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("authenticate_user", { username: "u", password: "p" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(status)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
