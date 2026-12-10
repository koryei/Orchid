import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";
import { SAMPLE_QUESTION, json, mockFetch } from "./helpers";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /questions",
      "POST /questions",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listQuestions decodes the JSON collection from /questions", async () => {
    const { fetch, calls } = mockFetch(() => json([SAMPLE_QUESTION]));
    const client = new OrchidClient({ fetch });
    const questions = await client.listQuestions();
    expect(questions).toHaveLength(1);
    expect(questions[0]?.question).toBe("Favourite programming language?");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://polls.apiblueprint.org/questions");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createQuestion posts the JSON body and returns the created question", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...SAMPLE_QUESTION, choices: [{ choice: "Swift", votes: 0 }] }, 201)
    );
    const client = createClient({ fetch, token: "secret-token" });
    const created = await client.createQuestion({
      question: "Favourite programming language?",
      choices: ["Swift"],
    });
    expect(created.choices[0]?.votes).toBe(0);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      question: "Favourite programming language?",
      choices: ["Swift"],
    });
  });

  test("createQuestion rejects invalid payloads before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_QUESTION, 201));
    const client = new OrchidClient({ fetch });
    await expect(client.createQuestion({ question: "", choices: ["Swift"] })).rejects.toThrow(
      "question must be a non-empty string"
    );
    await expect(client.createQuestion({ question: "Q", choices: [] })).rejects.toThrow(
      "choices must be a non-empty array"
    );
    expect(calls).toHaveLength(0);
  });

  test("respects a custom base URL with a trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listQuestions();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/questions");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url: URL, _init: RequestInit | undefined, call: number) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json([SAMPLE_QUESTION])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQuestions()).resolves.toHaveLength(1);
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
    await expect(client.listQuestions()).rejects.toThrow("HTTP 400");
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
    const { fetch } = mockFetch(() => json([SAMPLE_QUESTION]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_questions");
    if (!tool) {
      throw new Error("list_questions tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
  });

  test("create_question handler validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad request" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_question", { question: "Q", choices: [] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_question", { question: "Q", choices: ["A"] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
