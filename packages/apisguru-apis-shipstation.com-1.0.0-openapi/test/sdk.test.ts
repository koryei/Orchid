import { describe, expect, test } from "bun:test";
import { ApiError, SDK_ENDPOINTS, ShipStationClient, createClient } from "../src/client.js";
import {
  CreateQuestionInput,
  ListQuestionsInput,
  MCP_TOOLS,
  callTool,
  createCreateQuestionTool,
  createListQuestionsTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | null;
}

const SAMPLE_QUESTIONS = [
  {
    question: "Favourite programming language?",
    published_at: "2015-08-05T08:40:51.620Z",
    choices: [
      { choice: "Swift", votes: 2048 },
      { choice: "Python", votes: 1024 },
      { choice: "Objective-C", votes: 512 },
      { choice: "Ruby", votes: 256 },
    ],
  },
];

const CREATED_QUESTION = {
  question: "Best shipping carrier?",
  published_at: "2015-08-05T08:40:51.620Z",
  choices: [
    { choice: "UPS", votes: 0 },
    { choice: "FedEx", votes: 0 },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(2);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toContain("GET /questions");
    expect(keys).toContain("POST /questions");
  });

  test("MCP_TOOLS covers every OpenAPI operation with schema and handler", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toContain("GET /questions");
    expect(keys).toContain("POST /questions");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("list_questions")?.path).toBe("/questions");
  });
});

describe("ShipStationClient", () => {
  test("listQuestions issues GET /questions against the default origin", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_QUESTIONS)]);
    const client = createClient({ fetch: mock.fetch });
    const questions = await client.listQuestions();

    expect(questions.length).toBe(1);
    expect(questions[0]?.choices?.[0]?.votes).toBe(2048);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://polls.apiblueprint.org/questions");
  });

  test("createQuestion posts the JSON payload and reads the Location header", async () => {
    const mock = makeFetch([
      jsonResponse(CREATED_QUESTION, 201, { Location: "https://polls.apiblueprint.org/questions/7" }),
    ]);
    const client = new ShipStationClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.createQuestion({
      question: "Best shipping carrier?",
      choices: ["UPS", "FedEx"],
    });

    expect(result.location).toBe("https://polls.apiblueprint.org/questions/7");
    expect(result.question.question).toBe("Best shipping carrier?");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://example.test/questions");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      question: "Best shipping carrier?",
      choices: ["UPS", "FedEx"],
    });
  });

  test("retries a 429 response honouring Retry-After before succeeding", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE_QUESTIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const questions = await client.listQuestions();

    expect(questions.length).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE_QUESTIONS),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const questions = await client.listQuestions();

    expect(questions.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listQuestions()).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listQuestions()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty question before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CREATED_QUESTION, 201)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.createQuestion({ question: "", choices: ["A"] })).rejects.toThrow(
      "question is required"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an empty choice list before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(CREATED_QUESTION, 201)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.createQuestion({ question: "Q?", choices: [] })).rejects.toThrow(
      "choices must contain at least one entry"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("blocks header values containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_QUESTIONS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.listQuestions()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base URLs", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_QUESTIONS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listQuestions()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("list_questions handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_QUESTIONS)]);
    const tool = createListQuestionsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.length).toBe(1);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("GET");
  });

  test("create_question handler posts validated input", async () => {
    const mock = makeFetch([jsonResponse(CREATED_QUESTION, 201)]);
    const tool = createCreateQuestionTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ question: "Best shipping carrier?", choices: ["UPS", "FedEx"] });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.question.choices?.length).toBe(2);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").choices).toEqual(["UPS", "FedEx"]);
  });

  test("callTool dispatches by tool name", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_QUESTIONS)]);
    const result = await callTool("list_questions", {}, { fetch: mock.fetch });
    expect((result as unknown[]).length).toBe(1);
    await expect(callTool("missing_tool", {})).rejects.toThrow("Unknown MCP tool");
  });

  test("schemas reject empty and unknown properties", () => {
    expect(ListQuestionsInput.safeParse({ extra: true }).success).toBe(false);
    expect(CreateQuestionInput.safeParse({ question: "", choices: ["A"] }).success).toBe(false);
    expect(CreateQuestionInput.safeParse({ question: "Q?", choices: [] }).success).toBe(false);
    expect(CreateQuestionInput.safeParse({ question: "Q?", choices: ["A"], unexpected: 1 }).success).toBe(
      false
    );
  });
});
