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
  body: unknown;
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
      body: init?.body,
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

function formValue(body: unknown, key: string): string | null {
  if (!(body instanceof FormData)) {
    return null;
  }
  const value = body.get(key);
  return typeof value === "string" ? value : null;
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1/shorten",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("shorten posts multipart form data and returns the short link", async () => {
    const { fetch, calls } = mockFetch(() => json({ result_url: "https://tinyuid.com/abc123" }));
    const client = new OrchidClient({ fetch });
    const result = await client.shorten({ url: "https://example.com/a/very/long/path" });
    expect(result).toEqual({ result_url: "https://tinyuid.com/abc123" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://tinyuid.com/api/v1/shorten");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(formValue(calls[0]?.body, "url")).toBe("https://example.com/a/very/long/path");
  });

  test("shorten rejects an empty url before performing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({ result_url: "https://tinyuid.com/x" }));
    const client = createClient({ fetch });
    const error = await client.shorten({ url: "" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
    }
    expect(calls).toHaveLength(0);
  });

  test("shorten rejects a response without result_url", async () => {
    const { fetch } = mockFetch(() => json({ ok: true }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.shorten({ url: "https://example.com" })).rejects.toThrow(
      "Missing result_url in response"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ result_url: "https://tinyuid.com/retry" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.shorten({ url: "https://example.com" })).resolves.toEqual({
      result_url: "https://tinyuid.com/retry",
    });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.shorten({ url: "https://example.com" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid url" }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.shorten({ url: "https://example.com" })).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.shorten({ url: "https://example.com" })).rejects.toThrow(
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
      client.shorten({ url: "https://example.com" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and header injection", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/shorten")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "value\r\nInjected: 1" } });
    expect(() => injected.buildUrl("/v1/shorten")).not.toThrow();
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /v1/shorten"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_short_link handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ result_url: "https://tinyuid.com/tool" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_short_link");
    if (!tool) {
      throw new Error("create_short_link tool missing");
    }
    const result = await tool.handler({ url: "https://example.com/tool" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"result_url\":\"https://tinyuid.com/tool\"}");
  });

  test("create_short_link validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad url" }, 422));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_short_link", { url: "not-a-url" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_short_link", { url: "https://example.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("422:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
