import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CommunityClient,
  SDK_ENDPOINTS,
  createClient,
  type ByDateResponse,
} from "../src/client.js";
import {
  CommentsByUserInput,
  MCP_TOOLS,
  createCommentsByDateTool,
  createCommentsByUrlTool,
  createCommentsByUserTool,
  createCommentsRecentTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
}

const SAMPLE: ByDateResponse = {
  copyright: "Copyright (c) 2016 The New York Times Company.  All Rights Reserved.",
  debug: { version: 3.1 },
  status: "OK",
  results: {
    api_timestamp: "1458149967",
    totalCommentsFound: 4121,
    totalCommentsReturned: 1,
    comments: [
      {
        commentID: 17096625,
        commentSequence: 17096625,
        commentBody: "We used black eyed peas and kale and this recipe is fantastic!",
        commentTitle: "<br/>",
        commentType: "comment",
        assetID: 3444599,
        assetURL: "http://cooking.nytimes.com/recipes/1017904",
        approveDate: "1451710808",
        createDate: "1451710797",
        updateDate: "1451710808",
        editorsSelection: 0,
        recommendationCount: 0,
        replyCount: 0,
        replies: [],
        status: "approved",
        statusID: 2,
        userDisplayName: "Sharon",
        userID: 72856041,
        userLocation: "<br/>",
        userTitle: "NULL",
        userURL: 72856041,
        parentID: null,
        lft: 42,
        rgt: 43,
      },
    ],
  },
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
    calls.push({ url: String(input), method: init?.method ?? "GET" });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all four community paths", () => {
    expect(SDK_ENDPOINTS.length).toBe(4);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`).sort();
    expect(keys).toEqual([
      "GET /user-content/by-date.json",
      "GET /user-content/recent.json",
      "GET /user-content/url.json",
      "GET /user-content/user.json",
    ]);
    for (const entry of SDK_ENDPOINTS) {
      expect(entry.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    expect(MCP_TOOLS.length).toBe(SDK_ENDPOINTS.length);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("comments_by_date")?.path).toBe("/user-content/by-date.json");
    expect(findTool("comments_recent")?.path).toBe("/user-content/recent.json");
    expect(findTool("comments_by_url")?.path).toBe("/user-content/url.json");
    expect(findTool("comments_by_user")?.path).toBe("/user-content/user.json");
  });
});

describe("CommunityClient", () => {
  test("commentsByDate sends the api-key and date query parameters", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.commentsByDate({ apiKey: "secret-key", date: "2016-03-16" });

    expect(result.results?.totalCommentsFound).toBe(4121);
    expect(result.results?.comments?.[0]?.userDisplayName).toBe("Sharon");
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("http://api.nytimes.com");
    expect(url.pathname).toBe("/svc/community/v3/user-content/by-date.json");
    expect(url.searchParams.get("api-key")).toBe("secret-key");
    expect(url.searchParams.get("date")).toBe("2016-03-16");
  });

  test("commentsRecent omits optional parameters", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", results: { totalCommentsReturned: 25 } })]);
    const client = new CommunityClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.commentsRecent({ apiKey: "k" });

    expect(result.results?.totalCommentsReturned).toBe(25);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/user-content/recent.json");
    expect(url.searchParams.get("api-key")).toBe("k");
    expect(url.searchParams.has("date")).toBe(false);
  });

  test("commentsByUrl forwards the article url", async () => {
    const mock = makeFetch([
      jsonResponse({ status: "OK", results: { page: 1, sort: "oldest", totalCommentsFound: 138 } }),
    ]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.commentsByUrl({
      apiKey: "k",
      url: "http://www.nytimes.com/2016/03/16/opinion/campaign-stops/kasich.html",
    });

    expect(result.results?.totalCommentsFound).toBe(138);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("url")).toBe(
      "http://www.nytimes.com/2016/03/16/opinion/campaign-stops/kasich.html"
    );
  });

  test("commentsByUser sends a numeric userID", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", results: { totalCommentsFound: 2 } })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.commentsByUser({ apiKey: "k", userID: 2364811 });

    expect(result.results?.totalCommentsFound).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("userID")).toBe("2364811");
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.commentsByDate({ apiKey: "k" });

    expect(result.status).toBe("OK");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(SAMPLE),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.commentsByDate({ apiKey: "k" });

    expect(result.results?.comments?.length).toBe(1);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.commentsRecent({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.commentsRecent({ apiKey: "k" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects an empty api key before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.commentsByDate({ apiKey: "" })).rejects.toThrow("apiKey is required");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, headers: { "x-trace": "a\r\nSet-Cookie: evil=1" } });

    await expect(client.commentsRecent({ apiKey: "k" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http base urls", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.commentsRecent({ apiKey: "k" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("comments_by_date handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(SAMPLE)]);
    const tool = createCommentsByDateTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ apiKey: "k", date: "2016-03-16" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.results?.comments?.[0]?.commentID).toBe(17096625);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("date")).toBe("2016-03-16");
  });

  test("comments_recent handler issues exactly one request", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", results: { totalCommentsReturned: 25 } })]);
    const tool = createCommentsRecentTool({ fetch: mock.fetch });
    const result = await tool.handler({ apiKey: "k" });

    expect(result.status).toBe("OK");
    expect(mock.calls.length).toBe(1);
  });

  test("comments_by_url handler forwards the url parameter", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", results: { page: 1 } })]);
    const tool = createCommentsByUrlTool({ fetch: mock.fetch });
    const result = await tool.handler({ apiKey: "k", url: "http://example.test/article" });

    expect(result.results?.page).toBe(1);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("url")).toBe("http://example.test/article");
  });

  test("comments_by_user handler forwards the numeric userID", async () => {
    const mock = makeFetch([jsonResponse({ status: "OK", results: { totalCommentsReturned: 2 } })]);
    const tool = createCommentsByUserTool({ fetch: mock.fetch });
    const result = await tool.handler({ apiKey: "k", userID: 2364811 });

    expect(result.results?.totalCommentsReturned).toBe(2);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.searchParams.get("userID")).toBe("2364811");
  });

  test("schemas reject empty api keys, unknown properties and bad user ids", () => {
    expect(CommentsByUserInput.safeParse({ apiKey: "" }).success).toBe(false);
    expect(CommentsByUserInput.safeParse({ apiKey: "k", unexpected: true }).success).toBe(false);
    expect(CommentsByUserInput.safeParse({ apiKey: "k", userID: -4 }).success).toBe(false);
    expect(CommentsByUserInput.safeParse({ apiKey: "k", userID: 1.5 }).success).toBe(false);
    expect(CommentsByUserInput.safeParse({ apiKey: "k", userID: 7 }).success).toBe(true);
  });
});
