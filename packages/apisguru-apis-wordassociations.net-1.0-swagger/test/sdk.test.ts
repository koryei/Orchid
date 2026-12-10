import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AssociationBody,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : null,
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

const SAMPLE: AssociationBody = {
  code: 200,
  version: "1.0",
  request: { text: ["cat"], lang: "en", type: "stimulus", limit: 50 },
  response: [{ text: "cat", items: [{ item: "dog", pos: "noun", weight: 0.42 }] }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /json/search",
      "POST /json/search",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("search sends repeated text params, lang and apikey on GET /json/search", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const body = await client.search({ text: ["cat", "dog"], lang: "en" });
    expect(body).toEqual(SAMPLE);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/associations/v1.0/json/search");
    expect(url.searchParams.getAll("text")).toEqual(["cat", "dog"]);
    expect(url.searchParams.get("lang")).toBe("en");
    expect(url.searchParams.get("apikey")).toBe("client-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("search forwards optional type, limit, pos and indent plus a per-call key", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = createClient({ fetch });
    await client.search({
      text: "cat",
      lang: "fr",
      type: "response",
      limit: 10,
      pos: ["noun", "verb"],
      indent: "no",
      apiKey: "call-key",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.getAll("text")).toEqual(["cat"]);
    expect(url.searchParams.get("type")).toBe("response");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("pos")).toBe("noun,verb");
    expect(url.searchParams.get("indent")).toBe("no");
    expect(url.searchParams.get("apikey")).toBe("call-key");
  });

  test("searchForm posts a form-urlencoded body to POST /json/search", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.searchForm({ text: ["cat", "dog"], lang: "de", limit: 5 });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.getAll("text")).toEqual(["cat", "dog"]);
    expect(form.get("lang")).toBe("de");
    expect(form.get("limit")).toBe("5");
    expect(form.getAll("pos")).toEqual(["noun", "adjective", "verb", "adverb"]);
    expect(form.get("apikey")).toBe("client-key");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: 429, message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.search({ text: "cat", lang: "en" })).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.search({ text: "cat", lang: "en" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 invalid API key responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "invalid key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.search({ text: "cat", lang: "en" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("does not retry 501 unsupported language responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 501, message: "unsupported" }, 501));
    const client = new OrchidClient({ fetch, maxRetries: 2 });
    await expect(client.searchForm({ text: "cat", lang: "ru" })).rejects.toThrow("HTTP 501");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.search({ text: "cat", lang: "en" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.search({ text: "cat", lang: "en" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://api.wordassociations.net" });
    expect(() => client.buildUrl("/json/search")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /json/search", "POST /json/search"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("search_associations handler executes the GET SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_associations");
    if (!tool) {
      throw new Error("search_associations tool missing");
    }
    const result = await tool.handler({ text: "cat", lang: "en", limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
    expect(calls[0]?.method).toBe("GET");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("search_associations_form handler executes the POST SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "search_associations_form");
    if (!tool) {
      throw new Error("search_associations_form tool missing");
    }
    const result = await tool.handler({ text: ["cat"], lang: "es", pos: ["noun"] });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("lang")).toBe("es");
    expect(form.getAll("pos")).toEqual(["noun"]);
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 401, message: "invalid key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_associations", { text: [], lang: "en" });
    expect(invalid.isError).toBe(true);
    const badLanguage = await server.callTool("search_associations", { text: "cat", lang: "jp" });
    expect(badLanguage.isError).toBe(true);
    const failure = await server.callTool("search_associations", { text: "cat", lang: "en" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
