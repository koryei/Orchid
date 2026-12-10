import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers), body });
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
      "POST /v1/create-corpus",
      "POST /v1/delete-corpus",
      "POST /v1/delete-doc",
      "POST /v1/index",
      "POST /v1/list-corpora",
      "POST /v1/query",
      "POST /v1/reset-corpus",
      "POST /v1/stream-query",
      "POST /v1/upload",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("createCorpus posts JSON with auth and customer headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ corpusId: 7, status: { code: "OK" } }));
    const client = new OrchidClient({ fetch, apiKey: "key", customerId: 42 });
    const result = await client.createCorpus({ corpus: { name: "docs" } });
    expect(result.corpusId).toBe(7);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.vectara.io/v1/create-corpus");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("x-api-key")).toBe("key");
    expect(calls[0]?.headers.get("customer-id")).toBe("42");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ corpus: { name: "docs" } });
  });

  test("listCorpora forwards paging fields and honours a per-call customer id", async () => {
    const { fetch, calls } = mockFetch(() => json({ corpus: [{ id: 1, name: "a" }], pageKey: "next" }));
    const client = createClient({ fetch, customerId: 1 });
    const result = await client.listCorpora({ numResults: 5, filter: "doc", pageKey: "abc" }, { customerId: 99 });
    expect(result.pageKey).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/list-corpora");
    expect(calls[0]?.headers.get("customer-id")).toBe("99");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ numResults: 5, filter: "doc", pageKey: "abc" });
  });

  test("indexDocument and deleteDocument hit their own paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/v1/index" ? json({ status: { code: "OK" } }) : json({})
    );
    const client = new OrchidClient({ fetch });
    await client.indexDocument({ corpusId: "3", document: { documentId: "d1" } });
    await client.deleteDocument({ corpusId: "3", documentId: "d1" });
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual(["/v1/index", "/v1/delete-doc"]);
  });

  test("query returns the batch response payload", async () => {
    const payload = {
      metrics: { queryEncodeMs: 3 },
      responseSet: [{ response: [{ text: "hello", score: 0.9 }] }],
      status: [{ code: "OK" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "token" });
    const result = await client.query({ query: [{ query: "hi", numResults: 1 }] });
    expect(result).toEqual(payload);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token");
    expect(calls[0]?.headers.get("x-api-key")).toBeNull();
  });

  test("streamQuery parses newline-delimited response frames", async () => {
    const frames = [
      { result: { response: [{ text: "a" }] } },
      { result: { response: [{ text: "b" }] } },
      { result: { status: [{ code: "OK" }] } },
    ];
    const { fetch } = mockFetch(
      () => new Response(frames.map((frame) => JSON.stringify(frame)).join("\n") + "\n", { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const collected = [];
    for await (const frame of client.streamQuery({ query: [{ query: "hi" }] })) {
      collected.push(frame);
    }
    expect(collected).toHaveLength(3);
    expect(collected[0]?.result?.response?.[0]?.text).toBe("a");
    expect(collected[2]?.result?.status?.[0]?.code).toBe("OK");
  });

  test("uploadFile builds a multipart body with c, o and d query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: { quotaConsumed: { numChars: "12" } } }));
    const client = new OrchidClient({ fetch });
    const result = await client.uploadFile({
      customerId: 10,
      corpusId: 20,
      file: new Blob(["file-bytes"]),
      fileName: "notes.txt",
      docMetadata: "{\"k\":1}",
      extractDocument: true,
    });
    expect(result.response?.quotaConsumed?.numChars).toBe("12");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("c")).toBe("10");
    expect(url.searchParams.get("o")).toBe("20");
    expect(url.searchParams.get("d")).toBe("true");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ corpus: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCorpora()).resolves.toEqual({ corpus: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.query({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.deleteCorpus({ corpusId: 1 })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listCorpora()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listCorpora({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and off-origin base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/query")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ baseUrl: "https://example.test/api" });
    const url = client.buildUrl("/v1/query", { a: 1, b: null, c: "x" });
    expect(url.toString()).toBe("https://example.test/api/v1/query?a=1&c=x");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const toolKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(toolKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("operationIds of the MCP catalogue match the SDK manifest", () => {
    const toolIds = MCP_TOOLS.map((tool) => tool.operationId).sort();
    const sdkIds = SDK_ENDPOINTS.map((endpoint) => endpoint.operationId).sort();
    expect(toolIds).toEqual(sdkIds);
  });

  test("list_corpora handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ corpus: [{ id: 1, name: "docs" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_corpora");
    if (!tool) {
      throw new Error("list_corpora tool missing");
    }
    const result = await tool.handler({ numResults: 1 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ corpus: [{ id: 1, name: "docs" }] });
  });

  test("query handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query", { query: [{ numResults: "many" }] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query", { query: [{ query: "hi" }] });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("stream_query handler collects all streamed frames", async () => {
    const { fetch } = mockFetch(
      () => new Response(`${JSON.stringify({ result: { response: [{ text: "x" }] } })}\n`, { status: 200 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("stream_query", { query: [{ query: "x" }] });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "[]")).toHaveLength(1);
  });

  test("upload_file handler sends multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: { status: {} } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("upload_file", {
      customerId: 1,
      corpusId: 2,
      fileContent: "hello",
      fileName: "hello.txt",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("o")).toBe("2");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
