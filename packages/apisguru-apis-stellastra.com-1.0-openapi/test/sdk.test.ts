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
      "POST /post-review",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("postReview sends query params and a JSON body to /post-review", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "Review posted successfully" }));
    const client = new OrchidClient({ fetch });
    const result = await client.postReview({
      userEmail: "jane@companyxyz.com",
      rating: 5,
      userName: "Jane",
    });
    expect(result).toEqual({ data: "Review posted successfully" });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://stellastra.com");
    expect(url.pathname).toBe("/api/post-review");
    expect(url.searchParams.get("user_email")).toBe("jane@companyxyz.com");
    expect(url.searchParams.get("user_name")).toBe("Jane");
    expect(url.searchParams.get("rating")).toBe("5");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      user_email: "jane@companyxyz.com",
      rating: 5,
      user_name: "Jane",
    });
  });

  test("postReview omits the optional name and can skip the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "Review posted successfully" }));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.postReview({ userEmail: "jane@companyxyz.com", rating: 3, sendBody: false });
    const call = calls[0];
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/post-review");
    expect(url.searchParams.get("user_name")).toBeNull();
    expect(url.searchParams.get("rating")).toBe("3");
    expect(call?.body).toBeUndefined();
    expect(call?.headers.get("Content-Type")).toBeNull();
  });

  test("postReview sends a Basic authorization header from email and key", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "ok" }));
    const client = new OrchidClient({ fetch, authEmail: "me@corp.com", authKey: "secret-key" });
    await client.postReview({ userEmail: "jane@corp.com", rating: 4 });
    const header = calls[0]?.headers.get("Authorization") ?? "";
    expect(header.startsWith("Basic ")).toBe(true);
    const decoded = atob(header.slice("Basic ".length));
    expect(decoded).toBe("me@corp.com:secret-key");
  });

  test("postReview rejects out-of-range ratings before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "ok" }));
    const client = new OrchidClient({ fetch });
    const invalid = 9 as unknown as 1;
    await expect(client.postReview({ userEmail: "jane@corp.com", rating: invalid })).rejects.toThrow(
      "rating must be an integer in [1, 5]"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ data: "slow down" }, 429, { "Retry-After": "0" })
        : json({ data: "Review posted successfully" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.postReview({ userEmail: "jane@corp.com", rating: 5 })
    ).resolves.toEqual({ data: "Review posted successfully" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "service unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .postReview({ userEmail: "jane@corp.com", rating: 2 })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ data: "service unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 403 validation failures", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: "The syntax of the user's email is invalid." }, 403)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client
      .postReview({ userEmail: "jane@corp.com", rating: 5 })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.message).toBe("HTTP 403 for POST /post-review");
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.postReview({ userEmail: "jane@corp.com", rating: 5 })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.postReview(
        { userEmail: "jane@corp.com", rating: 5 },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects non-HTTP base URLs and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/post-review")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Bad": "a\r\nb" } });
    return expect(
      client.postReview({ userEmail: "jane@corp.com", rating: 5 })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /post-review"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ userEmail: "jane@corp.com", rating: 6 }).success).toBe(false);
    }
  });

  test("post_review handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: "Review posted successfully" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "post_review");
    if (!tool) {
      throw new Error("post_review tool missing");
    }
    const result = await tool.handler({ userEmail: "jane@corp.com", rating: 5 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"data":"Review posted successfully"}');
    expect(calls).toHaveLength(1);
  });

  test("post_review validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ data: "Not authorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("post_review", { userEmail: "not-an-email", rating: 5 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("post_review", {
      userEmail: "jane@corp.com",
      rating: 5,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-stellastra.com-1.0-openapi");
  });
});
