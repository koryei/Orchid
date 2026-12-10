import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(31);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(31);
    expect(keys).toContain("POST /v3/{parent}:translateText");
    expect(keys).toContain("DELETE /v3/{name}");
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("translate."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("translateText posts JSON to the regional endpoint", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ translations: [{ translatedText: "Hallo", detectedLanguageCode: "en" }] })
    );
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const response = await client.projectsLocationsTranslateText("projects/demo/locations/global", {
      contents: ["hello"],
      targetLanguageCode: "de",
    });
    expect(response.translations?.[0]?.translatedText).toBe("Hallo");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://translation.googleapis.com");
    expect(url.pathname).toBe("/v3/projects/demo/locations/global:translateText");
    expect(url.searchParams.get("access_token")).toBe("token-1");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contents: ["hello"], targetLanguageCode: "de" });
  });

  test("list operations forwards pagination query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [], nextPageToken: "next" }));
    const client = createClient({ fetch, apiKey: "api-key" });
    const page = await client.projectsLocationsOperationsList("projects/demo", { pageSize: 5, pageToken: "token" });
    expect(page.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3/projects/demo/operations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("token");
    expect(url.searchParams.get("key")).toBe("api-key");
  });

  test("delete operation sends DELETE without a body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const result = await client.projectsLocationsOperationsDelete("projects/demo/operations/op-1");
    expect(result).toEqual({});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/projects/demo/operations/op-1");
  });

  test("patch glossary entry forwards updateMask and body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/locations/us/glossaries/g/glossaryEntries/e" }));
    const client = new OrchidClient({ fetch });
    await client.projectsLocationsGlossariesGlossaryEntriesPatch(
      "projects/demo/locations/us/glossaries/g/glossaryEntries/e",
      { description: "greeting" },
      { updateMask: "description" }
    );
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("updateMask")).toBe("description");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ description: "greeting" });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "quota" } }, 429, { "Retry-After": "0" }) : json({ languages: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.projectsLocationsSupportedLanguages("projects/demo")).resolves.toEqual({ languages: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError after exhausting retries on 503", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "unavailable" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.projectsLocationsDatasetsList("projects/demo").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "unavailable" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.projectsLocationsModelsList("projects/demo")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.projectsLocationsGlossariesList("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.projectsLocationsRomanizeText("projects/demo", { contents: ["नमस्ते"] }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("blocks path traversal and bad protocols", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/v3/{name}", { name: "projects/../secrets" })).toThrow("Path traversal blocked");
    expect(() => client.buildUrl("/v3/{name}", {})).toThrow("Missing path parameter: name");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.projectsLocationsOperationsGet("projects/demo/operations/1")).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(31);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("translate_text handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ translations: [{ translatedText: "Bonjour" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "translate_text");
    if (!tool) {
      throw new Error("translate_text tool missing");
    }
    const result = await tool.handler({
      parent: "projects/demo",
      contents: ["hello"],
      targetLanguageCode: "fr",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ translations: [{ translatedText: "Bonjour" }] }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3/projects/demo:translateText");
  });

  test("detect_language validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("detect_language", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("detect_language", { parent: "projects/demo", content: "hola" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("translate_document builds nested request config", async () => {
    const { fetch, calls } = mockFetch(() => json({ documentTranslation: { mimeType: "application/pdf" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("translate_document", {
      parent: "projects/demo/locations/us-central1",
      targetLanguageCode: "es",
      gcsSource: "gs://bucket/in.pdf",
      outputUriPrefix: "gs://bucket/out/",
    });
    expect(result.isError).toBeUndefined();
    const body = JSON.parse(calls[0]?.body ?? "{}");
    expect(body.targetLanguageCode).toBe("es");
    expect(body.documentInputConfig.gcsSource).toEqual({ inputUri: "gs://bucket/in.pdf" });
    expect(body.documentOutputConfig.gcsDestination).toEqual({ outputUriPrefix: "gs://bucket/out/" });
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(31);
  });
});
