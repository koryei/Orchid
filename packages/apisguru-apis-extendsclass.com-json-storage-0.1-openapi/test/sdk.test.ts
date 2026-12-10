import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /bin",
      "GET /bin/{id}",
      "PUT /bin/{id}",
      "PATCH /bin/{id}",
      "DELETE /bin/{id}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createBin posts the JSON document and returns the bin status", async () => {
    const payload = { id: "abc123", uri: "https://extendsclass.com/api/json-storage/bin/abc123", status: 0 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const created = await client.createBin({ data: { hello: "world", n: 1 } });
    expect(created).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://extendsclass.com/api/json-storage/bin");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ hello: "world", n: 1 });
  });

  test("createBin forwards the security key as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "priv", status: 0 }));
    const client = createClient({ fetch });
    await client.createBin({ data: { secret: true }, key: "s3cr3t" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("s3cr3t");
  });

  test("getBin reads a bin by id and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ a: 1, nested: { b: [true, null] } }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/json-storage/" });
    const data = await client.getBin("bin-1");
    expect(data).toEqual({ a: 1, nested: { b: [true, null] } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/json-storage/bin/bin-1");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.body).toBeNull();
  });

  test("updateBin and patchBin send PUT and PATCH payloads", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 0, data: { merged: true } }));
    const client = new OrchidClient({ fetch });
    const updated = await client.updateBin("abc", { data: { a: 1 }, key: "k1" });
    expect(updated.status).toBe(0);
    const patched = await client.patchBin("abc", { data: { b: 2 } });
    expect(patched.data).toEqual({ merged: true });
    expect(calls.map((c) => c.method)).toEqual(["PUT", "PATCH"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k1");
    expect(JSON.parse(calls[1]?.body ?? "null")).toEqual({ b: 2 });
  });

  test("deleteBin issues a DELETE request and decodes the status", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 0 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteBin("abc", { key: "k2" });
    expect(result).toEqual({ status: 0 });
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("key")).toBe("k2");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getBin("abc", { key: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down", status: 1 }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBin("abc")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down", status: 1 }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBin("abc").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down", status: 1 });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "Wrong security key", status: 1 }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBin("abc")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getBin("abc")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBin("abc", {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/bin")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getBin("abc")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("rejects path-traversal bin ids", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getBin("../admin")).rejects.toThrow("Invalid bin id");
    await expect(client.deleteBin("..")).rejects.toThrow("Invalid bin id");
    expect(calls).toHaveLength(0);
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /bin", "GET /bin/{id}", "PUT /bin/{id}", "PATCH /bin/{id}", "DELETE /bin/{id}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_json_bin handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "new-id", status: 0 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_json_bin");
    if (!tool) {
      throw new Error("create_json_bin tool missing");
    }
    const result = await tool.handler({ data: { a: [1, 2, 3] } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"new-id\",\"status\":0}");
    expect(JSON.parse(calls[0]?.body ?? "null")).toEqual({ a: [1, 2, 3] });
  });

  test("get_json_bin handler validates input and forwards the id", async () => {
    const { fetch, calls } = mockFetch(() => json({ stored: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_json_bin", { id: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("get_json_bin", { id: "abc-1" });
    expect(ok.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/json-storage/bin/abc-1");
  });

  test("patch_json_bin handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "Bin not found", status: 1 }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("patch_json_bin", { id: "missing", data: { a: 1 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("delete_json_bin handler returns the deletion status", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 0 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("delete_json_bin", { id: "abc", key: "k" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"status\":0}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
  });
});
