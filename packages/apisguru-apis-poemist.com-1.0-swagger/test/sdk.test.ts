import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  toPoemList,
  type FetchLike,
  type RequestOptions,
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
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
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

const POEMS = [
  { title: "The Road Not Taken", author: "Robert Frost", poem: "Two roads diverged in a yellow wood" },
  { title: "Hope", author: "Emily Dickinson", poem: "Hope is the thing with feathers" },
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["GET /randompoems"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("randompoems");
  });
});

describe("OrchidClient", () => {
  test("randomPoems hits /randompoems with a JSON Accept header", async () => {
    const { fetch, calls } = mockFetch(() => json(POEMS));
    const client = new OrchidClient({ fetch });
    const result = await client.randomPoems();
    expect(result).toEqual(POEMS);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.poemist.com/api/v1/randompoems");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listRandomPoems normalises a wrapped payload", async () => {
    const { fetch } = mockFetch(() => json({ poems: POEMS }));
    const client = createClient({ fetch });
    await expect(client.listRandomPoems()).resolves.toEqual(POEMS);
  });

  test("toPoemList flattens arrays and wrapped responses", () => {
    expect(toPoemList(POEMS)).toHaveLength(2);
    expect(toPoemList({ poems: POEMS })).toHaveLength(2);
    expect(toPoemList({})).toHaveLength(0);
  });

  test("honours a custom base URL and merges extra headers", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      baseUrl: "https://example.test/api/v1/",
      headers: { "X-Team": "orchid" },
    });
    await client.randomPoems();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/randompoems");
    expect(calls[0]?.headers.get("X-Team")).toBe("orchid");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(POEMS)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.randomPoems()).resolves.toEqual(POEMS);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.randomPoems().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.randomPoems()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.randomPoems()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const options: RequestOptions = { signal: controller.signal };
    await expect(client.randomPoems(options)).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/randompoems")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(POEMS));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nX-Injected: 1" } });
    await expect(client.randomPoems()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["GET /randompoems"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({}).success).toBe(true);
    }
  });

  test("random_poems handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(POEMS));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "random_poems");
    if (!tool) {
      throw new Error("random_poems tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toEqual(POEMS);
  });

  test("server reports HTTP failures and unknown tools as error results", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("random_poems", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });

  test("server validates tool input before calling the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json(POEMS));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("random_poems", { signal: 42 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const valid = await server.callTool("random_poems", {});
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
  });
});
