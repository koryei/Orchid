import { describe, expect, test } from "bun:test";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { LibreTranslateApiError, LibreTranslateClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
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
      body: init?.body,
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
  extra: { maxRetries?: number; baseDelayMs?: number; apiKey?: string } = {}
): LibreTranslateClient {
  return new LibreTranslateClient({
    baseUrl: "http://libretranslate.local",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
    ...(extra.apiKey === undefined ? {} : { apiKey: extra.apiKey }),
  });
}

function formBody(call: RecordedCall | undefined): Record<string, string> {
  const params = new URLSearchParams(String(call?.body ?? ""));
  const out: Record<string, string> = {};
  for (const [key, value] of params.entries()) {
    out[key] = value;
  }
  return out;
}

describe("LibreTranslateClient", () => {
  test("getLanguages issues a GET on /languages and returns the language list", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, [{ code: "en", name: "English", targets: ["es", "de"] }])
    );
    const client = makeClient(fetch);
    const languages = await client.getLanguages();
    expect(languages).toHaveLength(1);
    expect(languages[0]?.code).toBe("en");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://libretranslate.local/languages");
  });

  test("getFrontendSettings issues a GET on /frontend/settings", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { keyRequired: false, charLimit: 5000, supportedFilesFormat: ["txt"] })
    );
    const client = makeClient(fetch);
    const settings = await client.getFrontendSettings();
    expect(settings.charLimit).toBe(5000);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("http://libretranslate.local/frontend/settings");
  });

  test("detect posts the text as an urlencoded form and returns detections", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, [{ language: "en", confidence: 0.6 }])
    );
    const client = makeClient(fetch);
    const detections = await client.detect("hello world");
    expect(detections[0]?.language).toBe("en");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("http://libretranslate.local/detect");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(formBody(calls[0])).toEqual({ q: "hello world" });
  });

  test("translate sends q, source, target and format fields", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { translatedText: "hola mundo" }));
    const client = makeClient(fetch);
    const result = await client.translate({ q: "hello world", source: "en", target: "es", format: "text" });
    expect(result.translatedText).toBe("hola mundo");
    expect(calls[0]?.url).toBe("http://libretranslate.local/translate");
    expect(formBody(calls[0])).toEqual({ q: "hello world", source: "en", target: "es", format: "text" });
  });

  test("translate joins array inputs and forwards the configured api key", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { translatedText: ["a", "b"] }));
    const client = makeClient(fetch, { apiKey: "secret-key" });
    const result = await client.translate({ q: ["one", "two"], target: "de" });
    expect(result.translatedText).toEqual(["a", "b"]);
    expect(formBody(calls[0])).toEqual({ q: "one\ntwo", target: "de", api_key: "secret-key" });
  });

  test("translateFile uploads multipart form data with the file and target", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { translatedFileUrl: "http://libretranslate.local/files/out.txt" })
    );
    const client = makeClient(fetch);
    const file = new Blob(["hello"], { type: "text/plain" });
    const result = await client.translateFile({ file, fileName: "in.txt", target: "fr" });
    expect(result.translatedFileUrl).toContain("/files/out.txt");
    expect(calls[0]?.url).toBe("http://libretranslate.local/translate_file");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("target")).toBe("fr");
    expect(form.get("file") instanceof Blob).toBe(true);
  });

  test("suggest posts the original text and the proposed translation", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: true }));
    const client = makeClient(fetch);
    const result = await client.suggest({ q: "helo", suggestion: "hello", source: "en", target: "es" });
    expect(result.success).toBe(true);
    expect(calls[0]?.url).toBe("http://libretranslate.local/suggest");
    expect(formBody(calls[0])).toEqual({ q: "helo", suggestion: "hello", source: "en", target: "es" });
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: "unavailable" }) : jsonResponse(200, [{ code: "en" }])
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const languages = await client.getLanguages();
    expect(languages).toHaveLength(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(429, { error: "Slow down" }, { "Retry-After": "0" }) : jsonResponse(200, [])
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    await expect(client.getLanguages()).resolves.toEqual([]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a LibreTranslateApiError carrying status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(400, { error: "Invalid request" }));
    const client = makeClient(fetch);
    const err = await client.detect("").catch((caught: unknown) => caught);
    expect(err instanceof LibreTranslateApiError).toBe(true);
    const apiError = err as LibreTranslateApiError;
    expect(apiError.status).toBe(400);
    expect((apiError.body as { error: string }).error).toBe("Invalid request");
  });
});

describe("buildUrl", () => {
  test("joins the base URL with the API path", () => {
    expect(buildUrl("http://libretranslate.local", "/languages")).toBe("http://libretranslate.local/languages");
  });

  test("normalises trailing slashes on the base URL", () => {
    expect(buildUrl("http://libretranslate.local/", "/detect")).toBe("http://libretranslate.local/detect");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/languages")).toThrow();
  });

  test("rejects relative API paths", () => {
    expect(() => buildUrl("http://libretranslate.local", "languages")).toThrow();
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, description and handler", () => {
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

  test("list_languages handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ code: "en", name: "English" }]));
    const client = makeClient(fetch);
    const result = (await callMcpTool("list_languages", {}, client)) as { code: string }[];
    expect(result[0]?.code).toBe("en");
    expect(calls[0]?.url).toBe("http://libretranslate.local/languages");
  });

  test("translate_text handler forwards validated fields", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { translatedText: "bonjour" }));
    const client = makeClient(fetch);
    const result = await callMcpTool("translate_text", { text: "hello", target: "fr", source: "en" }, client);
    expect(result).toEqual({ translatedText: "bonjour" });
    expect(formBody(calls[0])).toEqual({ q: "hello", target: "fr", source: "en" });
  });

  test("detect_language handler posts the text", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, [{ language: "es", confidence: 0.9 }]));
    const client = makeClient(fetch);
    const result = (await callMcpTool("detect_language", { text: "hola" }, client)) as { language: string }[];
    expect(result[0]?.language).toBe("es");
    expect(calls[0]?.url).toBe("http://libretranslate.local/detect");
  });

  test("submit_suggestion handler posts q and suggestion", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: true }));
    const client = makeClient(fetch);
    await expect(callMcpTool("submit_suggestion", { q: "helo", suggestion: "hello" }, client)).resolves.toEqual({
      success: true,
    });
    expect(calls[0]?.url).toBe("http://libretranslate.local/suggest");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("translate_text");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ text: "hi" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ text: "hi", target: "fr", extra: 1 }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ text: "hi", target: "fr" }).success).toBe(true);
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
      expect(["GET", "POST"]).toContain(ep.method);
    }
  });

  test("package name resolves under the packages directory", () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    expect(here.endsWith(path.join("packages", "apisguru-apis-libretranslate.local-1.3.10-openapi", "test"))).toBe(true);
  });
});
