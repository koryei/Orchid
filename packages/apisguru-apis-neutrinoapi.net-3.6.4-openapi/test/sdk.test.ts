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
  body: string | undefined;
}

function bodyToString(body: BodyInit | null | undefined): string | undefined {
  if (typeof body === "string") {
    return body;
  }
  if (body instanceof URLSearchParams) {
    return body.toString();
  }
  return undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: bodyToString(init?.body) });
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

function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(28);
    expect(new Set(keys).size).toBe(28);
    expect(keys).toContain("GET /ip-info");
    expect(keys).toContain("POST /bad-word-filter");
    expect(keys).toContain("GET /verify-security-code");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sends auth headers and kebab-case query parameters on a GET request", async () => {
    const payload = { ip: "1.1.1.1", country: "Australia", valid: true };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "key-123", userId: "user-9" });
    const result = await client.ipInfo({ ip: "1.1.1.1", reverseLookup: true });

    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.headers.get("api-key")).toBe("key-123");
    expect(call?.headers.get("user-id")).toBe("user-9");
    expect(call?.headers.get("Accept")).toBe("application/json");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.neutrinoapi.com");
    expect(url.pathname).toBe("/ip-info");
    expect(url.searchParams.get("ip")).toBe("1.1.1.1");
    expect(url.searchParams.get("reverse-lookup")).toBe("true");
  });

  test("encodes POST parameters as an urlencoded form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ isBad: true, badWordsTotal: 1 }));
    const client = createClient({ fetch });
    await client.badWordFilter({ content: "damn it", censorCharacter: "*" });

    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(call?.body ?? "");
    expect(form.get("content")).toBe("damn it");
    expect(form.get("censor-character")).toBe("*");
    expect(new URL(call?.url ?? "").search).toBe("");
  });

  test("repeats array form values and joins array query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.browserBot({ url: "https://example.test", exec: ["a()", "b()"] });

    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.getAll("exec")).toEqual(["a()", "b()"]);

    await client.binLookup({ binNumber: "457173" });
    const url = new URL(calls[1]?.url ?? "");
    expect(url.searchParams.get("bin-number")).toBe("457173");
    expect(url.searchParams.get("customer-ip")).toBeNull();
  });

  test("returns raw text for binary-style endpoints", async () => {
    const { fetch } = mockFetch(() => text("PNG-BYTES"));
    const client = new OrchidClient({ fetch });
    await expect(client.qrCode({ content: "hello" })).resolves.toBe("PNG-BYTES");
    await expect(client.binListDownload()).resolves.toBe("PNG-BYTES");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ "api-error": 2 }, 429, { "Retry-After": "0" }) : json({ valid: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.ipProbe({ ip: "8.8.8.8" })).resolves.toEqual({ valid: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError for non-retryable 4xx responses without retrying", async () => {
    const body = { "api-error": 1, "api-error-msg": "bad key" };
    const { fetch, calls } = mockFetch(() => json(body, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.ipInfo({ ip: "1.1.1.1" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual(body);
    }
    expect(calls).toHaveLength(1);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ "api-error": 3 }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    await expect(client.convert({ fromValue: "1", fromType: "USD", toType: "EUR" })).rejects.toThrow(
      "HTTP 503"
    );
    expect(calls).toHaveLength(2);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => text("{not-json"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.ipInfo({ ip: "1.1.1.1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.ipInfo({ ip: "1.1.1.1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/ip-info")).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/steal")
    ).toThrow("URL origin mismatch (SSRF blocked)");
  });

  test("rejects CRLF injection inside header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "x-extra": "a\r\nb" } });
    await expect(client.ipInfo({ ip: "1.1.1.1" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes exactly one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(28);
    expect(new Set(keys).size).toBe(28);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const key of keys) {
      expect(sdkKeys.has(key)).toBe(true);
    }
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("ip_info handler executes the SDK call and returns text content", async () => {
    const { fetch } = mockFetch(() => json({ ip: "9.9.9.9", valid: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const found = tools.find((entry) => entry.name === "ip_info");
    if (!found) {
      throw new Error("ip_info tool missing");
    }
    const result = await found.handler({ ip: "9.9.9.9" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ ip: "9.9.9.9", valid: true }));
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ "api-error": 1 }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ip_info", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ip_info", { ip: "1.1.1.1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(28);
    expect(server.name).toBe("apisguru-apis-neutrinoapi.net-3.6.4-openapi");
    expect(server.tools).toHaveLength(28);
  });
});
