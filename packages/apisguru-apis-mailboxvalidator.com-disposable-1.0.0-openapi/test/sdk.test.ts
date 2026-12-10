import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  MailboxValidatorClient,
  SDK_ENDPOINTS,
  createClient,
  isDisposableEmail,
  parseDisposableResponse,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  disposableEmailInput,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  trace: string | null;
  body: string | null;
}

const PAYLOAD = {
  email_address: "user@example.com",
  is_disposable: "false",
  credits_available: "100",
  error_code: "",
  error_message: "",
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function xmlResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/xml; charset=utf-8" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("Content-Type"),
      trace: headers.get("X-Trace"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error_message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("GET");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/v1/email/disposable");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("checkDisposableEmail");
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schema, description and handler", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("check_disposable_email")?.path).toBe("/v1/email/disposable");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("MailboxValidatorClient", () => {
  test("checkDisposableEmail sends email, key and format as query parameters", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.checkDisposableEmail({ email: "user@example.com", format: "json" });

    expect(result.email_address).toBe("user@example.com");
    expect(result.is_disposable).toBe("false");
    expect(result.credits_available).toBe("100");
    expect(result.format).toBe("json");

    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.body).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.mailboxvalidator.com");
    expect(url.pathname).toBe("/v1/email/disposable");
    expect(url.searchParams.get("email")).toBe("user@example.com");
    expect(url.searchParams.get("key")).toBe("secret-key");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("per-call key overrides the client apiKey and custom baseUrl is honored", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const client = new MailboxValidatorClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.checkDisposableEmail({ email: "a@b.test", key: "call-key" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/email/disposable");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("default base URL points at the documented API host", () => {
    expect(DEFAULT_BASE_URL).toBe("https://api.mailboxvalidator.com");
  });

  test("parses XML responses into normalized fields", async () => {
    const xml =
      "<result><email_address>user@example.com</email_address>" +
      "<is_disposable>true</is_disposable><credits_available>7</credits_available>" +
      "<error_code></error_code><error_message></error_message></result>";
    const mock = makeFetch([xmlResponse(xml)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    const result = await client.checkDisposableEmail({ email: "user@example.com", format: "xml" });

    expect(result.format).toBe("xml");
    expect(result.is_disposable).toBe("true");
    expect(result.credits_available).toBe("7");
    expect(isDisposableEmail(result)).toBe(true);
  });

  test("decodes a JSON payload nested inside a JSON string response", () => {
    const nested = JSON.stringify(JSON.stringify(PAYLOAD));
    const parsed = parseDisposableResponse(nested);

    expect(parsed.email_address).toBe("user@example.com");
    expect(parsed.is_disposable).toBe("false");
    expect(isDisposableEmail(parsed)).toBe(false);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error_message: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(PAYLOAD),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.checkDisposableEmail({ email: "user@example.com" });

    expect(result.email_address).toBe("user@example.com");
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error_message: "unavailable" }, 503),
      jsonResponse({ error_message: "unavailable" }, 503),
      jsonResponse(PAYLOAD),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.checkDisposableEmail({ email: "user@example.com" });

    expect(result.credits_available).toBe("100");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error_message: "bad key" }, 401)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.checkDisposableEmail({ email: "user@example.com" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("requires an API key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.checkDisposableEmail({ email: "user@example.com" })).rejects.toThrow("Missing API key");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "ftp://example.test" });

    await expect(client.checkDisposableEmail({ email: "user@example.com" })).rejects.toThrow(
      "Unsupported protocol"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.checkDisposableEmail({ email: "user@example.com" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("propagates abort signals to the in-flight request", async () => {
    const controller = new AbortController();
    const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
      });
    const client = createClient({
      fetch: hangingFetch as typeof globalThis.fetch,
      apiKey: "k",
      baseDelayMs: 1,
      maxRetries: 0,
    });
    const pending = client.checkDisposableEmail({ email: "user@example.com" }, { signal: controller.signal });
    controller.abort();

    await expect(pending).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("the tool handler validates input and calls the SDK method", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const server = createMcpServer({ fetch: mock.fetch, apiKey: "k" });
    const result = await server.callTool("check_disposable_email", { email: "user@example.com" });

    expect(result).toMatchObject({ email_address: "user@example.com", format: "json" });
    expect(mock.calls.length).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(`${mock.calls[0]?.method} ${url.pathname}`).toBe("GET /v1/email/disposable");
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const tools = createTools(new MailboxValidatorClient({ fetch: mock.fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "check_disposable_email");
    expect(tool).toBeDefined();

    await expect(tool?.handler({ email: "not-an-email" })).rejects.toThrow();
    await expect(tool?.handler({})).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(PAYLOAD)]);
    const server = createMcpServer({ fetch: mock.fetch, apiKey: "k" });

    await expect(server.callTool("nope", { email: "user@example.com" })).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("schema is strict and constrains the format enum", () => {
    expect(disposableEmailInput.safeParse({ email: "user@example.com" }).success).toBe(true);
    expect(disposableEmailInput.safeParse({ email: "user@example.com", format: "xml" }).success).toBe(true);
    expect(disposableEmailInput.safeParse({ email: "user@example.com", format: "yaml" }).success).toBe(false);
    expect(disposableEmailInput.safeParse({ email: "user@example.com", extra: true }).success).toBe(false);
    expect(disposableEmailInput.safeParse({ email: "user@example.com", key: "" }).success).toBe(false);
  });
});
