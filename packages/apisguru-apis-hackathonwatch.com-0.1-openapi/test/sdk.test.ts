import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HackathonWatchClient,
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

const sampleHackathon = {
  id: 42,
  name: "Super Hack",
  started_at: "2019-03-01T09:00:00.000Z",
  ended_at: "2019-03-03T18:00:00.000Z",
  location: "San Francisco",
  url: "http://www.hackathonwatch.com/hackathons/42",
};

const sampleList = { hackathons: [sampleHackathon], count: 1 };

const sampleDoc = {
  swagger: "1.2",
  info: { title: "HackathonWatch", version: "0.1" },
  paths: { "/hackathons/coming.json": { get: {} } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /hackathons/coming.json",
      "GET /hackathons/{id}.json",
      "GET /swagger_doc.json",
      "GET /swagger_doc/{name}.json",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "GET" && entry.operationId.length > 0)).toBe(
      true
    );
  });
});

describe("HackathonWatchClient", () => {
  test("getComingHackathons hits the coming path and forwards the page query", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const client = new HackathonWatchClient({ fetch });
    const result = await client.getComingHackathons({ page: 3 });
    expect(result.count).toBe(1);
    expect(result.hackathons?.[0]?.name).toBe("Super Hack");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("http://www.hackathonwatch.com");
    expect(url.pathname).toBe("/api/hackathons/coming.json");
    expect(url.searchParams.get("page")).toBe("3");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getComingHackathons omits an undefined page", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const client = createClient({ fetch });
    await client.getComingHackathons();
    expect(new URL(calls[0]?.url ?? "").search).toBe("");
  });

  test("getHackathon encodes the id into the detail path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleHackathon));
    const client = new HackathonWatchClient({ fetch });
    const hackathon = await client.getHackathon(42);
    expect(hackathon.id).toBe(42);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/hackathons/42.json");
  });

  test("getSwaggerDoc and getSwaggerDocByName decode description payloads", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDoc));
    const client = new HackathonWatchClient({ fetch, baseUrl: "https://example.test/v1/" });
    const doc = await client.getSwaggerDoc();
    expect(doc.swagger).toBe("1.2");
    const named = await client.getSwaggerDocByName("hackathons");
    expect(named.info?.title).toBe("HackathonWatch");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/swagger_doc.json",
      "/v1/swagger_doc/hackathons.json",
    ]);
  });

  test("buildUrl rejects path traversal and missing parameters", async () => {
    const client = new HackathonWatchClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/hackathons/{id}.json", { id: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/hackathons/{id}.json", { id: "" })).toThrow("Empty path parameter");
    expect(() => client.buildUrl("/hackathons/{id}.json", {})).toThrow("Missing required path parameter");
    await expect(client.getSwaggerDocByName("a/b")).rejects.toThrow("Unsafe path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(
      () => new HackathonWatchClient({ baseUrl: "ftp://example.test" }).buildUrl("/swagger_doc.json")
    ).toThrow("Unsupported protocol");
    const client = new HackathonWatchClient({ baseUrl: "http://example.test/api" });
    expect(client.buildUrl("/swagger_doc.json").toString()).toBe(
      "http://example.test/api/swagger_doc.json"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleList)
    );
    const client = new HackathonWatchClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getComingHackathons()).resolves.toEqual(sampleList);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new HackathonWatchClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getSwaggerDoc().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new HackathonWatchClient({ fetch, maxRetries: 3 });
    await expect(client.getHackathon(7)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new HackathonWatchClient({ fetch, maxRetries: 0 });
    await expect(client.getSwaggerDoc()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new HackathonWatchClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getSwaggerDoc({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new HackathonWatchClient({
      fetch: mockFetch(() => json(sampleDoc)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getSwaggerDoc()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("get_coming_hackathons handler executes the SDK call with the page argument", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleList));
    const tools = createMcpTools(new HackathonWatchClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_coming_hackathons");
    if (!tool) {
      throw new Error("get_coming_hackathons tool missing");
    }
    const result = await tool.handler({ page: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleList));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("page")).toBe("2");
  });

  test("get_hackathon validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new HackathonWatchClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_hackathon", { id: "abc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("get_hackathon", { id: 12 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_swagger_doc_by_name rejects unsafe names before any HTTP call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleDoc));
    const server = createMcpServer(new HackathonWatchClient({ fetch }));
    const injected = await server.callTool("get_swagger_doc_by_name", { name: "../secret" });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_swagger_doc_by_name", { name: "hackathons" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/swagger_doc/hackathons.json");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new HackathonWatchClient({ fetch: mockFetch(() => json(sampleDoc)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-hackathonwatch.com-0.1-openapi");
    expect(server.version).toBe("0.1");
  });
});
