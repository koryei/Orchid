import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const chaptersPayload = {
  chapters: [
    { chapter_number: 1, name: "अर्जुनविषादयोग", name_english: "Arjuna Dilemma", verses_count: 47 },
    { chapter_number: 2, name: "सांख्ययोग", name_english: "Transcendental Knowledge", verses_count: 72 },
  ],
};

const versePayload = {
  chapter_number: 1,
  verse_number: 1,
  text: "धृतराष्ट्र उवाच",
  transliteration: "dhṛitarāśhtra uvācha",
  meaning: "Dhritarashtra said",
  word_meanings: "dhṛitarāśhtraḥ uvācha—Dhritarashtra said",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /api/v1/chapters",
      "GET /api/v1/chapters/{chapter_number}",
      "GET /api/v1/chapters/{chapter_number}/verses",
      "GET /api/v1/chapters/{chapter_number}/verses/{verse_number}",
      "GET /api/v1/verses",
      "POST /auth/oauth/token",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getChapters forwards access_token and language", async () => {
    const { fetch, calls } = mockFetch(() => json(chaptersPayload));
    const client = new OrchidClient({ fetch });
    const result = await client.getChapters({ accessToken: "tok-1", language: "hi" });
    expect(result.chapters).toHaveLength(2);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/chapters");
    expect(url.searchParams.get("access_token")).toBe("tok-1");
    expect(url.searchParams.get("language")).toBe("hi");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getChapter interpolates the chapter number into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ chapter_number: 2, verses_count: 72 }));
    const client = createClient({ fetch });
    const result = await client.getChapter({ accessToken: "tok", chapterNumber: 2 });
    expect(result.chapter_number).toBe(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/chapters/2");
    expect(url.searchParams.get("access_token")).toBe("tok");
    expect(url.searchParams.has("language")).toBe(false);
  });

  test("getChapterVerses and getVerses decode verse collections", async () => {
    const { fetch, calls } = mockFetch(() => json({ verses: [versePayload] }));
    const client = new OrchidClient({ fetch });
    const chapterVerses = await client.getChapterVerses({ accessToken: "tok", chapterNumber: 1 });
    const allVerses = await client.getVerses({ accessToken: "tok" });
    expect(chapterVerses.verses?.[0]?.verse_number).toBe(1);
    expect(allVerses.verses?.[0]?.meaning).toBe("Dhritarashtra said");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/chapters/1/verses");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v1/verses");
  });

  test("getChapterVerse supports string and numeric verse numbers", async () => {
    const { fetch, calls } = mockFetch(() => json(versePayload));
    const client = new OrchidClient({ fetch });
    await client.getChapterVerse({ accessToken: "tok", chapterNumber: 1, verseNumber: "1" });
    await client.getChapterVerse({ accessToken: "tok", chapterNumber: 2, verseNumber: 47 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/chapters/1/verses/1");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v1/chapters/2/verses/47");
  });

  test("createAccessToken posts a form-encoded body", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ access_token: "issued", token_type: "Bearer", scope: "verse chapter" })
    );
    const client = new OrchidClient({ fetch });
    const token = await client.createAccessToken({ clientId: "id-1", clientSecret: "secret-1" });
    expect(token.access_token).toBe("issued");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const body = new URLSearchParams(calls[0]?.body ?? "");
    expect(body.get("client_id")).toBe("id-1");
    expect(body.get("grant_type")).toBe("client_credentials");
    expect(body.get("scope")).toBe("verse chapter");
  });

  test("honours a custom baseUrl", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test/root/" });
    expect(client.buildUrl("/api/v1/verses").toString()).toBe("https://example.test/root/api/v1/verses");
  });

  test("keeps resolved URLs on the configured origin and blocks traversal", async () => {
    const { fetch } = mockFetch(() => json({ chapter_number: 1 }));
    const client = new OrchidClient({ baseUrl: "https://example.test/root", fetch });
    expect(client.buildUrl("/api/v1/chapters/../../../admin").origin).toBe("https://example.test");
    await expect(
      client.getChapterVerse({ accessToken: "tok", chapterNumber: 1, verseNumber: "../admin" })
    ).rejects.toThrow("path traversal");
    await expect(client.getChapter({ accessToken: "tok", chapterNumber: 1 })).resolves.toEqual({
      chapter_number: 1,
    });
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/v1/verses")).toThrow("Unsupported protocol");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(chaptersPayload)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getChapters({ accessToken: "tok" })).resolves.toEqual(chaptersPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVerses({ accessToken: "tok" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 401, message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getChapters({ accessToken: "nope" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getVerses({ accessToken: "tok" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getChapters({ accessToken: "tok" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(chaptersPayload));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getChapters({ accessToken: "tok" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /api/v1/chapters",
      "GET /api/v1/chapters/{chapter_number}",
      "GET /api/v1/chapters/{chapter_number}/verses",
      "GET /api/v1/chapters/{chapter_number}/verses/{verse_number}",
      "GET /api/v1/verses",
      "POST /auth/oauth/token",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_chapters handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(chaptersPayload));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_chapters");
    if (!tool) {
      throw new Error("get_chapters tool missing");
    }
    const result = await tool.handler({ accessToken: "tok" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(chaptersPayload);
  });

  test("get_chapter_verse validates input and forwards path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(versePayload));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_chapter_verse", { accessToken: "tok", chapterNumber: "x" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_chapter_verse", {
      accessToken: "tok",
      chapterNumber: 1,
      verseNumber: "2",
      language: "hi",
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/chapters/1/verses/2");
    expect(url.searchParams.get("language")).toBe("hi");
  });

  test("create_access_token handler posts credentials", async () => {
    const { fetch, calls } = mockFetch(() => json({ access_token: "issued", token_type: "Bearer" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("create_access_token", {
      clientId: "id-1",
      clientSecret: "secret-1",
      scope: "verse",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URLSearchParams(calls[0]?.body ?? "").get("scope")).toBe("verse");
  });

  test("get_verses handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 500, message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_verses", { accessToken: "tok" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(6);
  });
});
