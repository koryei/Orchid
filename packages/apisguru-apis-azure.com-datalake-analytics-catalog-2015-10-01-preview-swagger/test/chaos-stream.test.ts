import { describe, expect, test } from "bun:test";
import { CatalogClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

/**
 * Stream-level chaos: truncated bodies, unexpected content types, oversized
 * payloads and hostile byte sequences must degrade into typed errors instead
 * of crashing the parser or leaking credentials.
 */

interface Call {
  readonly method: string;
  readonly url: string;
}

function stubFetch(response: () => Response | Promise<Response>): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      method: init?.method ?? "GET",
      url: input instanceof Request ? input.url : String(input),
    });
    return response();
  };
  return { fetch: fetchImpl, calls };
}

function client(fetch: FetchLike, extra: { timeoutMs?: number; maxRetries?: number } = {}): CatalogClient {
  return new CatalogClient({
    fetch,
    accountName: "adlacct",
    maxRetries: extra.maxRetries ?? 0,
    timeoutMs: extra.timeoutMs ?? 2000,
    baseDelayMs: 1,
  });
}

/** A body stream that errors midway, like a truncated chunked response. */
function truncatedStream(head: string): Response {
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(encoder.encode(head));
      controller.error(new Error("connection reset mid-stream"));
    },
  });
  return new Response(stream, { status: 200, headers: { "Content-Type": "application/json" } });
}

/** A fetch that never answers on its own but honours the abort signal, like the real one. */
const hangingFetch: FetchLike = (_input, init) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new Error("The operation was aborted")), { once: true });
  });

describe("chaos: truncated and hostile response bodies", () => {
  test("a stream that errors midway rejects instead of returning partial JSON", async () => {
    const { fetch } = stubFetch(() => truncatedStream('{"value":[{"databaseName":"mas'));
    const error = await client(fetch).listDatabases().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain('{"value"');
    }
  });

  test("a truncated but well-formed prefix is rejected as malformed JSON", async () => {
    const { fetch } = stubFetch(() => new Response('{"value": [', { status: 200 }));
    const error = await client(fetch).listDatabases().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("an HTML error page body is kept as text, not parsed as JSON", async () => {
    const { fetch } = stubFetch(
      () => new Response("<html><body>gateway error</body></html>", { status: 502 })
    );
    const error = await client(fetch).listDatabases().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toContain("HTTP 502");
    }
  });

  test("a JSON null body on success resolves to null, not undefined", async () => {
    const { fetch } = stubFetch(() => new Response("null", { status: 200 }));
    const result: unknown = await client(fetch).getDatabase("db1");
    expect(result).toBeNull();
  });

  test("a JSON scalar body is returned verbatim", async () => {
    const { fetch } = stubFetch(() => new Response("42", { status: 200 }));
    const result: unknown = await client(fetch).getDatabase("db1");
    expect(result).toBe(42);
  });

  test("whitespace-only bodies are treated as invalid JSON on success", async () => {
    const { fetch } = stubFetch(() => new Response("   ", { status: 200 }));
    const error = await client(fetch).listDatabases().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("an oversized body is refused before it is parsed", async () => {
    const huge = `{"value":"${"a".repeat(9 * 1024 * 1024)}"}`;
    const { fetch } = stubFetch(() => new Response(huge, { status: 200 }));
    const error = await client(fetch).listDatabases().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).toBe("Response body too large");
    }
  });

  test("a network failure is retried and then reported without the token", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new Error("ECONNRESET with Bearer leak-token");
    };
    const instance = new CatalogClient({
      fetch: fetchImpl,
      accountName: "adlacct",
      token: "leak-token",
      maxRetries: 1,
      baseDelayMs: 1,
    });
    const error = await instance.listDatabases().catch((err: unknown) => err);
    expect(calls).toBe(2);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message.includes("leak-token")).toBe(false);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("a hanging fetch is aborted by the per-attempt timeout", async () => {
    const started = Date.now();
    const error = await client(hangingFetch, { timeoutMs: 20 })
      .listDatabases()
      .catch((err: unknown) => err);
    expect(Date.now() - started).toBeLessThan(1000);
    expect(error instanceof Error).toBe(true);
  });

  test("the MCP server reports a truncated stream as a tool error", async () => {
    const { fetch } = stubFetch(() => truncatedStream('{"value":'));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("catalog_list_databases", {});
    expect(result.isError).toBe(true);
    expect((result.content[0]?.text ?? "").length).toBeGreaterThan(0);
  });

  test("MCP tool output redacts secret-bearing fields from a hostile payload", async () => {
    const payload = { secretName: "s1", password: "hunter2", token: "abc", nested: { access_token: "xyz" } };
    const { fetch } = stubFetch(() => new Response(JSON.stringify(payload), { status: 200 }));
    const server = createMcpServer(client(fetch));
    const result = await server.callTool("catalog_get_secret", { databaseName: "db1", secretName: "s1" });
    expect(result.isError).toBeUndefined();
    const text = result.content[0]?.text ?? "";
    expect(text.includes("hunter2")).toBe(false);
    expect(text.includes("abc")).toBe(false);
    expect(text.includes("xyz")).toBe(false);
  });
});
