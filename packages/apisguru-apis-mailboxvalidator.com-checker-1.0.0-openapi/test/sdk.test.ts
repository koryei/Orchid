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
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

const FREE_PAYLOAD = {
  email_address: "user@example.com",
  is_free: "false",
  credits_available: "100",
  error_code: "",
  error_message: "",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /v1/email/free"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("checkFreeEmail hits /v1/email/free with email, key and format", async () => {
    const { fetch, calls } = mockFetch(() => json(FREE_PAYLOAD));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.checkFreeEmail({ email: "user@example.com", format: "json" });
    expect(result).toEqual(FREE_PAYLOAD);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.mailboxvalidator.com");
    expect(url.pathname).toBe("/v1/email/free");
    expect(url.searchParams.get("email")).toBe("user@example.com");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("format")).toBe("json");
  });

  test("per-call key override wins and format is omitted when unset", async () => {
    const { fetch, calls } = mockFetch(() => json(FREE_PAYLOAD));
    const client = createClient({ fetch, apiKey: "client-key", baseUrl: "https://example.test/api/" });
    await client.checkFreeEmail({ email: "a@b.co", key: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/email/free");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.has("format")).toBe(false);
  });

  test("missing key or email is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(FREE_PAYLOAD));
    const client = new OrchidClient({ fetch });
    await expect(client.checkFreeEmail({ email: "a@b.co" })).rejects.toThrow("key is required");
    await expect(client.checkFreeEmail({ email: "  ", key: "k" })).rejects.toThrow("email is required");
    expect(calls).toHaveLength(0);
  });

  test("xml responses are returned as raw text", async () => {
    const xml = "<free><is_free>true</is_free></free>";
    const { fetch } = mockFetch(() => new Response(xml, { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.checkFreeEmail({ email: "a@b.co", key: "k", format: "xml" })).resolves.toBe(xml);
  });

  test("double-encoded JSON string payloads are decoded", async () => {
    const { fetch } = mockFetch(() => new Response(JSON.stringify(JSON.stringify(FREE_PAYLOAD)), { status: 200 }));
    const client = new OrchidClient({ fetch });
    await expect(client.checkFreeEmail({ email: "a@b.co", key: "k" })).resolves.toEqual(FREE_PAYLOAD);
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(FREE_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.checkFreeEmail({ email: "a@b.co", key: "k" })).resolves.toEqual(FREE_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.checkFreeEmail({ email: "a@b.co", key: "k" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.checkFreeEmail({ email: "a@b.co", key: "k" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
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
      client.checkFreeEmail({ email: "a@b.co", key: "k" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/email/free")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({
      fetch: mockFetch(() => json(FREE_PAYLOAD)).fetch,
      headers: { "X-Test": "bad\r\nInjected: 1" },
    });
    await expect(injecting.checkFreeEmail({ email: "a@b.co", key: "k" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /v1/email/free"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ email: "a@b.co", format: "yaml" }).success).toBe(false);
    }
  });

  test("check_free_email handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(FREE_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "check_free_email");
    if (!tool) {
      throw new Error("check_free_email tool missing");
    }
    const result = await tool.handler({ email: "user@example.com" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(FREE_PAYLOAD));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k");
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "k" }));
    const invalid = await server.callTool("check_free_email", { email: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("check_free_email", { email: "user@example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(FREE_PAYLOAD)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
