import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AnalyzeCommentResponse,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: String(init?.body ?? "") });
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

const analyzeResponse: AnalyzeCommentResponse = {
  attributeScores: {
    TOXICITY: { summaryScore: { type: "PROBABILITY", value: 0.12 } },
  },
  detectedLanguages: ["en"],
  languages: ["en"],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1alpha1/comments:analyze",
      "POST /v1alpha1/comments:suggestscore",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("analyzeComment posts JSON to comments:analyze and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(analyzeResponse));
    const client = new OrchidClient({ fetch });
    const result = await client.analyzeComment({
      body: { comment: { text: "You are amazing!" }, requestedAttributes: { TOXICITY: {} } },
    });
    expect(result).toEqual(analyzeResponse);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://commentanalyzer.googleapis.com/v1alpha1/comments:analyze");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      comment: { text: "You are amazing!" },
      requestedAttributes: { TOXICITY: {} },
    });
  });

  test("suggestCommentScore forwards the API key and system params as query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ clientToken: "abc", detectedLanguages: ["en"] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.suggestCommentScore({
      body: { comment: { text: "hello", type: "PLAIN_TEXT" } },
      prettyPrint: true,
      alt: "json",
      fields: "clientToken",
    });
    expect(result.clientToken).toBe("abc");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1alpha1/comments:suggestscore");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("fields")).toBe("clientToken");
  });

  test("per-call key overrides the client key and custom base URLs are honoured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiKey: "client-key" });
    await client.analyzeComment({ body: {}, key: "call-key" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1alpha1/comments:analyze");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("an access token is sent as a bearer authorization header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "oauth-token" });
    await client.analyzeComment({ body: {} });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer oauth-token");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(analyzeResponse)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.analyzeComment({ body: {} })).resolves.toEqual(analyzeResponse);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.suggestCommentScore({ body: {} }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.analyzeComment({ body: {} })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.analyzeComment({ body: {} })).rejects.toThrow("Malformed JSON response");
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
      client.suggestCommentScore({ body: {} }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1alpha1/comments:analyze")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.analyzeComment({ body: {} })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1alpha1/comments:analyze",
      "POST /v1alpha1/comments:suggestscore",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("analyze_comment handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(analyzeResponse));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "analyze_comment");
    if (!tool) {
      throw new Error("analyze_comment tool missing");
    }
    const result = await tool.handler({ body: { comment: { text: "hi" } } });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(analyzeResponse);
    expect(calls).toHaveLength(1);
  });

  test("suggest_comment_score validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("suggest_comment_score", { body: { comment: { text: 5 } } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("suggest_comment_score", { body: { comment: { text: "hi" } } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
