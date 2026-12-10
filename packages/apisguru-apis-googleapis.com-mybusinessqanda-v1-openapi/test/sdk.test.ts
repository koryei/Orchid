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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /v1/{name}",
      "PATCH /v1/{name}",
      "DELETE /v1/{name}/answers:delete",
      "GET /v1/{parent}",
      "POST /v1/{parent}",
      "GET /v1/{parent}/answers",
      "POST /v1/{parent}/answers:upsert",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("deleteQuestion issues DELETE on the encoded question name", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteQuestion("locations/1/questions/2");
    expect(result).toEqual({});
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://mybusinessqanda.googleapis.com/v1/locations%2F1%2Fquestions%2F2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("updateQuestion sends PATCH with JSON body and updateMask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "locations/1/questions/2", text: "hi there ok" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const updated = await client.updateQuestion(
      "locations/1/questions/2",
      { text: "hi there ok" },
      { updateMask: "text" }
    );
    expect(updated.text).toBe("hi there ok");
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.pathname).toBe("/v1/locations%2F1%2Fquestions%2F2");
    expect(url.searchParams.get("updateMask")).toBe("text");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "hi there ok" });
  });

  test("listQuestions forwards pagination and answer filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ questions: [], totalSize: 0 }));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const page = await client.listQuestions("locations/9", {
      answersPerQuestion: 5,
      filter: "ignore_answered=true",
      orderBy: "upvote_count desc",
      pageSize: 10,
      pageToken: "next",
    });
    expect(page.totalSize).toBe(0);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/locations%2F9");
    expect(url.searchParams.get("answersPerQuestion")).toBe("5");
    expect(url.searchParams.get("filter")).toBe("ignore_answered=true");
    expect(url.searchParams.get("orderBy")).toBe("upvote_count desc");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("next");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
  });

  test("createQuestion posts the question body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "locations/9/questions/1", text: "hello there world" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createQuestion("locations/9", { text: "hello there world" });
    expect(created.name).toBe("locations/9/questions/1");
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ text: "hello there world" });
  });

  test("listAnswers and upsertAnswer hit the answers routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(":upsert") ? json({ text: "an answer", upvoteCount: 3 }) : json({ answers: [] })
    );
    const client = new OrchidClient({ fetch });
    await client.listAnswers("locations/9/questions/1", { pageSize: 2 });
    const answer = await client.upsertAnswer("locations/9/questions/1", { answer: { text: "an answer" } });
    expect(answer.upvoteCount).toBe(3);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations%2F9%2Fquestions%2F1/answers");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("2");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/locations%2F9%2Fquestions%2F1/answers:upsert");
    expect(calls[1]?.method).toBe("POST");
  });

  test("deleteAnswer deletes the current user's answer", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteAnswer("locations/9/questions/1");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/locations%2F9%2Fquestions%2F1/answers:delete");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "rate limited" }, 429, { "Retry-After": "0" }) : json({ questions: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listQuestions("locations/9")).resolves.toEqual({ questions: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAnswers("locations/9/questions/1").catch((err: unknown) => err);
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
    await expect(client.listQuestions("locations/9")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.deleteQuestion("locations/1/questions/2")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listQuestions("locations/9", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("keeps base paths and rejects non-http protocols", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/v1/x").toString()).toBe("https://example.test/api/v1/x");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "bad\r\nvalue" } });
    await expect(client.deleteQuestion("locations/1/questions/2")).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "DELETE /v1/{name}",
      "PATCH /v1/{name}",
      "DELETE /v1/{name}/answers:delete",
      "GET /v1/{parent}",
      "POST /v1/{parent}",
      "GET /v1/{parent}/answers",
      "POST /v1/{parent}/answers:upsert",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_questions handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ questions: [{ name: "locations/1/questions/2" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_questions");
    if (!tool) {
      throw new Error("list_questions tool missing");
    }
    const result = await tool.handler({ parent: "locations/1", pageSize: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"questions":[{"name":"locations/1/questions/2"}]}');
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("1");
  });

  test("upsert_answer handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("upsert_answer", { parent: "locations/1", body: { extra: 1 } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("upsert_answer", {
      parent: "locations/1",
      body: { answer: { text: "hello" } },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("update_question tool forwards the update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ text: "updated text here" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("update_question", {
      name: "locations/1/questions/2",
      updateMask: "text",
      body: { text: "updated text here" },
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("updateMask")).toBe("text");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
