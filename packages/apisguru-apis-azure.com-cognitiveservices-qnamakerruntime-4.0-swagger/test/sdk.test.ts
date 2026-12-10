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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : "",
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

const KB_ID = "9d091697-fb8c-4ed5-9ac0-35bf8273bfff";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /knowledgebases/{kbId}/generateAnswer",
      "POST /knowledgebases/{kbId}/train",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("generateAnswer posts the query body and decodes the answer list", async () => {
    const payload = {
      answers: [
        {
          answer: "There is no direct integration of LUIS with QnA Maker.",
          id: 20,
          metadata: [{ name: "category", value: "api" }],
          questions: ["How can I integrate LUIS with QnA Maker?"],
          score: 28.54820341616869,
          source: "Custom Editorial",
        },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "endpoint-key" });
    const result = await client.generateAnswer(KB_ID, { question: "How can I integrate LUIS?", top: 3 });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe(`https://azure.local/knowledgebases/${KB_ID}/generateAnswer`);
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("endpoint-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ question: "How can I integrate LUIS?", top: 3 });
  });

  test("train posts feedback records and resolves on 204 No Content", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ fetch, baseUrl: "https://example.test/qnamaker/" });
    await expect(
      client.train(KB_ID, { feedbackRecords: [{ qnaId: 20, userId: "u1", userQuestion: "deploy?" }] })
    ).resolves.toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/qnamaker/knowledgebases/${KB_ID}/train`);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      feedbackRecords: [{ qnaId: 20, userId: "u1", userQuestion: "deploy?" }],
    });
  });

  test("encodes path parameters and rejects empty or control-character ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ answers: [] }));
    const client = new OrchidClient({ fetch });
    await client.generateAnswer("kb id/../x", { qnaId: "42" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/knowledgebases/kb%20id%2F..%2Fx/generateAnswer"
    );
    await expect(client.generateAnswer("", {})).rejects.toThrow("Missing required path parameter");
    await expect(client.train("bad\nid", {})).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(1);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "QuotaExceeded" } }, 429, { "Retry-After": "0" }) : json({ answers: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.generateAnswer(KB_ID, {})).resolves.toEqual({ answers: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "ServiceError" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.train(KB_ID, {}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "ServiceError" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.generateAnswer(KB_ID, {})).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.generateAnswer(KB_ID, {})).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.train(KB_ID, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/knowledgebases/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Trace": "a\r\nInjected: 1" }, fetch: mockFetch(() => json({})).fetch });
    return expect(client.generateAnswer(KB_ID, {})).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /knowledgebases/{kbId}/generateAnswer",
      "POST /knowledgebases/{kbId}/train",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("generate_answer handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ answers: [{ answer: "42", score: 100 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "generate_answer");
    if (!tool) {
      throw new Error("generate_answer tool missing");
    }
    const result = await tool.handler({
      kbId: KB_ID,
      question: "meaning of life?",
      strictFilters: [{ name: "category", value: "api" }],
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"answers":[{"answer":"42","score":100}]}');
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      question: "meaning of life?",
      strictFilters: [{ name: "category", value: "api" }],
    });
  });

  test("train_knowledgebase handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "KbNotFound" } }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("train_knowledgebase", { kbId: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("train_knowledgebase", {
      kbId: KB_ID,
      feedbackRecords: [{ qnaId: 1 }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers every tool", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toContain("qnamakerruntime");
    expect(server.version).toBe("4.0");
  });
});
