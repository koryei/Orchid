import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TextToSpeechClient,
  createClient,
  expandPath,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /v1/text:synthesize",
      "GET /v1/voices",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "GET /v1/{name}/operations",
      "POST /v1/{name}:cancel",
      "POST /v1/{parent}:synthesizeLongAudio",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(
      SDK_ENDPOINTS.length
    );
  });

  test("expandPath encodes segments and rejects traversal", () => {
    expect(expandPath("/v1/{name}", { name: "projects/p/locations/l/operations/o" })).toBe(
      "/v1/projects/p/locations/l/operations/o"
    );
    expect(expandPath("/v1/{name}", { name: "a b/c" })).toBe("/v1/a%20b/c");
    expect(() => expandPath("/v1/{name}", {})).toThrow("Missing path parameter");
    expect(() => expandPath("/v1/{name}", { name: "../secrets" })).toThrow("Path traversal");
  });
});

describe("TextToSpeechClient", () => {
  test("listVoices hits /v1/voices with the language filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ voices: [{ name: "en-US-Standard-A" }] }));
    const client = new TextToSpeechClient({ fetch, apiKey: "k-1" });
    const response = await client.listVoices({ languageCode: "en-US" });
    expect(response.voices?.[0]?.name).toBe("en-US-Standard-A");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.origin).toBe("https://texttospeech.googleapis.com");
    expect(url.pathname).toBe("/v1/voices");
    expect(url.searchParams.get("languageCode")).toBe("en-US");
    expect(url.searchParams.get("key")).toBe("k-1");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("synthesizeSpeech posts JSON and returns base64 audio", async () => {
    const { fetch, calls } = mockFetch(() => json({ audioContent: "UklGRg==" }));
    const client = createClient({ fetch, accessToken: "token-1" });
    const result = await client.synthesizeSpeech(
      { input: { text: "hello" }, voice: { languageCode: "en-US" }, audioConfig: { audioEncoding: "MP3" } },
      { prettyPrint: true }
    );
    expect(result.audioContent).toBe("UklGRg==");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/text:synthesize");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("prettyPrint")).toBe("true");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      input: { text: "hello" },
      voice: { languageCode: "en-US" },
      audioConfig: { audioEncoding: "MP3" },
    });
  });

  test("operation lifecycle uses DELETE, GET, GET list and POST cancel", async () => {
    const { fetch, calls } = mockFetch((url) => {
      if (url.pathname.endsWith(":cancel")) return json({});
      if (url.pathname.endsWith("/operations")) return json({ operations: [{ name: "op-1" }] });
      if (url.pathname === "/v1/op-1") return json({ name: "op-1", done: true });
      return json({});
    });
    const client = new TextToSpeechClient({ fetch });
    await client.getOperation("op-1");
    await client.listOperations("op-1", { filter: "done=true", pageSize: 5 });
    await client.cancelOperation("op-1");
    await client.deleteOperation("op-1");

    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "DELETE"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/op-1");
    const listUrl = new URL(calls[1]?.url ?? "");
    expect(listUrl.pathname).toBe("/v1/op-1/operations");
    expect(listUrl.searchParams.get("filter")).toBe("done=true");
    expect(listUrl.searchParams.get("pageSize")).toBe("5");
    expect(new URL(calls[2]?.url ?? "").pathname).toBe("/v1/op-1:cancel");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe("/v1/op-1");
  });

  test("synthesizeLongAudio posts to the parent template path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/long-1" }));
    const client = new TextToSpeechClient({ fetch });
    const operation = await client.synthesizeLongAudio("projects/p/locations/l", {
      input: { text: "long" },
      outputGcsUri: "gs://bucket/out.wav",
    });
    expect(operation.name).toBe("operations/long-1");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/projects/p/locations/l:synthesizeLongAudio");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      input: { text: "long" },
      outputGcsUri: "gs://bucket/out.wav",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ voices: [] })
    );
    const client = new TextToSpeechClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listVoices()).resolves.toEqual({ voices: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new TextToSpeechClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listVoices().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "bad key" }, 401));
    const client = new TextToSpeechClient({ fetch, maxRetries: 3 });
    await expect(client.listVoices()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new TextToSpeechClient({ fetch, maxRetries: 0 });
    await expect(client.listVoices()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new TextToSpeechClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listVoices({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http protocols and CRLF header injection", async () => {
    const client = new TextToSpeechClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/voices")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new TextToSpeechClient({ fetch, headers: { "X-Test": "a\r\nb" } });
    await expect(injected.listVoices()).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas and handlers", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("voices_list handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ voices: [{ name: "v1" }] }));
    const tools = createMcpTools(new TextToSpeechClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "voices_list");
    if (!tool) {
      throw new Error("voices_list tool missing");
    }
    const result = await tool.handler({ languageCode: "en-US" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ voices: [{ name: "v1" }] });
  });

  test("text_synthesize validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new TextToSpeechClient({ fetch }));
    const invalid = await server.callTool("text_synthesize", { input: { text: "" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("text_synthesize", { input: { text: "hi" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("operation tools call the matching endpoints", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/operations") ? json({ operations: [] }) : json({})
    );
    const server = createMcpServer(new TextToSpeechClient({ fetch }));
    for (const name of ["operations_get", "operations_list", "operations_cancel", "operations_delete"]) {
      const result = await server.callTool(name, { name: "op-9" });
      expect(result.isError).toBeUndefined();
    }
    expect(calls.map((call) => call.method)).toEqual(["GET", "GET", "POST", "DELETE"]);
  });

  test("synthesize_long_audio tool maps the request body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/long-2" }));
    const server = createMcpServer(new TextToSpeechClient({ fetch }));
    const result = await server.callTool("projects_locations_synthesize_long_audio", {
      parent: "projects/p/locations/l",
      input: { text: "long text" },
      outputGcsUri: "gs://bucket/out.wav",
      voice: { languageCode: "en-GB" },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      input: { text: "long text" },
      outputGcsUri: "gs://bucket/out.wav",
      voice: { languageCode: "en-GB" },
    });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new TextToSpeechClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
