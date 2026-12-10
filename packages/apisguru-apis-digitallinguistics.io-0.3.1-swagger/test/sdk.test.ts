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
  body: string | null;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const SPEC_OPERATIONS = [
  "GET /languages",
  "POST /languages",
  "PUT /languages",
  "DELETE /languages/{languageID}",
  "GET /languages/{languageID}",
  "PATCH /languages/{languageID}",
  "GET /languages/{languageID}/lexemes",
  "POST /languages/{languageID}/lexemes",
  "PUT /languages/{languageID}/lexemes",
  "DELETE /languages/{languageID}/lexemes/{lexemeID}",
  "GET /languages/{languageID}/lexemes/{lexemeID}",
  "PATCH /languages/{languageID}/lexemes/{lexemeID}",
  "GET /lexemes",
  "POST /lexemes",
  "PUT /lexemes",
  "DELETE /lexemes/{lexemeID}",
  "GET /lexemes/{lexemeID}",
  "PATCH /lexemes/{lexemeID}",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual(SPEC_OPERATIONS);
    expect(new Set(keys).size).toBe(SPEC_OPERATIONS.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getLanguages forwards list filters as query params and headers", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "l1", name: "Chitimacha" }]));
    const client = new OrchidClient({ fetch, token: "secret-token" });
    const languages = await client.getLanguages({
      deleted: true,
      public: "true",
      continuation: "tok",
      maxItemCount: "25",
      ifModifiedSince: "Wed, 21 Oct 2015 07:28:00 GMT",
    });
    expect(languages).toEqual([{ id: "l1", name: "Chitimacha" }]);
    const call = calls[0];
    if (!call) {
      throw new Error("no call recorded");
    }
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v0/languages");
    expect(url.searchParams.get("deleted")).toBe("true");
    expect(url.searchParams.get("public")).toBe("true");
    expect(call.headers.get("dlx-continuation")).toBe("tok");
    expect(call.headers.get("dlx-max-item-count")).toBe("25");
    expect(call.headers.get("If-Modified-Since")).toBe("Wed, 21 Oct 2015 07:28:00 GMT");
    expect(call.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(call.method).toBe("GET");
  });

  test("getLanguage encodes path parameters and sends If-None-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "l 1", name: "Muskogean" }));
    const client = createClient({ fetch });
    await client.getLanguage("l 1", { deleted: true, ifNoneMatch: "etag-1" });
    const call = calls[0];
    if (!call) {
      throw new Error("no call recorded");
    }
    const url = new URL(call.url);
    expect(url.pathname).toBe("/v0/languages/l%201");
    expect(url.searchParams.get("deleted")).toBe("true");
    expect(call.headers.get("If-None-Match")).toBe("etag-1");
  });

  test("addLanguage and updateLanguage send JSON bodies with If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "l1" }, 201));
    const client = new OrchidClient({ fetch });
    await client.addLanguage({ name: "Tuscarora" });
    await client.updateLanguage("l1", { name: "Tuscarora I" }, { ifMatch: "etag-9" });
    const first = calls[0];
    const second = calls[1];
    if (!first || !second) {
      throw new Error("calls missing");
    }
    expect(first.method).toBe("POST");
    expect(first.headers.get("Content-Type")).toBe("application/json");
    expect(first.body).toBe(JSON.stringify({ name: "Tuscarora" }));
    expect(second.method).toBe("PATCH");
    expect(new URL(second.url).pathname).toBe("/v0/languages/l1");
    expect(second.headers.get("If-Match")).toBe("etag-9");
  });

  test("nested lexeme endpoints resolve the full path and delete returns void", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? new Response(null, { status: 204 }) : json([{ id: "x1", lemma: "wahi" }])
    );
    const client = new OrchidClient({ fetch });
    await client.getLexemesByLanguage("l1", { languageID: "l1" });
    await client.updateLexemeByLanguage("l1", "x1", { lemma: "wah" });
    const deleted = await client.deleteLexemeByLanguage("l1", "x1");
    expect(deleted).toBeUndefined();
    const paths = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(paths).toEqual([
      "GET /v0/languages/l1/lexemes",
      "PATCH /v0/languages/l1/lexemes/x1",
      "DELETE /v0/languages/l1/lexemes/x1",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("languageID")).toBe("l1");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: "l1" }])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getLanguages()).resolves.toEqual([{ id: "l1" }]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after retrying 503 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLexemes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getLexeme("x1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/languages")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect([...keys].sort()).toEqual([...SPEC_OPERATIONS].sort());
    expect(new Set(keys).size).toBe(SPEC_OPERATIONS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_languages handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json([{ id: "l1" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_languages");
    if (!tool) {
      throw new Error("get_languages tool missing");
    }
    const result = await tool.handler({ public: true });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"id\":\"l1\"}]");
  });

  test("add_lexeme handler posts the body and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "POST" ? json({ message: "bad token" }, 401) : json({ id: "x1" })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const failure = await server.callTool("add_lexeme", { body: { lemma: "wahi" }, languageID: "l1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("languageID")).toBe("l1");
  });

  test("invalid input is rejected by the Zod schema without calling the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "l1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_language", { languageID: "" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("delete_language handler returns a null text result for 204 responses", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_language", { languageID: "l1", ifMatch: "etag-1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
  });

  test("unknown tools return an error result and listTools is complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_OPERATIONS.length);
  });
});
