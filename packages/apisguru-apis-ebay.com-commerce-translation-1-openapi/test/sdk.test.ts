import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const translateResponse = {
  translations: [
    { from: "en", to: "de", originalText: "Red running shoes", translatedText: "Rote Laufschuhe" },
    { from: "en", to: "de", originalText: "Fast shipping", translatedText: "Schneller Versand" },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /translate"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("translate posts JSON to /commerce/translation/v1/translate and decodes translations", async () => {
    const { fetch, calls } = mockFetch(() => json(translateResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.translate({ from: "en", to: "de", text: ["Red running shoes", "Fast shipping"] });
    expect(result.translations).toHaveLength(2);
    expect(result.translations?.[0]?.translatedText).toBe("Rote Laufschuhe");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.ebay.com/commerce/translation/v1/translate");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      from: "en",
      to: "de",
      text: ["Red running shoes", "Fast shipping"],
    });
  });

  test("sends the OAuth bearer token and merges custom headers", async () => {
    const { fetch, calls } = mockFetch(() => json(translateResponse));
    const client = createClient({ fetch, accessToken: "app-token", headers: { "X-Trace-Id": "abc" } });
    await client.translate({ to: "fr", text: ["Hello"] });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer app-token");
    expect(calls[0]?.headers.get("X-Trace-Id")).toBe("abc");
  });

  test("honours a per-call timeout override and a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(translateResponse));
    const client = new OrchidClient({ fetch, baseUrl: "https://sandbox.test/translation/", timeoutMs: 1_000 });
    await client.translate({ to: "es", text: ["Hi"] }, { timeoutMs: 5_000 });
    expect(calls[0]?.url).toBe("https://sandbox.test/translation/translate");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [{ message: "slow down" }] }, 429, { "Retry-After": "0" }) : json(translateResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.translate({ to: "it", text: ["Hi"] });
    expect(result.translations?.[1]?.translatedText).toBe("Schneller Versand");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ message: "down" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.translate({ to: "it", text: ["Hi"] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ message: "down" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors and keeps the error envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ errorId: 1, message: "bad language" }] }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.translate({ to: "xx", text: ["Hi"] }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toEqual({ errors: [{ errorId: 1, message: "bad language" }] });
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.translate({ to: "de", text: ["Hi"] })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.translate({ to: "de", text: ["Hi"] }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/translate")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection in the access token", async () => {
    const { fetch } = mockFetch(() => json(translateResponse));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1", maxRetries: 0 });
    await expect(client.translate({ to: "de", text: ["Hi"] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /translate"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ to: "de", text: ["Hi"], unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ text: ["Hi"] }).success).toBe(false);
    }
  });

  test("translate_text handler executes the SDK call and returns JSON text", async () => {
    const { fetch, calls } = mockFetch(() => json(translateResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "translate_text");
    if (!tool) {
      throw new Error("translate_text tool missing");
    }
    const result = await tool.handler({ from: "en", to: "de", text: ["Red running shoes"], translationContext: "ITEM_TITLE" });
    expect(result.isError).toBeUndefined();
    const decoded = JSON.parse(result.content[0]?.text ?? "{}");
    expect(decoded.translations[0].translatedText).toBe("Rote Laufschuhe");
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      from: "en",
      to: "de",
      text: ["Red running shoes"],
      translationContext: "ITEM_TITLE",
    });
  });

  test("translate_text handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ message: "unauthorized" }] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("translate_text", { to: "de", text: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("translate_text", { to: "de", text: ["Hi"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(translateResponse)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
