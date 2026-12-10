import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SpinbotClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  form: Record<string, string>;
}

function readForm(body: BodyInit | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (body instanceof FormData) {
    for (const [name, value] of body.entries()) {
      out[name] = String(value);
    }
  }
  return out;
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
      form: readForm(init?.body),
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /api/acc",
      "POST /api/article",
      "POST /api/pretty-spinner",
      "POST /api/spinner",
      "POST /api/spintax",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("SpinbotClient", () => {
  test("getInfo sends the api key as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ credit: 100, unit: "words" }));
    const client = new SpinbotClient({ fetch, apiKey: "client-key" });
    const info = await client.getInfo();
    expect(info).toEqual({ credit: 100, unit: "words" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.spinbot.net");
    expect(url.pathname).toBe("/api/acc");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getInfo rejects a missing api key before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SpinbotClient({ fetch });
    await expect(client.getInfo()).rejects.toThrow("Missing required query parameter: key");
    expect(calls).toHaveLength(0);
  });

  test("postArticle posts a multipart form with key, url and faster_mode", async () => {
    const { fetch, calls } = mockFetch(() => json({ article: "Extracted body" }));
    const client = createClient({ fetch, apiKey: "form-key" });
    const result = await client.postArticle({ url: "https://example.test/a", fasterMode: "1" });
    expect(result).toEqual({ article: "Extracted body" });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/article");
    expect(calls[0]?.form).toEqual({
      key: "form-key",
      url: "https://example.test/a",
      faster_mode: "1",
    });
  });

  test("postSpinner and postSpintax forward their multipart fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ text: "spun" }));
    const client = new SpinbotClient({ fetch, apiKey: "k" });
    await client.postSpinner({ text: "Original text" });
    await client.postSpintax({ text: "Original text", fullMode: "1" });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.form).toEqual({ key: "k", text: "Original text" });
    expect(calls[1]?.form).toEqual({ key: "k", text: "Original text", full_mode: "1" });
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/spintax");
  });

  test("postPrettySpinner forwards keep and accuracy", async () => {
    const { fetch, calls } = mockFetch(() => json({ text: "pretty" }));
    const client = new SpinbotClient({ fetch });
    await client.postPrettySpinner({
      key: "call-key",
      text: "Some article",
      keep: "Orchid\nSubquadratic",
      accuracy: "high",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/pretty-spinner");
    expect(calls[0]?.form).toEqual({
      key: "call-key",
      text: "Some article",
      keep: "Orchid\nSubquadratic",
      accuracy: "high",
    });
  });

  test("wraps a non-JSON success payload into an object", async () => {
    const { fetch } = mockFetch(() => new Response("plain body", { status: 200 }));
    const client = new SpinbotClient({ fetch });
    await expect(client.postSpinner({ text: "x" })).resolves.toEqual({ data: "plain body" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new SpinbotClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.postSpinner({ text: "a" })).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SpinbotClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.postSpinner({ text: "a" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new SpinbotClient({ fetch, maxRetries: 3 });
    await expect(client.postSpintax({ text: "a" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SpinbotClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.postSpinner({ text: "a" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new SpinbotClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/acc")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new SpinbotClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.postSpinner({ text: "a" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/acc",
      "POST /api/article",
      "POST /api/pretty-spinner",
      "POST /api/spinner",
      "POST /api/spintax",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_account_info handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ credit: 7 }));
    const tools = createMcpTools(new SpinbotClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "get_account_info");
    if (!tool) {
      throw new Error("get_account_info tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"credit\":7}");
  });

  test("post_spinner handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new SpinbotClient({ fetch, apiKey: "k" }));
    const invalid = await server.callTool("post_spinner", { text: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_spinner", { text: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("pretty spinner tool rejects an unknown accuracy profile", async () => {
    const { fetch, calls } = mockFetch(() => json({ text: "ok" }));
    const server = createMcpServer(new SpinbotClient({ fetch }));
    const rejected = await server.callTool("post_pretty_spinner", {
      text: "a",
      keep: "",
      accuracy: "ultra",
    });
    expect(rejected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const accepted = await server.callTool("post_pretty_spinner", {
      key: "k",
      text: "a",
      keep: "",
      accuracy: "very-high",
    });
    expect(accepted.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new SpinbotClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
