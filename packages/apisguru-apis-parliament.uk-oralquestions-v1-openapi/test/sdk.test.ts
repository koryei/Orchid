import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ParliamentOralQuestionsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

const samplePage = {
  Response: [
    {
      Id: 42,
      UIN: 9001,
      QuestionText: "To ask the Secretary of State what recent assessment has been made.",
      QuestionType: "Substantive",
      AskingMemberId: 4514,
      AskingMember: { Name: "Jane Example MP", Party: "Example", MnisId: 4514 },
      AnsweringBody: "Department for Examples",
      AnsweringBodyId: 7,
      TabledWhen: "2024-05-01T10:00:00",
    },
  ],
  PagingInfo: { Total: 1, Take: 25, Skip: 0, GlobalTotal: 1 },
  StatusCode: "OK",
  Success: true,
};

const sampleMotion = {
  Response: [
    {
      Id: 12,
      UIN: 77,
      Title: "Example Early Day Motion",
      MotionText: "That this House notes the example.",
      Status: "Published",
      DateTabled: "2024-04-02T00:00:00",
      SponsorsCount: 3,
    },
  ],
  PagingInfo: { Total: 1, Take: 25, Skip: 0, GlobalTotal: 1 },
  StatusCode: "OK",
  Success: true,
};

const sampleTimes = {
  Response: [{ Id: 5, AnsweringWhen: "2024-05-09T11:30:00", SubstantiveTime: "11:30" }],
  PagingInfo: { Total: 1, Take: 25, Skip: 0, GlobalTotal: 1 },
  StatusCode: "OK",
  Success: true,
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /EarlyDayMotion/{id}",
      "GET /EarlyDayMotions/list",
      "GET /oralquestions/list",
      "GET /oralquestiontimes/list",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("ParliamentOralQuestionsClient", () => {
  test("getEarlyDayMotion hits /EarlyDayMotion/{id} with the encoded id", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMotion));
    const client = new ParliamentOralQuestionsClient({ fetch });
    const result = await client.getEarlyDayMotion(12);
    expect(result.Success).toBe(true);
    expect(result.Response?.[0]?.UIN).toBe(77);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://oralquestionsandmotions-api.parliament.uk/EarlyDayMotion/12");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listEarlyDayMotions serialises every declared query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMotion));
    const client = createClient({ fetch });
    await client.listEarlyDayMotions({
      edmIds: [1, 2],
      searchTerm: "example",
      statuses: ["Published", "Withdrawn"],
      orderBy: "DateTabledDesc",
      isPrayer: true,
      memberId: 4514,
      skip: 0,
      take: 50,
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/EarlyDayMotions/list");
    expect(url.searchParams.getAll("parameters.edmIds")).toEqual(["1", "2"]);
    expect(url.searchParams.getAll("parameters.statuses")).toEqual(["Published", "Withdrawn"]);
    expect(url.searchParams.get("parameters.searchTerm")).toBe("example");
    expect(url.searchParams.get("parameters.orderBy")).toBe("DateTabledDesc");
    expect(url.searchParams.get("parameters.isPrayer")).toBe("true");
    expect(url.searchParams.get("parameters.memberId")).toBe("4514");
    expect(url.searchParams.get("parameters.skip")).toBe("0");
    expect(url.searchParams.get("parameters.take")).toBe("50");
    expect(url.searchParams.get("parameters.tabledStartDate")).toBeNull();
  });

  test("listOralQuestions and listOralQuestionTimes use their own parameter names", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/oralquestions/list" ? json(samplePage) : json(sampleTimes)
    );
    const client = new ParliamentOralQuestionsClient({ fetch });
    const questions = await client.listOralQuestions({
      answeringDateStart: "2024-05-01",
      questionType: "Topical",
      askingMemberIds: [4514, 4515],
      uINs: [9001],
      answeringBodyIds: [7],
      take: 10,
    });
    expect(questions.Response?.[0]?.Id).toBe(42);
    const times = await client.listOralQuestionTimes({
      deadlineDateEnd: "2024-05-02",
      oralQuestionTimeId: 5,
      answeringBodyIds: [7],
    });
    expect(times.Response?.[0]?.Id).toBe(5);

    const questionsUrl = new URL(calls[0]?.url ?? "");
    expect(questionsUrl.searchParams.get("parameters.answeringDateStart")).toBe("2024-05-01");
    expect(questionsUrl.searchParams.get("parameters.questionType")).toBe("Topical");
    expect(questionsUrl.searchParams.getAll("parameters.askingMemberIds")).toEqual(["4514", "4515"]);
    expect(questionsUrl.searchParams.getAll("parameters.uINs")).toEqual(["9001"]);
    expect(questionsUrl.searchParams.getAll("parameters.answeringBodyIds")).toEqual(["7"]);
    expect(questionsUrl.searchParams.get("parameters.take")).toBe("10");

    const timesUrl = new URL(calls[1]?.url ?? "");
    expect(timesUrl.searchParams.get("parameters.deadlineDateEnd")).toBe("2024-05-02");
    expect(timesUrl.searchParams.get("parameters.oralQuestionTimeId")).toBe("5");
    expect(timesUrl.searchParams.getAll("parameters.answeringBodyIds")).toEqual(["7"]);
  });

  test("buildUrl joins a custom base path and rejects unsafe input", () => {
    const client = new ParliamentOralQuestionsClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/oralquestions/list", {}, { skip: 1 }).toString()).toBe(
      "https://example.test/api/oralquestions/list?skip=1"
    );
    expect(() => client.buildUrl("/EarlyDayMotion/{id}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/EarlyDayMotion/{id}", { id: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/EarlyDayMotion/{id}", { id: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/EarlyDayMotion/{id}", { id: "%2e%2e" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => new ParliamentOralQuestionsClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Errors: ["throttled"] }, 429, { "Retry-After": "1" }) : json(samplePage)
    );
    const client = new ParliamentOralQuestionsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listOralQuestions();
    expect(result.Success).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Errors: ["unavailable"] }, 503));
    const client = new ParliamentOralQuestionsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOralQuestionTimes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Errors: ["unavailable"] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry client errors and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ Errors: ["missing"] }, 404));
    const client = new ParliamentOralQuestionsClient({ fetch: notFound.fetch, maxRetries: 3 });
    await expect(client.getEarlyDayMotion(999)).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new ParliamentOralQuestionsClient({ fetch: broken.fetch, maxRetries: 0 }).listOralQuestions()
    ).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers, rejects CRLF injection and honours caller abort", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ParliamentOralQuestionsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listOralQuestions({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");

    const injected = new ParliamentOralQuestionsClient({
      fetch: mockFetch(() => json(samplePage)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listOralQuestions()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((entry) => entry.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_early_day_motion handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(sampleMotion));
    const tools = createMcpTools(new ParliamentOralQuestionsClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "get_early_day_motion");
    if (!entry) {
      throw new Error("get_early_day_motion tool missing");
    }
    const result = await entry.handler({ id: 12 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").Success).toBe(true);
  });

  test("list_oral_questions validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(samplePage));
    const server = createMcpServer(new ParliamentOralQuestionsClient({ fetch }));
    const invalid = await server.callTool("list_oral_questions", { take: 500 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const wrongType = await server.callTool("list_oral_questions", { questionType: "NamedDay" });
    expect(wrongType.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("list_oral_questions", { take: 5, questionType: "Substantive" });
    expect(ok.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("parameters.take")).toBe("5");
  });

  test("reports HTTP failures as tool errors and rejects unknown tools", async () => {
    const { fetch } = mockFetch(() => json({ Errors: ["unauthorised"] }, 401));
    const server = createMcpServer(new ParliamentOralQuestionsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("list_oral_question_times", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-parliament.uk-oralquestions-v1-openapi");
  });
});
