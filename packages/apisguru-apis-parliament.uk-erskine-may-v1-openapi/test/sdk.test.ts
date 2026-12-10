import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /api/Chapter/{chapterNumber}",
      "GET /api/IndexTerm/browse",
      "GET /api/IndexTerm/{indexTermId}",
      "GET /api/Part",
      "GET /api/Part/{partNumber}",
      "GET /api/Search/IndexTermSearchResults/{searchTerm}",
      "GET /api/Search/Paragraph/{reference}",
      "GET /api/Search/ParagraphSearchResults/{searchTerm}",
      "GET /api/Search/SectionSearchResults/{searchTerm}",
      "GET /api/Section/{sectionId}",
      "GET /api/Section/{sectionId},{step}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listParts decodes a JSON array and hits /api/Part", async () => {
    const parts = [{ number: 1, title: "Part One", chapters: [] }];
    const { fetch, calls } = mockFetch(() => json(parts));
    const client = new OrchidClient({ fetch });
    await expect(client.listParts()).resolves.toEqual(parts);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://erskinemay-api.parliament.uk/api/Part");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getChapter interpolates the chapter number into the path", async () => {
    const overview = { number: 3, partNumber: 1, title: "Chapter Three", sections: [] };
    const { fetch, calls } = mockFetch(() => json(overview));
    const client = createClient({ fetch });
    await expect(client.getChapter(3)).resolves.toEqual(overview);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Chapter/3");
  });

  test("getSectionWithStep encodes the comma-separated section and step", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 12, title: "Section" }));
    const client = new OrchidClient({ fetch });
    await client.getSectionWithStep(12, -2);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/Section/12,-2");
  });

  test("searchParagraphs forwards paging query parameters", async () => {
    const envelope = { searchTerm: "privilege", totalResults: 1, skip: 5, take: 10, searchResults: [] };
    const { fetch, calls } = mockFetch(() => json(envelope));
    const client = new OrchidClient({ fetch });
    const result = await client.searchParagraphs("parliamentary privilege", { skip: 5, take: 10 });
    expect(result).toEqual(envelope);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/Search/ParagraphSearchResults/parliamentary%20privilege");
    expect(url.searchParams.get("skip")).toBe("5");
    expect(url.searchParams.get("take")).toBe("10");
  });

  test("browseIndexTerms sends the start letter and omits undefined paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ searchResults: [] }));
    const client = new OrchidClient({ fetch });
    await client.browseIndexTerms({ startLetter: "A" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/IndexTerm/browse");
    expect(url.searchParams.get("startLetter")).toBe("A");
    expect(url.searchParams.has("skip")).toBe(false);
    expect(url.searchParams.has("take")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ number: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getPart(1)).resolves.toEqual({ number: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getIndexTerm(7).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getSection(999)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listParts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getParagraph("1.2", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const ftp = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftp.buildUrl("/api/Part")).toThrow("Unsupported protocol");
    const traversal = new OrchidClient({ baseUrl: "https://erskinemay-api.parliament.uk" });
    expect(() => traversal.buildUrl("//evil.test/api/Part")).toThrow("origin mismatch");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_parts handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ number: 1, title: "Part One" }]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_parts");
    if (!tool) {
      throw new Error("list_parts tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"number\":1,\"title\":\"Part One\"}]");
  });

  test("get_section handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_section", { sectionId: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_section", { sectionId: 42 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("search_sections rejects a take value above the documented maximum", async () => {
    const { fetch } = mockFetch(() => json({ searchResults: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("search_sections", { searchTerm: "bill", take: 21 });
    expect(result.isError).toBe(true);
    const ok = await server.callTool("search_sections", { searchTerm: "bill", take: 20 });
    expect(ok.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
