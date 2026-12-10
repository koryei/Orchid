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
      "POST /api/password/generate",
      "POST /api/password/validate",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("generatePassword posts the required length and optional flags", async () => {
    const { fetch, calls } = mockFetch(() => json({ password: "Aa1!beef" }));
    const client = new OrchidClient({ fetch });
    const result = await client.generatePassword({ length: 12, digits: true, upperCase: true });
    expect(result).toEqual({ password: "Aa1!beef" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/password/generate");
    expect(url.searchParams.get("length")).toBe("12");
    expect(url.searchParams.get("digits")).toBe("true");
    expect(url.searchParams.get("upperCase")).toBe("true");
    expect(url.searchParams.has("specialCharacters")).toBe(false);
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("validatePassword sends the password query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ isValid: true, score: 4 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const result = await client.validatePassword({ password: "Sup3r$ecret" });
    expect(result).toEqual({ isValid: true, score: 4 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/password/validate");
    expect(url.searchParams.get("password")).toBe("Sup3r$ecret");
    expect(calls[0]?.method).toBe("POST");
  });

  test("rejects invalid generate parameters before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.generatePassword({ length: 0 })).rejects.toThrow(
      "length must be an integer between 1 and 4096"
    );
    await expect(client.generatePassword({ length: 1.5 })).rejects.toThrow(
      "length must be an integer between 1 and 4096"
    );
    await expect(client.generatePassword({ length: 5000 })).rejects.toThrow(
      "length must be an integer between 1 and 4096"
    );
    await expect(client.validatePassword({ password: "" })).rejects.toThrow(
      "password must be a non-empty string"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ isValid: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.validatePassword({ password: "abc" })).resolves.toEqual({ isValid: false });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.generatePassword({ length: 8 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.generatePassword({ length: 10 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.validatePassword({ password: "abc" })).rejects.toThrow(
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
    await expect(client.generatePassword({ length: 6 }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and encodes query values", () => {
    expect(() =>
      new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/api/password/generate")
    ).toThrow("Unsupported protocol");
    const client = new OrchidClient({ baseUrl: "http://passwordutility.net:80" });
    const url = client.buildUrl("/api/password/validate", { password: "a&b=c d", empty: "" });
    expect(url.origin).toBe("http://passwordutility.net");
    expect(url.searchParams.get("password")).toBe("a&b=c d");
    expect(url.searchParams.has("empty")).toBe(false);
  });

  test("sanitizes CRLF sequences in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "bad\r\nInjected: 1" } });
    await expect(client.generatePassword({ length: 8 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /api/password/generate", "POST /api/password/validate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("password_generate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ password: "abc123" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "password_generate");
    if (!tool) {
      throw new Error("password_generate tool missing");
    }
    const result = await tool.handler({ length: 6, digits: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"password":"abc123"}');
    expect(calls).toHaveLength(1);
  });

  test("password_validate handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("password_validate", { password: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("password_validate", { password: "abc" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
