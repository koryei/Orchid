import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DEFAULT_BASE_URL,
  SDK_ENDPOINTS,
  WrittenQuestionsClient,
  createClient,
} from "../src/client.js";
import {
  DailyReportsInput,
  MCP_TOOLS,
  QuestionByIdInput,
  QuestionByUinInput,
  StatementsInput,
  createGetWrittenQuestionByIdTool,
  createGetWrittenStatementByUinTool,
  createListDailyReportsTool,
  createListWrittenQuestionsTool,
  findTool,
} from "../src/mcp.js";
import * as index from "../src/index.js";

interface RecordedCall {
  url: URL;
  method: string;
  headers: Headers;
}

const SAMPLE_MEMBER = { id: 172, name: "Dodds, Ann", party: "Labour", house: "Commons" };

const SAMPLE_QUESTION = {
  id: 12345,
  uin: "900001",
  house: "Commons",
  askingMemberId: 172,
  askingMember: SAMPLE_MEMBER,
  answeringBodyId: 27,
  answeringBodyName: "Department of Health and Social Care",
  dateTabled: "2024-01-10T00:00:00",
  dateForAnswer: "2024-01-15T00:00:00",
  questionText: "To ask the Secretary of State what assessment has been made.",
  answerText: "A written answer.",
  isNamedDay: false,
  isWithdrawn: false,
  memberHasInterest: false,
  attachmentCount: 0,
  attachments: [],
};

const SAMPLE_QUESTION_SEARCH = {
  totalResults: 1,
  results: [{ value: SAMPLE_QUESTION, links: [{ rel: "self", href: "/api/writtenquestions/questions/12345" }] }],
};

const SAMPLE_STATEMENT = {
  id: 998,
  uin: "HCWS100",
  house: "Commons",
  memberId: 172,
  member: SAMPLE_MEMBER,
  answeringBodyId: 27,
  answeringBodyName: "Department of Health and Social Care",
  dateMade: "2024-02-01T00:00:00",
  title: "Health Update",
  text: "Statement body.",
  hasAttachments: false,
  hasLinkedStatements: false,
  noticeNumber: 12,
  attachments: [],
  linkedStatements: [],
};

const SAMPLE_STATEMENT_SEARCH = {
  totalResults: 1,
  results: [{ value: SAMPLE_STATEMENT, links: [] }],
};

const SAMPLE_DAILY_REPORTS = {
  totalResults: 1,
  results: [
    {
      value: { date: "2024-02-01T00:00:00", house: "Commons", fileSizeBytes: 2048, url: "https://example.test/daily.pdf" },
      links: [],
    },
  ],
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: new URL(String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return queue.shift() ?? jsonResponse({ title: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS cover all 7 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    expect(MCP_TOOLS.length).toBe(7);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("list_daily_reports")?.path).toBe("/api/dailyreports/dailyreports");
    expect(findTool("does_not_exist")).toBeUndefined();
  });

  test("index re-exports the client and MCP surface", () => {
    expect(index.SDK_ENDPOINTS).toBe(SDK_ENDPOINTS);
    expect(index.MCP_TOOLS.length).toBe(7);
    expect(typeof index.createClient).toBe("function");
    expect(index.DEFAULT_BASE_URL).toBe("https://writtenquestions-api.parliament.uk");
  });
});

