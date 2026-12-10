import { describe, expect, test } from "bun:test";
import {
  ApiError,
  HashlookupClient,
  SDK_ENDPOINTS,
  createClient,
  normalizeHash,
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

const SHA1 = "a".repeat(40);
const MD5 = "b".repeat(32);
const SHA256 = "c".repeat(64);

const sampleEntry = {
  FileName: "libz.so",
  "SHA-1": SHA1,
  MD5,
  KnownMalicious: "0",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /bulk/md5",
      "POST /bulk/sha1",
      "GET /children/{sha1}/{count}/{cursor}",
      "GET /info",
      "GET /lookup/md5/{md5}",
      "GET /lookup/sha1/{sha1}",
      "GET /lookup/sha256/{sha256}",
      "GET /parents/{sha1}/{count}/{cursor}",
      "GET /session/create/{name}",
      "GET /session/get/{name}",
      "GET /stats/top",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });

  test("normalizeHash rejects wrong length and non hex input", () => {
    expect(normalizeHash(SHA1.toUpperCase(), "sha1")).toBe(SHA1);
    expect(() => normalizeHash("zz", "md5")).toThrow("MD5 value incorrect");
    expect(() => normalizeHash("g".repeat(40), "sha1")).toThrow("SHA1 value incorrect");
  });
});

describe("HashlookupClient", () => {
  test("info hits /info and sends json headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ db_size: 42, version: "1.2" }));
    const client = new HashlookupClient({ fetch });
    const info = await client.info();
    expect(info.db_size).toBe(42);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://hashlookup.circl.lu/info");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("lookup endpoints address the hash path and forward the session header", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleEntry));
    const client = new HashlookupClient({ fetch, session: "ctx-1" });
    await client.lookupMd5(MD5);
    await client.lookupSha1(SHA1);
    await client.lookupSha256(SHA256);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/lookup/md5/${MD5}`,
      `/lookup/sha1/${SHA1}`,
      `/lookup/sha256/${SHA256}`,
    ]);
    expect(calls[0]?.headers.get("hashlookup_session")).toBe("ctx-1");
    await expect(client.lookupSha1("nope")).rejects.toThrow("SHA1 value incorrect");
  });

  test("children and parents encode count and cursor", async () => {
    const { fetch, calls } = mockFetch(() => json({ children: [] }));
    const client = new HashlookupClient({ fetch });
    await client.children(SHA1, 100, 0);
    await client.parents(SHA1, 10, "20");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      `/children/${SHA1}/100/0`,
      `/parents/${SHA1}/10/20`,
    ]);
    await expect(client.children(SHA1, -1, 0)).rejects.toThrow("non-negative integer");
    await expect(client.parents(SHA1, 1, "abc")).rejects.toThrow("numeric offset");
  });

  test("bulk searches post the normalized hashes array", async () => {
    const { fetch, calls } = mockFetch(() => json({ [MD5]: sampleEntry }));
    const client = createClient({ fetch });
    const result = await client.bulkMd5({ hashes: [MD5.toUpperCase()] });
    expect(result[MD5]).toEqual(sampleEntry);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ hashes: [MD5] });
    await expect(client.bulkSha1({ hashes: [] })).rejects.toThrow("at least one hash");
    await expect(client.bulkSha1({ hashes: [MD5] })).rejects.toThrow("SHA1 value incorrect");
  });

  test("session endpoints validate the name", async () => {
    const { fetch, calls } = mockFetch(() => json({ session: "ctx-1" }));
    const client = new HashlookupClient({ fetch });
    await client.sessionCreate("ctx-1");
    await client.sessionMatches("ctx-1");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/session/create/ctx-1",
      "/session/get/ctx-1",
    ]);
    await expect(client.sessionCreate("bad name")).rejects.toThrow("Invalid session name");
  });

  test("statsTop decodes the payload", async () => {
    const { fetch } = mockFetch(() => json([{ value: SHA1, count: 12 }]));
    const client = new HashlookupClient({ fetch });
    const top = await client.statsTop();
    expect(Array.isArray(top)).toBe(true);
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new HashlookupClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.lookupSha1("../secret")).rejects.toThrow("SHA1 value incorrect");
    expect(() => client.buildUrl("/children/{sha1}/{count}/{cursor}", { sha1: SHA1 })).toThrow(
      "Missing required path parameter"
    );
    expect(() => client.buildUrl("/children/{sha1}", { sha1: "..%2f" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("rejects unsupported protocols and normalizes the base path", () => {
    expect(() => new HashlookupClient({ baseUrl: "ftp://example.test" }).buildUrl("/info")).toThrow(
      "Unsupported protocol"
    );
    const client = new HashlookupClient({ baseUrl: "https://example.test/api/" });
    expect(client.buildUrl("/info").toString()).toBe("https://example.test/api/info");
    expect(client.buildUrl("/stats/top", {}, { limit: 5, empty: "" }).toString()).toBe(
      "https://example.test/api/stats/top?limit=5"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new HashlookupClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.info()).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new HashlookupClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.info().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "not found" }, 404));
    const client = new HashlookupClient({ fetch, maxRetries: 3 });
    await expect(client.lookupSha1(SHA1)).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new HashlookupClient({ fetch, maxRetries: 0 });
    await expect(client.info()).rejects.toThrow("Malformed JSON response");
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
    const client = new HashlookupClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.info({ signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new HashlookupClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.info()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("lookup_sha1 handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleEntry));
    const tools = createMcpTools(new HashlookupClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "lookup_sha1");
    if (!tool) {
      throw new Error("lookup_sha1 tool missing");
    }
    const result = await tool.handler({ sha1: SHA1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").FileName).toBe("libz.so");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/lookup/sha1/${SHA1}`);
  });

  test("info validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 500));
    const server = createMcpServer(new HashlookupClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("info", { extra: 1 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("info", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("bulk_md5 and children handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.startsWith("/bulk") ? json({ count: 1 }) : json({ children: [SHA1] })
    );
    const server = createMcpServer(new HashlookupClient({ fetch }));
    const bulk = await server.callTool("bulk_md5", { hashes: [MD5] });
    expect(bulk.isError).toBeUndefined();
    expect(JSON.parse(bulk.content[0]?.text ?? "{}").count).toBe(1);
    const children = await server.callTool("children", { sha1: SHA1, count: 5, cursor: 0 });
    expect(children.content[0]?.text).toBe(`{"children":["${SHA1}"]}`);
    expect(calls.map((call) => call.method)).toEqual(["POST", "GET"]);
    const empty = await server.callTool("bulk_md5", { hashes: [] });
    expect(empty.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new HashlookupClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-circl.lu-hashlookup-1.2-openapi");
    expect(server.version).toBe("1.2");
  });
});
