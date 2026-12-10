import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { SDK_ENDPOINTS, TextToSpeechApiError, TextToSpeechClient, buildUrl, encodeResourceName } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number } = {}
): TextToSpeechClient {
  return new TextToSpeechClient({
    baseUrl: "https://texttospeech.googleapis.com",
    token: "test-token",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

describe("TextToSpeechClient", () => {
  test("synthesizeSpeech posts a JSON body to the text:synthesize custom verb", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { audioContent: "UklGRg==", audioConfig: { audioEncoding: "MP3" } })
    );
    const client = makeClient(fetch);
    const result = await client.synthesizeSpeech({
      input: { text: "Hello Orchid" },
      voice: { languageCode: "en-US", name: "en-US-Standard-A" },
      audioConfig: { audioEncoding: "MP3", speakingRate: 1.1 },
    });
    expect(result.audioContent).toBe("UklGRg==");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://texttospeech.googleapis.com/v1beta1/text:synthesize");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer test-token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({
      input: { text: "Hello Orchid" },
      voice: { languageCode: "en-US", name: "en-US-Standard-A" },
      audioConfig: { audioEncoding: "MP3", speakingRate: 1.1 },
    });
  });

  test("listVoices issues a GET and forwards the languageCode query parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { voices: [{ name: "en-US-Standard-A", languageCodes: ["en-US"], ssmlGender: "FEMALE" }] })
    );
    const client = makeClient(fetch);
    const result = await client.listVoices({ languageCode: "en-US", prettyPrint: true });
    expect(result.voices).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(
      "https://texttospeech.googleapis.com/v1beta1/voices?languageCode=en-US&prettyPrint=true"
    );
    expect(calls[0]?.body).toBeUndefined();
  });

  test("getOperation interpolates a multi-segment resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/locations/l/operations/o", done: true }));
    const client = makeClient(fetch);
    const op = await client.getOperation("projects/p/locations/l/operations/o");
    expect(op.done).toBe(true);
    expect(calls[0]?.url).toBe(
      "https://texttospeech.googleapis.com/v1beta1/projects/p/locations/l/operations/o"
    );
  });

  test("listOperations forwards filter, pageSize and pageToken", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [{ name: "op-1" }], nextPageToken: "t2" }));
    const client = makeClient(fetch);
    const result = await client.listOperations("projects/p/locations/l", {
      filter: "done=true",
      pageSize: 5,
      pageToken: "t1",
    });
    expect(result.nextPageToken).toBe("t2");
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/p/locations/l/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("t1");
  });

  test("synthesizeLongAudio posts to the parent custom verb and returns an Operation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "projects/p/locations/l/operations/1", done: false }));
    const client = makeClient(fetch);
    const op = await client.synthesizeLongAudio("projects/p/locations/l", {
      input: { text: "long text" },
      outputGcsUri: "gs://bucket/out.wav",
      audioConfig: { audioEncoding: "LINEAR16" },
    });
    expect(op.done).toBe(false);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://texttospeech.googleapis.com/v1beta1/projects/p/locations/l:synthesizeLongAudio");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { message: "unavailable" } }) : jsonResponse(200, { voices: [] })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.listVoices();
    expect(result.voices).toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { message: "rate limited" } }, { "Retry-After": "0" })
        : jsonResponse(200, { name: "op-1", done: true })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const op = await client.getOperation("projects/p/locations/l/operations/op-1");
    expect(op.name).toBe("op-1");
    expect(calls).toHaveLength(2);
  });

  test("surfaces a TextToSpeechApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() =>
      jsonResponse(404, { error: { code: 404, message: "Operation not found", status: "NOT_FOUND" } })
    );
    const client = makeClient(fetch);
    const err = await client.getOperation("projects/p/locations/l/operations/missing").catch((caught: unknown) => caught);
    expect(err instanceof TextToSpeechApiError).toBe(true);
    const apiError = err as TextToSpeechApiError;
    expect(apiError.status).toBe(404);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Operation not found");
  });

  test("refreshes the bearer token through getToken for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { voices: [] }));
    let counter = 0;
    const client = new TextToSpeechClient({
      fetch,
      maxRetries: 0,
      getToken: () => {
        counter += 1;
        return `token-${counter}`;
      },
    });
    await client.listVoices();
    await client.listVoices();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new TextToSpeechClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.listVoices()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("encodes each resource-name segment and appends query parameters", () => {
    const url = buildUrl(
      "https://texttospeech.googleapis.com",
      "/v1beta1/{name}/operations",
      { name: "projects/my project/locations/l" },
      { pageSize: 10, filter: undefined }
    );
    expect(url).toBe("https://texttospeech.googleapis.com/v1beta1/projects/my%20project/locations/l/operations?pageSize=10");
  });

  test("rejects path traversal segments", () => {
    expect(() => buildUrl("https://texttospeech.googleapis.com", "/v1beta1/{name}", { name: "projects/../admin" })).toThrow();
  });

  test("rejects empty segments and empty names", () => {
    expect(() => buildUrl("https://texttospeech.googleapis.com", "/v1beta1/{name}", { name: "projects//locations" })).toThrow();
    expect(() => buildUrl("https://texttospeech.googleapis.com", "/v1beta1/{name}", { name: "" })).toThrow();
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/v1beta1/voices")).toThrow();
  });

  test("rejects missing path parameters", () => {
    expect(() => buildUrl("https://texttospeech.googleapis.com", "/v1beta1/{name}/operations")).toThrow(
      "Missing required path parameter: name"
    );
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://texttospeech.googleapis.com", "/v1beta1/voices", undefined, { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });

  test("encodeResourceName rejects CR/LF inside a segment", () => {
    expect(() => encodeResourceName("projects/p\r\nX: 1")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema and handler", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("list_voices handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { voices: [{ name: "en-GB-Standard-B" }] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("list_voices", { languageCode: "en-GB" }, client);
    expect(result).toEqual({ voices: [{ name: "en-GB-Standard-B" }] });
    expect(calls[0]?.url).toBe("https://texttospeech.googleapis.com/v1beta1/voices?languageCode=en-GB");
  });

  test("synthesize_speech handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { audioContent: "AAAA" }));
    const client = makeClient(fetch);
    const body = { input: { ssml: "<speak>Hi</speak>" }, audioConfig: { audioEncoding: "OGG_OPUS" } };
    const result = await callMcpTool("synthesize_speech", { body }, client);
    expect(result).toEqual({ audioContent: "AAAA" });
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(String(calls[0]?.body))).toEqual(body);
  });

  test("get_operation handler interpolates the resource name", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "op-1", done: true }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_operation", { name: "projects/p/locations/l/operations/op-1" }, client);
    expect(result).toEqual({ name: "op-1", done: true });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://texttospeech.googleapis.com/v1beta1/projects/p/locations/l/operations/op-1");
  });

  test("list_operations handler forwards paging parameters", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { operations: [] }));
    const client = makeClient(fetch);
    await callMcpTool("list_operations", { name: "projects/p", pageSize: 3, filter: "done=false" }, client);
    const url = new URL(String(calls[0]?.url));
    expect(url.pathname).toBe("/v1beta1/projects/p/operations");
    expect(url.searchParams.get("pageSize")).toBe("3");
    expect(url.searchParams.get("filter")).toBe("done=false");
  });

  test("synthesize_long_audio handler posts to the parent custom verb", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { name: "op-2", done: false }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "synthesize_long_audio",
      { parent: "projects/p/locations/l", body: { outputGcsUri: "gs://b/o.wav", input: { text: "hi" } } },
      client
    );
    expect(result).toEqual({ name: "op-2", done: false });
    expect(calls[0]?.url).toBe("https://texttospeech.googleapis.com/v1beta1/projects/p/locations/l:synthesizeLongAudio");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("get_operation");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/../admin" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "projects/p" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PATCH", "DELETE", "PUT"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-googleapis.com-texttospeech-v1beta1-openapi", "test"))).toBe(
      true
    );
  });
});
