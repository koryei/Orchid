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
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const operation = { name: "operations/video-1", done: false, metadata: { "@type": "type.googleapis.com/x" } };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1beta2/videos:annotate",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("videointelligence.videos.annotate");
  });
});

describe("OrchidClient", () => {
  test("annotateVideo posts the request body and decodes the Operation", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch });
    const result = await client.annotateVideo({
      inputUri: "gs://bucket/clip.mp4",
      features: ["LABEL_DETECTION"],
    });
    expect(result).toEqual(operation);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://videointelligence.googleapis.com/v1beta2/videos:annotate");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/clip.mp4",
      features: ["LABEL_DETECTION"],
    });
  });

  test("forwards standard Google query parameters and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.annotateVideo({ inputUri: "gs://b/o.mp4" }, { prettyPrint: false, alt: "json" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1beta2/videos:annotate");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("false");
  });

  test("per-call key and access token override client defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch, apiKey: "client-key", accessToken: "client-token" });
    await client.annotateVideo({}, { key: "call-key", accessToken: "call-token" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("call-key");
    expect(url.searchParams.get("access_token")).toBe("call-token");
  });

  test("honours a custom base URL while staying same-origin", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.annotateVideo({ inputUri: "gs://b/o.mp4" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1beta2/videos:annotate");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json(operation)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.annotateVideo()).resolves.toEqual(operation);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.annotateVideo().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.annotateVideo()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.annotateVideo()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.annotateVideo({}, {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1beta2/videos:annotate")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json(operation));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nb" } });
    await expect(client.annotateVideo()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1beta2/videos:annotate",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("videos_annotate handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(operation));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "videos_annotate");
    if (!tool) {
      throw new Error("videos_annotate tool missing");
    }
    const result = await tool.handler({
      inputUri: "gs://bucket/clip.mp4",
      features: ["SPEECH_TRANSCRIPTION"],
      videoContext: { speechTranscriptionConfig: { languageCode: "en-US" } },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(operation);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      inputUri: "gs://bucket/clip.mp4",
      features: ["SPEECH_TRANSCRIPTION"],
      videoContext: { speechTranscriptionConfig: { languageCode: "en-US" } },
    });
  });

  test("videos_annotate validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("videos_annotate", { features: ["NOT_A_FEATURE"] });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("videos_annotate", { inputUri: "gs://b/o.mp4" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-googleapis.com-videointelligence-v1beta2-openapi");
  });
});
