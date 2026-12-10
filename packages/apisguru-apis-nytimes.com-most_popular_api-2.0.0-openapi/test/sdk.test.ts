import { describe, expect, test } from "bun:test";
import {
  ApiError,
  MostPopularClient,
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

const viewedBody = {
  copyright: "Copyright (c) 2016 The New York Times Company.  All Rights Reserved.",
  num_results: 1,
  results: [
    {
      abstract: "An abstract",
      byline: "By THE EDITORIAL BOARD",
      column: "Editorial",
      published_date: "2016-02-25",
      section: "Opinion",
      source: "The New York Times",
      title: "Senate Republicans Lose Their Minds on a Supreme Court Seat",
      url: "http://www.nytimes.com/2016/02/25/opinion/senate-republicans.html",
    },
  ],
  status: "OK",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /mostemailed/{section}/{time-period}.json",
      "GET /mostshared/{section}/{time-period}.json",
      "GET /mostviewed/{section}/{time-period}.json",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("MostPopularClient", () => {
  test("getMostViewed builds the documented path and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(viewedBody));
    const client = new MostPopularClient({ fetch });
    const response = await client.getMostViewed("all-sections", "7");
    expect(response.num_results).toBe(1);
    expect(response.results?.[0]?.title).toContain("Senate Republicans");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      "https://api.nytimes.com/svc/mostpopular/v2/mostviewed/all-sections/7.json"
    );
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMostEmailed sends the api-key and offset query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ ...viewedBody, results: [{ ...viewedBody.results[0], count_type: "EMAILED" }] })
    );
    const client = createClient({ fetch, apiKey: "test-key" });
    const response = await client.getMostEmailed("Technology", "1", { offset: 20 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/svc/mostpopular/v2/mostemailed/Technology/1.json");
    expect(url.searchParams.get("api-key")).toBe("test-key");
    expect(url.searchParams.get("offset")).toBe("20");
    expect(response.results?.[0]?.count_type).toBe("EMAILED");
  });

  test("getMostShared forwards the shared-types filter only for that list", async () => {
    const { fetch, calls } = mockFetch(() => json(viewedBody));
    const client = new MostPopularClient({ fetch });
    await client.getMostShared("Sports", "30", { sharedTypes: "twitter" });
    await client.getMostViewed("Sports", "30", { sharedTypes: "twitter" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("shared-types")).toBe("twitter");
    expect(new URL(calls[1]?.url ?? "").searchParams.has("shared-types")).toBe(false);
  });

  test("encodes section names with spaces and keeps pre-encoded sections", async () => {
    const { fetch, calls } = mockFetch(() => json(viewedBody));
    const client = new MostPopularClient({ fetch });
    await client.getMostViewed("Fashion & Style", "7");
    await client.getMostViewed("N.Y.%20%2F%20Region", "7");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/svc/mostpopular/v2/mostviewed/Fashion%20%26%20Style/7.json"
    );
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/svc/mostpopular/v2/mostviewed/N.Y.%20%2F%20Region/7.json"
    );
  });

  test("rejects path traversal, control characters and missing parameters", async () => {
    const client = new MostPopularClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getMostViewed("../secret", "7")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getMostViewed("a\\b", "7")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getMostViewed("Arts\u0000", "7")).rejects.toThrow(
      "Control character in path parameter"
    );
    expect(() => client.buildUrl("/mostviewed/{section}/{time-period}.json", { section: "Arts" })).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols and keeps the configured base path", () => {
    expect(() => new MostPopularClient({ baseUrl: "ftp://example.test" }).buildUrl("/mostviewed/x/7.json")).toThrow(
      "Unsupported protocol"
    );
    const client = new MostPopularClient({ baseUrl: "https://example.test/svc/mostpopular/v2/" });
    expect(client.buildUrl("/mostviewed/Arts/7.json").toString()).toBe(
      "https://example.test/svc/mostpopular/v2/mostviewed/Arts/7.json"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ status: "ERROR" }, 429, { "Retry-After": "0" }) : json(viewedBody)
    );
    const client = new MostPopularClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMostViewed("Arts", "1")).resolves.toMatchObject({ status: "OK" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ copyright: "NYT", errors: ["Please specify a supported period, options are: 1,7,30"], results: [], status: "ERROR" }, 503)
    );
    const client = new MostPopularClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMostShared("Arts", "1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect((error.body as { status?: string }).status).toBe("ERROR");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ copyright: "NYT", errors: ["Param 'period' is invalid."], results: [], status: "ERROR" }, 400)
    );
    const client = new MostPopularClient({ fetch, maxRetries: 3 });
    await expect(client.getMostEmailed("Arts", "1")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MostPopularClient({ fetch, maxRetries: 0 });
    await expect(client.getMostViewed("Arts", "7")).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new MostPopularClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getMostViewed("Arts", "7", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new MostPopularClient({
      fetch: mockFetch(() => json(viewedBody)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getMostViewed("Arts", "7")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(
        tool.inputSchema.safeParse({ section: "Arts", timePeriod: "7", offset: 7 }).success
      ).toBe(false);
    }
  });

  test("most_viewed handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(viewedBody));
    const tools = createMcpTools(new MostPopularClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "most_viewed");
    if (!tool) {
      throw new Error("most_viewed tool missing");
    }
    const result = await tool.handler({ section: "Opinion", timePeriod: "7" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").status).toBe("OK");
  });

  test("most_shared validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ERROR" }, 403));
    const server = createMcpServer(new MostPopularClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("most_shared", { section: "Not A Section", timePeriod: "7" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("most_shared", { section: "../secret", timePeriod: "7" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("most_shared", {
      section: "Arts",
      timePeriod: "1",
      sharedTypes: "email",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new MostPopularClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nytimes.com-most_popular_api-2.0.0-openapi");
  });
});
