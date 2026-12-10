import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Question,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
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
      body: typeof init?.body === "string" ? init.body : null,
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

const sampleQuestion: Question = {
  question: "Favourite programming language?",
  published_at: "2015-08-05T08:40:51.620Z",
  choices: [
    { choice: "Swift", votes: 2048 },
    { choice: "Python", votes: 1024 },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /questions",
      "POST /questions",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listQuestions decodes a JSON array and hits GET /questions", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleQuestion]));
    const client = new OrchidClient({ fetch });
    const questions = await client.listQuestions();
    expect(questions).toEqual([sampleQuestion]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://polls.apiblueprint.org/questions");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createQuestion posts JSON and surfaces the Location header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json(
        { ...sampleQuestion, choices: [{ choice: "Swift", votes: 0 }] },
        201,
        { Location: "/questions/1" }
      )
    );
    const client = createClient({ fetch });
    const created = await client.createQuestion({
      question: "Favourite programming language?",
      choices: ["Swift"],
    });
    expect(created.location).toBe("/questions/1");
    expect(created.data.choices[0]?.votes).toBe(0);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      question: "Favourite programming language?",
      choices: ["Swift"],
    });
  });

  test("honours a custom base URL and keeps the path", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listQuestions();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/questions");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([sampleQuestion])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQuestions()).resolves.toEqual([sampleQuestion]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listQuestions().catch((err: unknown) => err);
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
    await expect(
      client.createQuestion({ question: "Q?", choices: ["A"] })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listQuestions()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listQuestions({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols in base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/questions")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /questions", "POST /questions"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_questions handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([sampleQuestion]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_questions");
    if (!tool) {
      throw new Error("list_questions tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual([sampleQuestion]);
  });

  test("create_question handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "nope" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_question", { question: "Q?", choices: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_question", { question: "Q?", choices: ["A"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("create_question handler returns the created question with its location", async () => {
    const { fetch } = mockFetch(() => json(sampleQuestion, 201, { Location: "/questions/7" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_question", {
      question: "Favourite programming language?",
      choices: ["Swift", "Python"],
    });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.location).toBe("/questions/7");
    expect(payload.question).toBe(sampleQuestion.question);
  });

  test("unknown tools return an error result and listTools covers both operations", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
    expect(server.name).toBe("apisguru-apis-reloadly.com-1.0.0-openapi");
  });
});
