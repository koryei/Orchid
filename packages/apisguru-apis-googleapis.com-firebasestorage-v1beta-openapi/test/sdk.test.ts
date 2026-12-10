import { describe, expect, test } from "bun:test";
import { ApiError, FirebaseStorageClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

const BUCKET_NAME = "projects/demo-project/buckets/assets";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1beta/{bucket}:addFirebase",
      "POST /v1beta/{bucket}:removeFirebase",
      "GET /v1beta/{name}",
      "GET /v1beta/{parent}/buckets",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("firebasestorage."))).toBe(true);
  });
});

describe("FirebaseStorageClient", () => {
  test("getBucket hits the resource name path and decodes the bucket", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUCKET_NAME }));
    const client = new FirebaseStorageClient({ fetch });
    const bucket = await client.getBucket(BUCKET_NAME, { prettyPrint: true, alt: "json" });
    expect(bucket.name).toBe(BUCKET_NAME);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://firebasestorage.googleapis.com");
    expect(url.pathname).toBe(`/v1beta/${BUCKET_NAME}`);
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listBuckets forwards parent, pageSize and pageToken", async () => {
    const payload = { buckets: [{ name: BUCKET_NAME }], nextPageToken: "tok-2" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.listBuckets("projects/demo-project", { pageSize: 5, pageToken: "tok-1" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/demo-project/buckets");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok-1");
  });

  test("addFirebase posts a JSON body to the custom verb path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUCKET_NAME }));
    const client = new FirebaseStorageClient({ fetch, baseUrl: "https://example.test/" });
    const bucket = await client.addFirebase(BUCKET_NAME, {}, { key: "api-key" });
    expect(bucket.name).toBe(BUCKET_NAME);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe(`/v1beta/${BUCKET_NAME}:addFirebase`);
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe("{}");
  });

  test("removeFirebase returns the empty message and encodes path segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new FirebaseStorageClient({ fetch });
    const empty = await client.removeFirebase("projects/demo project/buckets/a&b");
    expect(empty).toEqual({});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/demo%20project/buckets/a%26b:removeFirebase");
    expect(calls[0]?.method).toBe("POST");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUCKET_NAME }));
    const client = new FirebaseStorageClient({ fetch });
    await client.getBucket(BUCKET_NAME, { callback: undefined, fields: "", prettyPrint: false });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.entries()]).toEqual([["prettyPrint", "false"]]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json({ name: BUCKET_NAME })
    );
    const client = new FirebaseStorageClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBucket(BUCKET_NAME)).resolves.toEqual({ name: BUCKET_NAME });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503, message: "down" } }, 503));
    const client = new FirebaseStorageClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getBucket(BUCKET_NAME).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503, message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 404, message: "missing" } }, 404));
    const client = new FirebaseStorageClient({ fetch, maxRetries: 3 });
    await expect(client.getBucket("projects/p/buckets/none")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new FirebaseStorageClient({ fetch, maxRetries: 0 });
    await expect(client.listBuckets("projects/p")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new FirebaseStorageClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBucket(BUCKET_NAME, {}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new FirebaseStorageClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta/x")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({ name: BUCKET_NAME }));
    const client = new FirebaseStorageClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getBucket(BUCKET_NAME)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "GET /v1beta/{name}",
      "GET /v1beta/{parent}/buckets",
      "POST /v1beta/{bucket}:addFirebase",
      "POST /v1beta/{bucket}:removeFirebase",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_bucket handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUCKET_NAME }));
    const tools = createMcpTools(new FirebaseStorageClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_bucket");
    if (!tool) {
      throw new Error("get_bucket tool missing");
    }
    const result = await tool.handler({ name: BUCKET_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ name: BUCKET_NAME }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${BUCKET_NAME}`);
  });

  test("list_buckets handler validates input and forwards pagination", async () => {
    const { fetch, calls } = mockFetch(() => json({ buckets: [] }));
    const server = createMcpServer(new FirebaseStorageClient({ fetch }));
    const invalid = await server.callTool("list_buckets", { parent: "projects/p", pageSize: "5" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("list_buckets", { parent: "projects/p", pageSize: 10, pageToken: "t1" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta/projects/p/buckets");
    expect(url.searchParams.get("pageSize")).toBe("10");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("add_firebase handler posts to the custom verb", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: BUCKET_NAME }));
    const server = createMcpServer(new FirebaseStorageClient({ fetch }));
    const result = await server.callTool("add_firebase", { bucket: BUCKET_NAME });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1beta/${BUCKET_NAME}:addFirebase`);
    expect(calls[0]?.body).toBe("{}");
  });

  test("remove_firebase handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 500, message: "boom" } }, 500));
    const server = createMcpServer(new FirebaseStorageClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("remove_firebase", { bucket: BUCKET_NAME });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new FirebaseStorageClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
