import { describe, expect, test } from "bun:test";
import {
  ApiError,
  Json2VideoClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Movie,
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

const sampleMovie: Movie = {
  resolution: "full-hd",
  scenes: [{ elements: [{ type: "text", text: "Hello world" }] }],
};

const movieJob = {
  success: true,
  message: "Movie added to the render queue",
  project: "p_123",
  timestamp: "2024-01-01T00:00:00.000Z",
};

const movieStatus = {
  success: true,
  movie: { project: "p_123", status: "done", url: "https://cdn.example.test/p_123.mp4" },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /movies",
      "POST /movies",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("Json2VideoClient", () => {
  test("getMovies hits /movies with the project query and the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json(movieStatus));
    const client = new Json2VideoClient({ fetch, apiKey: "secret-key" });
    const status = await client.getMovies({ project: "p_123" });
    expect(status.movie?.status).toBe("done");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.json2video.com");
    expect(url.pathname).toBe("/v2/movies");
    expect(url.searchParams.get("project")).toBe("p_123");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getMovies omits empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = createClient({ fetch });
    await client.getMovies();
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("createMovie posts the movie payload as JSON", async () => {
    const { fetch, calls } = mockFetch(() => json(movieJob));
    const client = createClient({ fetch });
    const job = await client.createMovie(sampleMovie);
    expect(job.project).toBe("p_123");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(sampleMovie);
    await expect(client.createMovie({ scenes: [] })).rejects.toThrow("at least one scene");
  });

  test("rejects prototype pollution keys in the payload", async () => {
    const { fetch } = mockFetch(() => json(movieJob));
    const client = createClient({ fetch });
    const hostile = JSON.parse('{"scenes":[{}],"__proto__":{"polluted":true}}') as Movie;
    await expect(client.createMovie(hostile)).rejects.toThrow("Unsafe object key");
  });

  test("builds same-origin URLs and rejects unsafe ones", () => {
    const client = new Json2VideoClient({ baseUrl: "https://example.test/v2/" });
    expect(client.buildUrl("/movies").toString()).toBe("https://example.test/v2/movies");
    expect(client.buildUrl("/movies", {}, { project: "p", empty: "" }).toString()).toBe(
      "https://example.test/v2/movies?project=p"
    );
    expect(() => new Json2VideoClient({ baseUrl: "ftp://example.test" }).buildUrl("/movies")).toThrow(
      "Unsupported protocol"
    );
    expect(() => client.buildUrl("/movies/{project}", {})).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/movies/{project}", { project: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(movieStatus)
    );
    const client = new Json2VideoClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getMovies()).resolves.toEqual(movieStatus);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new Json2VideoClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getMovies().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new Json2VideoClient({ fetch, maxRetries: 3 });
    await expect(client.getMovies({ project: "nope" })).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal and forwards custom headers", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new Json2VideoClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getMovies({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection and tolerates non-JSON bodies", async () => {
    const injected = new Json2VideoClient({
      fetch: mockFetch(() => json(movieStatus)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.getMovies()).rejects.toThrow("Invalid CRLF sequence in header value");

    const empty = new Json2VideoClient({
      fetch: mockFetch(() => new Response("", { status: 200 })).fetch,
    });
    await expect(empty.getMovies()).resolves.toBeUndefined();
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
    }
  });

  test("get_movies handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(movieStatus));
    const tools = createMcpTools(new Json2VideoClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_movies");
    if (!tool) {
      throw new Error("get_movies tool missing");
    }
    const result = await tool.handler({ project: "p_123" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").movie.project).toBe("p_123");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("project")).toBe("p_123");
  });

  test("create_movie validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "unauthorized" }, 401));
    const server = createMcpServer(new Json2VideoClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("create_movie", { scenes: [] });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("create_movie", {
      scenes: [{ elements: [{ type: "voice", text: "hi" }] }],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("create_movie handler runs end to end", async () => {
    const { fetch, calls } = mockFetch(() => json(movieJob));
    const server = createMcpServer(new Json2VideoClient({ fetch }));
    const result = await server.callTool("create_movie", {
      resolution: "hd",
      scenes: [
        { elements: [{ type: "html", html: "<h1>Hi</h1>", tailwindcss: true }] },
        { transition: { style: "circleopen", duration: 1.5 } },
      ],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").project).toBe("p_123");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new Json2VideoClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-json2video.com-2.0.0-openapi");
    expect(server.version).toBe("2.0.0");
  });
});
