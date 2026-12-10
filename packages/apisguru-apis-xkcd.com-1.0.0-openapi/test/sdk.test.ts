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

const COMIC = {
  num: 614,
  title: "Woodpecker",
  safe_title: "Woodpecker",
  alt: "Alternate text",
  img: "https://imgs.xkcd.com/comics/woodpecker.png",
  transcript: "",
  news: "",
  link: "",
  year: "2009",
  month: "7",
  day: "24",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /info.0.json",
      "GET /{comicId}/info.0.json",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCurrentComic decodes comic metadata", async () => {
    const { fetch, calls } = mockFetch(() => json(COMIC));
    const client = new OrchidClient({ fetch });
    const comic = await client.getCurrentComic();
    expect(comic.num).toBe(614);
    expect(comic.title).toBe("Woodpecker");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://xkcd.com/info.0.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getComicById builds the templated path and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(COMIC));
    const client = createClient({ fetch, baseUrl: "https://example.test/api/" });
    const comic = await client.getComicById(614);
    expect(comic.safe_title).toBe("Woodpecker");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/614/info.0.json");
  });

  test("getComicById rejects non-finite comic ids before fetching", async () => {
    const { fetch, calls } = mockFetch(() => json(COMIC));
    const client = new OrchidClient({ fetch });
    await expect(client.getComicById(Number.NaN)).rejects.toThrow("comicId must be a finite number");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(COMIC)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const comic = await client.getCurrentComic();
    expect(comic.num).toBe(614);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCurrentComic().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 404 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "not found" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getComicById(999_999)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getCurrentComic()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCurrentComic({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/info.0.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(COMIC));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getCurrentComic()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /info.0.json", "GET /{comicId}/info.0.json"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_current_comic handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(COMIC));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_current_comic");
    if (!tool) {
      throw new Error("get_current_comic tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    const parsed = JSON.parse(result.content[0]?.text ?? "{}") as { num?: number };
    expect(parsed.num).toBe(614);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/info.0.json");
  });

  test("get_comic_by_id handler validates input and forwards the id", async () => {
    const { fetch, calls } = mockFetch(() => json(COMIC));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_comic_by_id", { comicId: "614" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_comic_by_id", { comicId: 614 });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/614/info.0.json");
  });

  test("get_current_comic handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_current_comic", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(COMIC)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