describe("WrittenQuestionsClient", () => {
  test("lists daily reports with query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DAILY_REPORTS)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listDailyReports({ house: "Commons", skip: 0, take: 20 });

    expect(result.totalResults).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url.origin).toBe(DEFAULT_BASE_URL);
    expect(call?.url.pathname).toBe("/api/dailyreports/dailyreports");
    expect(call?.url.searchParams.get("house")).toBe("Commons");
    expect(call?.url.searchParams.get("take")).toBe("20");
  });

  test("lists written questions repeating array query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_QUESTION_SEARCH)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWrittenQuestions({
      house: "Lords",
      answered: "Answered",
      members: [1, 2],
      answeringBodies: [27],
      includeWithdrawn: true,
      searchTerm: "health",
    });

    expect(result.results?.[0]?.value?.uin).toBe("900001");
    const params = mock.calls[0]?.url.searchParams;
    expect(params?.getAll("members")).toEqual(["1", "2"]);
    expect(params?.getAll("answeringBodies")).toEqual(["27"]);
    expect(params?.get("answered")).toBe("Answered");
    expect(params?.get("includeWithdrawn")).toBe("true");
    expect(params?.get("searchTerm")).toBe("health");
  });

  test("gets a written question by date and uin with encoded path segments", async () => {
    const mock = makeFetch([jsonResponse({ value: SAMPLE_QUESTION })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWrittenQuestionByUin({ date: "2024-01-10", uin: "900001", expandMember: true });

    expect(result.value?.id).toBe(12345);
    const call = mock.calls[0];
    expect(call?.url.pathname).toBe("/api/writtenquestions/questions/2024-01-10/900001");
    expect(call?.url.searchParams.get("expandMember")).toBe("true");
  });

  test("gets a written question by id", async () => {
    const mock = makeFetch([jsonResponse({ value: SAMPLE_QUESTION })]);
    const client = new WrittenQuestionsClient({ fetch: mock.fetch });
    const result = await client.getWrittenQuestionById({ id: 12345 });

    expect(result.value?.askingMember?.name).toBe("Dodds, Ann");
    expect(mock.calls[0]?.url.pathname).toBe("/api/writtenquestions/questions/12345");
    expect(mock.calls[0]?.url.searchParams.has("expandMember")).toBe(false);
  });

  test("lists written statements", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_STATEMENT_SEARCH)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.listWrittenStatements({ house: "Commons", madeWhenFrom: "2024-01-01" });

    expect(result.results?.[0]?.value?.uin).toBe("HCWS100");
    expect(mock.calls[0]?.url.pathname).toBe("/api/writtenstatements/statements");
    expect(mock.calls[0]?.url.searchParams.get("madeWhenFrom")).toBe("2024-01-01");
  });

  test("gets a written statement by date and uin", async () => {
    const mock = makeFetch([jsonResponse({ value: SAMPLE_STATEMENT })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWrittenStatementByUin({ date: "2024-02-01", uin: "HCWS100" });

    expect(result.value?.title).toBe("Health Update");
    expect(mock.calls[0]?.url.pathname).toBe("/api/writtenstatements/statements/2024-02-01/HCWS100");
  });

  test("gets a written statement by id", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_STATEMENT_SEARCH)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getWrittenStatementById({ id: 998, expandMember: true });

    expect(result.totalResults).toBe(1);
    expect(mock.calls[0]?.url.pathname).toBe("/api/writtenstatements/statements/998");
    expect(mock.calls[0]?.url.searchParams.get("expandMember")).toBe("true");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ title: "rate limited" }, 429, { "Retry-After": "0" }), jsonResponse(SAMPLE_DAILY_REPORTS)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.listDailyReports();

    expect(result.totalResults).toBe(1);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ title: "unavailable" }, 503),
      jsonResponse({ title: "bad gateway" }, 502),
      jsonResponse(SAMPLE_QUESTION_SEARCH),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listWrittenQuestions();

    expect(result.totalResults).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ title: "Bad Request", status: 400 }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    const error = await client.listWrittenQuestions({ take: -1 }).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError on a 404 for an unknown identifier", async () => {
    const mock = makeFetch([jsonResponse({ title: "Not Found", status: 404 }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getWrittenQuestionById({ id: 1 })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.listWrittenStatements()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a header value containing CRLF", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DAILY_REPORTS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "abc\r\nX-Injected: 1" } });

    await expect(client.listDailyReports()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a path traversal segment", async () => {
    const mock = makeFetch([jsonResponse({ value: SAMPLE_QUESTION })]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getWrittenQuestionByUin({ date: "..", uin: ".." })).rejects.toThrow(
      "Unsafe request path"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base url", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DAILY_REPORTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.listDailyReports()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("joins the configured base path with the operation path", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DAILY_REPORTS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test/parliament/" });

    await client.listDailyReports();
    expect(mock.calls[0]?.url.toString()).toBe("https://example.test/parliament/api/dailyreports/dailyreports");
  });
});

describe("MCP tool handlers", () => {
  test("list_daily_reports handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_DAILY_REPORTS)]);
    const tool = createListDailyReportsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ house: "Lords", take: 5 });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.totalResults).toBe(1);
    expect(mock.calls[0]?.url.searchParams.get("house")).toBe("Lords");
    expect(mock.calls[0]?.url.searchParams.get("take")).toBe("5");
  });

  test("list_written_questions handler forwards filters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE_QUESTION_SEARCH)]);
    const tool = createListWrittenQuestionsTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ askingMemberId: 172, questionStatus: "AnsweredOnly" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    await tool.handler(parsed.data);
    expect(mock.calls[0]?.url.searchParams.get("askingMemberId")).toBe("172");
    expect(mock.calls[0]?.url.searchParams.get("questionStatus")).toBe("AnsweredOnly");
  });

  test("get_written_question_by_id handler resolves the path parameter", async () => {
    const mock = makeFetch([jsonResponse({ value: SAMPLE_QUESTION })]);
    const tool = createGetWrittenQuestionByIdTool({ fetch: mock.fetch });

    const result = await tool.handler({ id: 12345 });
    expect(result.value?.uin).toBe("900001");
    expect(mock.calls[0]?.url.pathname).toBe("/api/writtenquestions/questions/12345");
  });

  test("get_written_statement_by_uin handler surfaces API errors", async () => {
    const mock = makeFetch([jsonResponse({ title: "Not Found" }, 404)]);
    const tool = createGetWrittenStatementByUinTool({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(tool.handler({ date: "2024-02-01", uin: "HCWS999" })).rejects.toBeInstanceOf(ApiError);
  });

  test("schemas reject unknown properties and invalid enums", () => {
    expect(DailyReportsInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(DailyReportsInput.safeParse({ house: "Senate" }).success).toBe(false);
    expect(StatementsInput.safeParse({ take: -1 }).success).toBe(false);
    expect(QuestionByUinInput.safeParse({ date: "2024-01-01", uin: "" }).success).toBe(false);
    expect(QuestionByIdInput.safeParse({ id: 0 }).success).toBe(false);
    expect(QuestionByIdInput.safeParse({ id: 4, expandMember: true }).success).toBe(true);
  });
});
