import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TsapiClient,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const SURVEY_ID = "3f0b8a1c-9d2e-4c7f-8a51-6b1e2d4c9f08";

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /Surveys",
      "GET /Surveys/{surveyId}/Interviews",
      "GET /Surveys/{surveyId}/Metadata",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("TsapiClient", () => {
  test("listSurveys decodes the survey array and sends Accept + Authorization", async () => {
    const surveys = [{ id: SURVEY_ID, name: "demo", title: "Demo survey" }];
    const { fetch, calls } = mockFetch(() => json(surveys));
    const client = new TsapiClient({ fetch, apiKey: "secret-token" });
    const result = await client.listSurveys();
    expect(result).toEqual(surveys);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.tsapi.net/Surveys");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
  });

  test("listInterviews encodes the survey id path segment and paging query params", async () => {
    const interviews = [{ ident: "i-1", dataItems: [{ ident: "d-1", values: ["yes"] }] }];
    const { fetch, calls } = mockFetch(() => json(interviews));
    const client = createClient({ fetch });
    const result = await client.listInterviews(SURVEY_ID, { start: 10, maxLength: 25 });
    expect(result).toEqual(interviews);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/Surveys/${SURVEY_ID}/Interviews`);
    expect(url.searchParams.get("start")).toBe("10");
    expect(url.searchParams.get("maxLength")).toBe("25");
    expect(calls[0]?.headers.get("Authorization")).toBeNull();
  });

  test("listInterviews omits unset paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new TsapiClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.listInterviews(SURVEY_ID, { start: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/api/Surveys/${SURVEY_ID}/Interviews`);
    expect(url.searchParams.get("start")).toBe("0");
    expect(url.searchParams.has("maxLength")).toBe(false);
  });

  test("getSurveyMetadata returns typed metadata with hierarchies and variables", async () => {
    const metadata = {
      name: "demo",
      title: "Demo",
      interviewCount: 42,
      languages: [{ ident: "en", name: "English" }],
      hierarchies: [{ ident: "h-1", parent: { level: "root", ordered: true } }],
      variables: [{ ident: "v-1", name: "q1", type: 1, use: 2, parentType: 3 }],
    };
    const { fetch, calls } = mockFetch(() => json(metadata));
    const client = new TsapiClient({ fetch });
    const result = await client.getSurveyMetadata(SURVEY_ID);
    expect(result.interviewCount).toBe(42);
    expect(result.hierarchies?.[0]?.parent?.ordered).toBe(true);
    expect(result.variables?.[0]?.type).toBe(1);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/Surveys/${SURVEY_ID}/Metadata`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([])
    );
    const client = new TsapiClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSurveys()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new TsapiClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSurveys().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new TsapiClient({ fetch, maxRetries: 3 });
    await expect(client.getSurveyMetadata(SURVEY_ID)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TsapiClient({ fetch, maxRetries: 0 });
    await expect(client.listSurveys()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TsapiClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listSurveys({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("guards path traversal, protocols and survey id shape", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new TsapiClient({ fetch });
    await expect(client.listInterviews("../Metadata")).rejects.toThrow("path traversal blocked");
    await expect(client.getSurveyMetadata("")).rejects.toThrow("must not be empty");
    expect(calls).toHaveLength(0);
    expect(() => new TsapiClient({ baseUrl: "ftp://example.test" }).buildUrl("/Surveys")).toThrow(
      "Unsupported protocol"
    );
    expect(TsapiClient.isSurveyId(SURVEY_ID)).toBe(true);
    expect(TsapiClient.isSurveyId("not-a-uuid")).toBe(false);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /Surveys",
      "GET /Surveys/{surveyId}/Interviews",
      "GET /Surveys/{surveyId}/Metadata",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_surveys handler executes the SDK call", async () => {
    const surveys = [{ id: SURVEY_ID, name: "demo", title: "Demo" }];
    const { fetch } = mockFetch(() => json(surveys));
    const tools = createMcpTools(new TsapiClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_surveys");
    if (!tool) {
      throw new Error("list_surveys tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual(surveys);
  });

  test("list_interviews handler validates the survey id and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json([{ ident: "i-1" }]));
    const server = createMcpServer(new TsapiClient({ fetch }));
    const invalid = await server.callTool("list_interviews", { surveyId: "nope" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("list_interviews", { surveyId: SURVEY_ID, start: 5, maxLength: 10 });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("start")).toBe("5");
    expect(url.searchParams.get("maxLength")).toBe("10");
  });

  test("get_survey_metadata reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new TsapiClient({ fetch }));
    const failure = await server.callTool("get_survey_metadata", { surveyId: SURVEY_ID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new TsapiClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
