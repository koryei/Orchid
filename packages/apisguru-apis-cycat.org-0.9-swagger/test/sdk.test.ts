import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CycatClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type Json,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const UUID = "11111111-2222-3333-4444-555555555555";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI path and method exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /child/{uuid}",
      "GET /generate/uuid",
      "GET /info",
      "GET /list/project/{start}/{end}",
      "GET /list/publisher/{start}/{end}",
      "GET /lookup/{uuid}",
      "GET /namespace/finduuid/{namespace}/{namespaceid}",
      "GET /namespace/getall",
      "GET /namespace/getid/{namespace}",
      "GET /parent/{uuid}",
      "POST /propose",
      "GET /relationships/expanded/{uuid}",
      "GET /relationships/{uuid}",
      "GET /search/{searchquery}",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("CycatClient", () => {
  test("getInfo hits /info and decodes the status document", async () => {
    const payload = { status: "OK", version: "0.9", statistics: { projects: 42, publishers: 7 } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new CycatClient({ fetch });
    const info = await client.getInfo();
    expect(info.status).toBe("OK");
    expect(info.statistics?.projects).toBe(42);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.cycat.org/info");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("namespace helpers cover getall, getid and finduuid paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/namespace/getall" ? json(["cpe", "github"]) : json({ data: [UUID] })
    );
    const client = createClient({ fetch });
    const all = await client.namespaceGetAll();
    expect(all).toEqual(["cpe", "github"]);
    const ids = await client.namespaceGetId("cpe");
    expect(ids).toEqual({ data: [UUID] });
    const found = await client.namespaceFindUuid("cpe", "cpe:2.3:a:vendor:product");
    expect(found).toEqual({ data: [UUID] });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/namespace/getall",
      "/namespace/getid/cpe",
      "/namespace/finduuid/cpe/cpe%3A2.3%3Aa%3Avendor%3Aproduct",
    ]);
  });

  test("uuid-scoped methods encode the uuid into every path", async () => {
    const { fetch, calls } = mockFetch(() => json({ uuid: UUID }));
    const client = new CycatClient({ fetch });
    await client.getChild(UUID);
    await client.getParent(UUID);
    await client.lookup(UUID);
    await client.relationships(UUID);
    await client.relationshipsExpanded(UUID);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/child/${UUID}`,
      `/parent/${UUID}`,
      `/lookup/${UUID}`,
      `/relationships/${UUID}`,
      `/relationships/expanded/${UUID}`,
    ]);
  });

  test("listProjects, listPublishers and search build pagination and query segments", async () => {
    const { fetch, calls } = mockFetch(() => json(["a", "b"]));
    const client = new CycatClient({ fetch });
    await client.listProjects(0, 25);
    await client.listPublishers(25, 50);
    await client.search("apache log4j");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/list/project/0/25",
      "/list/publisher/25/50",
      "/search/apache%20log4j",
    ]);
  });

  test("generateUuid returns the plain-text UUID payload", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(UUID, { status: 200, headers: { "Content-Type": "text/plain" } })
    );
    const client = new CycatClient({ fetch });
    await expect(client.generateUuid()).resolves.toBe(UUID);
    expect(calls[0]?.url).toBe("https://api.cycat.org/generate/uuid");
  });

  test("propose posts a JSON body with the content type header", async () => {
    const proposal: Json = { name: "Acme", url: "https://acme.test" };
    const { fetch, calls } = mockFetch(() => json({ status: "proposed" }));
    const client = new CycatClient({ fetch });
    const result = await client.propose(proposal);
    expect(result).toEqual({ status: "proposed" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.cycat.org/propose");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual(proposal);
  });

  test("rejects path traversal, CRLF and missing path parameters", async () => {
    const client = new CycatClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.lookup("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.lookup("a%2Fb")).rejects.toThrow("Unsafe path parameter");
    await expect(client.lookup("bad\r\nuuid")).rejects.toThrow("CRLF");
    expect(() => client.buildUrl("/parent/{uuid}", {})).toThrow("Missing required path parameter");
  });

  test("rejects unsupported protocols and foreign origins", () => {
    expect(() => new CycatClient({ baseUrl: "ftp://example.test" }).buildUrl("/info")).toThrow(
      "Unsupported protocol"
    );
    const client = new CycatClient({ baseUrl: "https://example.test/api" });
    expect(client.buildUrl("/info").toString()).toBe("https://example.test/api/info");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(["cpe"])
    );
    const client = new CycatClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.namespaceGetAll()).resolves.toEqual(["cpe"]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new CycatClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getInfo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "missing" }, 404));
    const client = new CycatClient({ fetch, maxRetries: 3 });
    await expect(client.lookup(UUID)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new CycatClient({ fetch, maxRetries: 0 });
    await expect(client.getInfo()).rejects.toThrow("Malformed JSON response");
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
    const client = new CycatClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.getInfo({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new CycatClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.namespaceGetAll()).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("get_namespacegetall handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(["cpe", "github"]));
    const tools = createMcpTools(new CycatClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_namespacegetall");
    if (!tool) {
      throw new Error("get_namespacegetall tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[\"cpe\",\"github\"]");
  });

  test("get_lookup validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new CycatClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_lookup", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const injected = await server.callTool("get_lookup", { uuid: "../secret" });
    expect(injected.isError).toBe(true);
    const failure = await server.callTool("get_lookup", { uuid: UUID });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("post_propose forwards the validated body to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "proposed" }));
    const server = createMcpServer(new CycatClient({ fetch }));
    const ok = await server.callTool("post_propose", { body: { name: "Acme" } });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ name: "Acme" });
    const bad = await server.callTool("post_propose", { body: { nested: [1, "two", null] } });
    expect(bad.isError).toBeUndefined();
    const missing = await server.callTool("post_propose", {});
    expect(missing.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new CycatClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-cycat.org-0.9-swagger");
    expect(server.version).toBe("0.9");
  });
});
