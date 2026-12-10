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

const oneEntry = {
  success: { total: 1 },
  contents: [
    {
      id: "VO_foToeaTPvaDn_utYcOweF",
      question: "What is the unit of currency in the United States of America",
      category: "usa",
      category_name: "USA",
      answer: ["Dollar"],
    },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "DELETE /trivia",
      "GET /trivia",
      "PUT /trivia",
      "GET /trivia/categories",
      "GET /trivia/random",
      "GET /trivia/search",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTrivia hits GET /trivia with the id query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json(oneEntry));
    const client = new OrchidClient({ fetch });
    const result = await client.getTrivia({ id: "abc123" });
    expect(result).toEqual(oneEntry);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/trivia");
    expect(url.searchParams.get("id")).toBe("abc123");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("deleteTrivia issues DELETE /trivia and sends the API secret header", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { mesg: "Trivia abc is deleted" } })
    );
    const client = createClient({ fetch, apiSecret: "secret-value" });
    const result = await client.deleteTrivia({ id: "abc" });
    expect(result.contents.mesg).toBe("Trivia abc is deleted");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("id")).toBe("abc");
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
  });

  test("createTrivia sends question, category and answer via PUT /trivia", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { id: "62D6iKM9GSlJxK5nrMf9XwrE" } })
    );
    const client = new OrchidClient({ fetch });
    const created = await client.createTrivia({
      question: "Capital of France",
      category: "geo",
      answer: "Paris",
    });
    expect(created.contents.id).toBe("62D6iKM9GSlJxK5nrMf9XwrE");
    expect(calls[0]?.method).toBe("PUT");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/trivia");
    expect(url.searchParams.get("question")).toBe("Capital of France");
    expect(url.searchParams.get("category")).toBe("geo");
    expect(url.searchParams.get("answer")).toBe("Paris");
  });

  test("listTriviaCategories, getRandomTrivia and searchTrivia reach their paths", async () => {
    const { fetch, calls } = mockFetch(() => json(oneEntry));
    const client = new OrchidClient({ fetch });
    await client.listTriviaCategories({ start: 5 });
    await client.getRandomTrivia({ category: "sports" });
    await client.searchTrivia({ query: "hevea", category: "Whatnot" });

    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/trivia/categories",
      "/trivia/random",
      "/trivia/search",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("start")).toBe("5");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("category")).toBe("sports");
    const search = new URL(calls[2]?.url ?? "");
    expect(search.searchParams.get("query")).toBe("hevea");
    expect(search.searchParams.get("category")).toBe("Whatnot");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(oneEntry)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getRandomTrivia()).resolves.toEqual(oneEntry);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTrivia().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTrivia()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTrivia()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTrivia({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/trivia")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(oneEntry));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.getTrivia()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "DELETE /trivia",
      "GET /trivia",
      "PUT /trivia",
      "GET /trivia/categories",
      "GET /trivia/random",
      "GET /trivia/search",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_random_trivia handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(oneEntry));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_random_trivia");
    if (!tool) {
      throw new Error("get_random_trivia tool missing");
    }
    const result = await tool.handler({ category: "usa" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(oneEntry);
  });

  test("create_trivia validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_trivia", { question: "q" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_trivia", {
      question: "q",
      category: "c",
      answer: "a",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("delete_trivia and search_trivia handlers run through the server", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { id: "x", trivia: "t", category: "c", subcategory: null } })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const deleted = await server.callTool("delete_trivia", { id: "x" });
    expect(deleted.isError).toBeUndefined();
    const searched = await server.callTool("search_trivia", { query: "hevea" });
    expect(searched.isError).toBeUndefined();
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/trivia", "/trivia/search"]);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(oneEntry)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
