import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MailboxValidatorClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SingleValidationResponse,
  type SingleValidationResult,
} from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

function asJson(result: SingleValidationResponse): SingleValidationResult {
  if (typeof result === "string") {
    throw new Error("expected a JSON validation result");
  }
  return result;
}

const sampleResult = {
  email_address: "foo@example.com",
  domain: "example.com",
  is_free: "False",
  is_syntax: "True",
  is_domain: "True",
  is_smtp: "True",
  is_verified: "True",
  is_server_down: "False",
  is_greylisted: "False",
  is_disposable: "False",
  is_suppressed: "False",
  is_role: "False",
  is_high_risk: "False",
  is_catchall: "False",
  mailboxvalidator_score: "85",
  time_taken: 0.42,
  status: "true",
  credits_available: "500",
  error_code: "",
  error_message: "",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/validation/single",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("MailboxValidatorClient", () => {
  test("singleValidation calls the documented path with every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = new MailboxValidatorClient({ fetch });
    const result = asJson(
      await client.singleValidation({ email: "foo@example.com", key: "secret-key", format: "json" })
    );
    expect(result.mailboxvalidator_score).toBe("85");
    expect(result.is_verified).toBe("True");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mailboxvalidator.com");
    expect(url.pathname).toBe("/v1/validation/single");
    expect(url.searchParams.get("email")).toBe("foo@example.com");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("format")).toBe("json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("omits the optional format parameter and keeps the API key out of headers", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = createClient({ fetch });
    await client.singleValidation({ email: "bar@example.org", key: "k-123" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("format")).toBeNull();
    expect(url.searchParams.get("key")).toBe("k-123");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("rejects malformed emails and empty keys before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const client = new MailboxValidatorClient({ fetch });
    await expect(client.singleValidation({ email: "not-an-email", key: "k" })).rejects.toThrow(
      "Invalid email address"
    );
    await expect(client.singleValidation({ email: "a..b@example.com", key: "k" })).rejects.toThrow(
      "Invalid email address"
    );
    await expect(client.singleValidation({ email: "a@example.com", key: "  " })).rejects.toThrow(
      "API key must not be empty"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF header injection and unsupported base URLs", async () => {
    const { fetch } = mockFetch(() => json(sampleResult));
    const injected = new MailboxValidatorClient({
      fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.singleValidation({ email: "a@example.com", key: "k" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() =>
      new MailboxValidatorClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")
    ).toThrow("Unsupported protocol");
  });

  test("returns XML payloads as text when the server answers with XML", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("<query><status>true</status></query>", {
          status: 200,
          headers: { "Content-Type": "text/xml" },
        })
    );
    const client = new MailboxValidatorClient({ fetch });
    const result = await client.singleValidation({
      email: "foo@example.com",
      key: "k",
      format: "xml",
    });
    expect(result).toBe("<query><status>true</status></query>");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ error_message: "slow down" }, 429, { "Retry-After": "0" })
        : json(sampleResult)
    );
    const client = new MailboxValidatorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = asJson(await client.singleValidation({ email: "foo@example.com", key: "k" }));
    expect(result.status).toBe("true");
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for exhausted 503 responses and never retries 401", async () => {
    const down = mockFetch(() => json({ error_message: "down" }, 503));
    const retrying = new MailboxValidatorClient({
      fetch: down.fetch,
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await retrying
      .singleValidation({ email: "foo@example.com", key: "k" })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error_message: "down" });
    }
    expect(down.calls).toHaveLength(2);

    const unauthorized = mockFetch(() => json({ error_message: "bad key" }, 401));
    const strict = new MailboxValidatorClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(strict.singleValidation({ email: "foo@example.com", key: "k" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(unauthorized.calls).toHaveLength(1);
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MailboxValidatorClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.singleValidation({ email: "foo@example.com", key: "k" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("single_validation handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleResult));
    const tools = createMcpTools(new MailboxValidatorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "single_validation");
    if (!tool) {
      throw new Error("single_validation tool missing");
    }
    const result = await tool.handler({ email: "foo@example.com", key: "k" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").domain).toBe("example.com");
    expect(calls).toHaveLength(1);
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error_message: "missing parameter" }, 400));
    const server = createMcpServer(new MailboxValidatorClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("single_validation", { email: "nope", key: "k" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const missingKey = await server.callTool("single_validation", { email: "a@example.com" });
    expect(missingKey.isError).toBe(true);
    const failure = await server.callTool("single_validation", {
      email: "a@example.com",
      key: "k",
      format: "xml",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new MailboxValidatorClient({ fetch: mockFetch(() => json(sampleResult)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.listTools()[0]?.name).toBe("single_validation");
    expect(server.name).toBe("apisguru-apis-mailboxvalidator.com-validation-0.1-openapi");
    expect(server.version).toBe("0.1");
  });
});
