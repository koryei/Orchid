import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type KeyListResult,
  type KeyValue,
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

const KEY_LIST: KeyListResult = { items: [{ name: "MaxRequests" }, { name: "RequestTimeout" }] };

const KV: KeyValue = {
  etag: "7XpB48ET4VAlB9068ft6fKMyA3m",
  key: "Message",
  last_modified: "2019-08-27T16:52:32+00:00",
  locked: false,
  tags: {},
  value: "Hello World!",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /keys",
      "HEAD /keys",
      "GET /kv",
      "HEAD /kv",
      "DELETE /kv/{key}",
      "GET /kv/{key}",
      "HEAD /kv/{key}",
      "PUT /kv/{key}",
      "GET /labels",
      "HEAD /labels",
      "DELETE /locks/{key}",
      "PUT /locks/{key}",
      "GET /revisions",
      "HEAD /revisions",
    ]);
    expect(SDK_ENDPOINTS.every((endpoint) => endpoint.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getKeys sends filters, api-version and Sync-Token", async () => {
    const { fetch, calls } = mockFetch(() => json(KEY_LIST));
    const client = new OrchidClient({ fetch, accessToken: "token-value" });
    const result = await client.getKeys({ name: "Max*", after: "cursor", syncToken: "sync-token" });
    expect(result).toEqual(KEY_LIST);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/keys");
    expect(url.searchParams.get("name")).toBe("Max*");
    expect(url.searchParams.get("After")).toBe("cursor");
    expect(url.searchParams.get("api-version")).toBe("1.0");
    expect(calls[0]?.headers.get("Sync-Token")).toBe("sync-token");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("checkKeys issues HEAD and returns status with headers", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(null, { status: 200, headers: { "Sync-Token": "abc" } })
    );
    const client = createClient({ fetch });
    const result = await client.checkKeys();
    expect(calls[0]?.method).toBe("HEAD");
    expect(result.status).toBe(200);
    expect(result.headers["sync-token"]).toBe("abc");
  });

  test("getKeyValues serialises $Select as a comma separated query", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [KV] }));
    const client = new OrchidClient({ fetch });
    await client.getKeyValues({ key: "Message", label: "prod", select: ["key", "value"] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/kv");
    expect(url.searchParams.get("key")).toBe("Message");
    expect(url.searchParams.get("label")).toBe("prod");
    expect(url.searchParams.get("$Select")).toBe("key,value");
  });

  test("getKeyValue encodes the key path segment and sends If-None-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(KV));
    const client = new OrchidClient({ fetch });
    const result = await client.getKeyValue({ key: "my key/slash", ifNoneMatch: "etag-1" });
    expect(result).toEqual(KV);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/kv/my%20key%2Fslash");
    expect(calls[0]?.headers.get("If-None-Match")).toBe("etag-1");
  });

  test("putKeyValue issues PUT with a JSON body and If-Match", async () => {
    const { fetch, calls } = mockFetch(() => json(KV));
    const client = new OrchidClient({ fetch });
    const result = await client.putKeyValue({
      key: "Message",
      ifMatch: "etag-1",
      body: { key: "Message", value: "Hello World!" },
    });
    expect(result.value).toBe("Hello World!");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("If-Match")).toBe("etag-1");
  });

  test("deleteKeyValue tolerates an empty 204 body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    const result = await client.deleteKeyValue({ key: "Message" });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("lock operations use the /locks/{key} path", async () => {
    const locked: KeyValue = { ...KV, locked: true };
    const { fetch, calls } = mockFetch(() => json(locked));
    const client = new OrchidClient({ fetch });
    const lockedResult = await client.putLock({ key: "Message" });
    const unlockedResult = await client.deleteLock({ key: "Message", label: "prod" });
    expect(lockedResult.locked).toBe(true);
    expect(unlockedResult.locked).toBe(true);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/locks/Message");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("label")).toBe("prod");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ title: "slow down" }, 429, { "Retry-After": "0" }) : json(KEY_LIST)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getKeys()).resolves.toEqual(KEY_LIST);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 503, title: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getLabels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: 503, title: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-retryable 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: 404, title: "missing" }, 404));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getRevisions()).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getKeys()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/keys")).toThrow("Unsupported protocol");
    expect(() => client.getKeyValue({ key: "" })).toThrow("Missing required path parameter");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(KEY_LIST));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getKeys({ syncToken: "a\r\nX-Evil: 1" })).rejects.toThrow("Invalid CRLF sequence");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getKeys({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toHaveLength(14);
    expect(keys).toContain("GET /kv/{key}");
    expect(keys).toContain("PUT /locks/{key}");
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_keys handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(KEY_LIST));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_keys");
    if (!tool) {
      throw new Error("get_keys tool missing");
    }
    const result = await tool.handler({ name: "Max*" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(KEY_LIST));
  });

  test("get_key_value validates input and reports HTTP failures", async () => {
    const { fetch } = mockFetch(() => json({ status: 401, title: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_key_value", {});
    expect(invalid.isError).toBe(true);
    expect(invalid.content[0]?.text).toContain("Invalid input");
    const failure = await server.callTool("get_key_value", { key: "Message" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("check_key_values returns status and headers, unknown tools error", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200, headers: { ETag: "abc" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const ok = await server.callTool("check_key_values", { key: "Message" });
    expect(ok.isError).toBeUndefined();
    const parsed = JSON.parse(ok.content[0]?.text ?? "{}") as { status: number; headers: Record<string, string> };
    expect(parsed.status).toBe(200);
    expect(parsed.headers["etag"]).toBe("abc");
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(14);
  });

  test("delete_key_value handler deletes and serialises the empty result", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "delete_key_value");
    if (!tool) {
      throw new Error("delete_key_value tool missing");
    }
    const result = await tool.handler({ key: "Message" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(calls[0]?.method).toBe("DELETE");
  });
});
