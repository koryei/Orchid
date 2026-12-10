import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OpenAIClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: RequestInit["body"];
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
      body: init?.body,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(28);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("POST /chat/completions");
    expect(keys).toContain("DELETE /models/{model}");
    expect(keys).toContain("GET /files/{file_id}/content");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OpenAIClient", () => {
  test("createChatCompletion posts JSON with bearer auth to /chat/completions", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "chatcmpl-123", object: "chat.completion", choices: [] })
    );
    const client = new OpenAIClient({ fetch, apiKey: "sk-test", organization: "org-1" });
    const result = await client.createChatCompletion({
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: "Hello!" }],
    });
    expect(result.id).toBe("chatcmpl-123");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.openai.com/v1/chat/completions");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer sk-test");
    expect(calls[0]?.headers.get("OpenAI-Organization")).toBe("org-1");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      model: "gpt-3.5-turbo",
      messages: [{ role: "user", content: "Hello!" }],
    });
  });

  test("listModels and retrieveEngine use GET without a body", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/engines/davinci")
        ? json({ id: "davinci", object: "engine", owner: "openai", ready: true })
        : json({ object: "list", data: [{ id: "text-davinci-001", object: "model" }] })
    );
    const client = createClient({ fetch });
    const models = await client.listModels();
    expect(models.data).toHaveLength(1);
    const engine = await client.retrieveEngine("davinci");
    expect(engine.owner).toBe("openai");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/models",
      "GET /v1/engines/davinci",
    ]);
    expect(calls[0]?.body).toBeUndefined();
  });

  test("file operations resolve path params and query strings", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith("/content")) {
        return new Response("{\"prompt\":\"a\"}\n", { status: 200 });
      }
      if (url.pathname.endsWith("/events")) {
        return json({ object: "list", data: [{ object: "fine-tune-event" }] });
      }
      return json({ id: "file-abc", object: "file", bytes: 175, created_at: 1, filename: "a.jsonl", purpose: "search" });
    });
    const client = new OpenAIClient({ fetch, baseUrl: "https://example.test/v1/" });

    const file = await client.retrieveFile("file-abc");
    expect(file.filename).toBe("a.jsonl");

    const content = await client.downloadFile("file-abc");
    expect(content).toBe("{\"prompt\":\"a\"}\n");

    const events = await client.listFineTuneEvents("ft-123", true);
    expect(events.object).toBe("list");

    await client.deleteFile("file-abc");

    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/files/file-abc",
      "GET /v1/files/file-abc/content",
      "GET /v1/fine-tunes/ft-123/events",
      "DELETE /v1/files/file-abc",
    ]);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("stream")).toBe("true");
  });

  test("multipart endpoints send FormData bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ text: "hello world" }));
    const client = new OpenAIClient({ fetch });
    const result = await client.createTranscription({ file: "audio.mp3", model: "whisper-1" });
    expect(result.text).toBe("hello world");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("model")).toBe("whisper-1");
    expect(form.get("file")).toBe("audio.mp3");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("rejects path traversal, missing params and non-http protocols", async () => {
    const client = new OpenAIClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/files/{file_id}", { file_id: "../secret" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/models/{model}", {})).toThrow("Missing required path parameter");
    expect(() => new OpenAIClient({ baseUrl: "ftp://example.test" }).buildUrl("/models")).toThrow(
      "Unsupported protocol"
    );
    expect(client.buildUrl("/models/{model}", { model: "curie:ft-acmeco" }).pathname).toBe(
      "/v1/models/curie%3Aft-acmeco"
    );
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ object: "list", data: [] })
    );
    const client = new OpenAIClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.listModels();
    expect(result.data).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OpenAIClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listModels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx and rejects malformed JSON", async () => {
    const notFound = mockFetch(() => json({ error: { message: "missing" } }, 404));
    await expect(
      new OpenAIClient({ fetch: notFound.fetch, maxRetries: 3 }).retrieveModel("nope")
    ).rejects.toThrow("HTTP 404");
    expect(notFound.calls).toHaveLength(1);

    const broken = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(
      new OpenAIClient({ fetch: broken.fetch, maxRetries: 0 }).listModels()
    ).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection and forwards abort signals", async () => {
    const injected = new OpenAIClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listModels()).rejects.toThrow("Invalid CRLF sequence in header value");

    const controller = new AbortController();
    const aborting: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OpenAIClient({ fetch: aborting, maxRetries: 0 });
    await expect(client.listModels({ signal: controller.signal })).rejects.toThrow("aborted");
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

  test("list_models handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ object: "list", data: [{ id: "curie" }] }));
    const tools = createMcpTools(new OpenAIClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_models");
    if (!tool) {
      throw new Error("list_models tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"object\":\"list\",\"data\":[{\"id\":\"curie\"}]}");
  });

  test("retrieve_model validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "nope" } }, 401));
    const server = createMcpServer(new OpenAIClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("retrieve_model", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const unsafe = await server.callTool("retrieve_model", { model: "../secret" });
    expect(unsafe.isError).toBe(true);
    const failure = await server.callTool("retrieve_model", { model: "text-davinci-001" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools error and listTools covers all endpoints", async () => {
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OpenAIClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-openai.com-1.2.0-openapi");
    expect(server.version).toBe("1.2.0");
  });
});
