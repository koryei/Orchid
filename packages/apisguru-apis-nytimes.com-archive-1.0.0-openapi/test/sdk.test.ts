import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type ArchiveResult,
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

const SAMPLE: ArchiveResult = {
  response: {
    docs: [
      {
        _id: "nyt://article/1234",
        abstract: "An abstract",
        headline: { main: "A headline", kicker: "A kicker" },
        byline: { original: "By A Reporter", organization: "The New York Times" },
        keywords: [{ name: "subject", value: "Jazz", rank: "1" }],
        multimedia: [{ url: "https://static01.nyt.com/a.jpg", format: "Standard Thumbnail", width: 75 }],
        web_url: "https://www.nytimes.com/2016/01/01/example.html",
        word_count: "900",
      },
    ],
    meta: { hits: 1, offset: 0, time: 12 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["GET /{year}/{month}.json"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("archive");
  });
});

describe("OrchidClient", () => {
  test("archive requests the year/month path and decodes the envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    const result = await client.archive({ year: 2016, month: 1 });
    expect(result.response?.meta).toEqual({ hits: 1, offset: 0, time: 12 });
    expect(result.response?.docs?.[0]?.headline?.main).toBe("A headline");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.nytimes.com/svc/archive/v1/2016/1.json");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("archive forwards the api-key query parameter from params and options", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: { docs: [] } }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.archive({ year: 1851, month: 12 });
    await client.archive({ year: 2030, month: 6, apiKey: "call-key" });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-key")).toBe("client-key");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("api-key")).toBe("call-key");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/svc/archive/v1/2030/6.json");
  });

  test("archive validates year and month ranges before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch });
    expect(() => client.archivePath(1850, 1)).toThrow("year must be between");
    expect(() => client.archivePath(2016, 13)).toThrow("month must be between");
    expect(() => client.archivePath(2016, 1.5)).toThrow("month must be an integer");
    await expect(client.archive({ year: 2016, month: 0 })).rejects.toThrow(RangeError);
    expect(calls).toHaveLength(0);
  });

  test("honours a custom baseUrl and keeps scheme-relative paths same-origin", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/svc/archive/v1/" });
    await client.archive({ year: 2020, month: 2 });
    expect(calls[0]?.url).toBe("https://example.test/svc/archive/v1/2020/2.json");
    const escaped = client.buildUrl("//evil.test/x");
    expect(escaped.origin).toBe("https://example.test");
    expect(escaped.hostname).toBe("example.test");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/2016/1.json")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.archive({ year: 2016, month: 1 })).resolves.toEqual(SAMPLE);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.archive({ year: 2016, month: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid api-key" }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.archive({ year: 2016, month: 1 })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.archive({ year: 2016, month: 1 })).rejects.toThrow("Malformed JSON response");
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
      client.archive({ year: 2016, month: 1 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.archive({ year: 2016, month: 1 })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /{year}/{month}.json"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ year: 2016, month: 1, unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ year: 2016 }).success).toBe(false);
    }
  });

  test("archive_month handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "archive_month");
    if (!tool) {
      throw new Error("archive_month tool missing");
    }
    const result = await tool.handler({ year: 2016, month: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("api-key")).toBe("k");
  });

  test("archive_month rejects invalid input without calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("archive_month", { year: 2016, month: 99 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("archive_month reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("archive_month", { year: 2016, month: 1 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(SAMPLE)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-nytimes.com-archive-1.0.0-openapi");
  });
});
