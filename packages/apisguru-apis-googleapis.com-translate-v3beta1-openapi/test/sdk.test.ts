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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const SPEC_ENDPOINTS = [
  "DELETE /v3beta1/{name}",
  "GET /v3beta1/{name}",
  "GET /v3beta1/{name}/locations",
  "GET /v3beta1/{name}/operations",
  "POST /v3beta1/{name}:cancel",
  "POST /v3beta1/{name}:wait",
  "GET /v3beta1/{parent}/glossaries",
  "POST /v3beta1/{parent}/glossaries",
  "GET /v3beta1/{parent}/supportedLanguages",
  "POST /v3beta1/{parent}:batchTranslateDocument",
  "POST /v3beta1/{parent}:batchTranslateText",
  "POST /v3beta1/{parent}:detectLanguage",
  "POST /v3beta1/{parent}:translateDocument",
  "POST /v3beta1/{parent}:translateText",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual(SPEC_ENDPOINTS);
    expect(new Set(keys).size).toBe(SPEC_ENDPOINTS.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("translate."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("translateText posts the request body to the collection endpoint", async () => {
    const payload = { translations: [{ translatedText: "hola" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, accessToken: "tok" });
    const result = await client.translateText("projects/demo/locations/global", {
      contents: ["hello"],
      targetLanguageCode: "es",
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3beta1/projects/demo/locations/global:translateText");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ contents: ["hello"], targetLanguageCode: "es" });
  });

  test("getOperation encodes path segments and forwards query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "op", done: true }));
    const client = createClient({ fetch, apiKey: "api-key" });
    const op = await client.getOperation("projects/demo/locations/global/operations/abc", {
      fields: "name,done",
      prettyPrint: true,
    });
    expect(op.done).toBe(true);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3beta1/projects/demo/locations/global/operations/abc");
    expect(url.searchParams.get("fields")).toBe("name,done");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("api-key");
    expect(calls[0]?.method).toBe("GET");
  });

  test("listLocations and listGlossaries map pagination parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ locations: [{ locationId: "global" }], nextPageToken: "next" })
    );
    const client = new OrchidClient({ fetch });
    const locations = await client.listLocations("projects/demo", { pageSize: 5, pageToken: "tok", filter: "x" });
    expect(locations.nextPageToken).toBe("next");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3beta1/projects/demo/locations");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("filter")).toBe("x");
    await client.listGlossaries("projects/demo/locations/eu");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v3beta1/projects/demo/locations/eu/glossaries");
  });

  test("deleteOperation uses DELETE and cancelOperation posts an empty body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.deleteOperation("projects/demo/locations/global/operations/abc");
    await client.cancelOperation("projects/demo/locations/global/operations/abc", {});
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[1]?.method).toBe("POST");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v3beta1/projects/demo/locations/global/operations/abc:cancel");
    expect(calls[1]?.body).toBe("{}");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ done: true })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getOperation("projects/demo/operations/a")).resolves.toEqual({ done: true });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getOperation("projects/demo/operations/a").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry non-idempotent 503 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 3 });
    await expect(
      client.translateText("projects/demo", { contents: ["hi"], targetLanguageCode: "fr" })
    ).rejects.toThrow("HTTP 503");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listLocations("projects/demo")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path parameters, traversal segments and bad protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/v3beta1/ok")).not.toThrow();
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v3beta1/x")).toThrow(
      "Unsupported protocol"
    );
    return expect(
      client.getOperation("projects/../secrets")
    ).rejects.toThrow("Path traversal segment rejected");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getOperation("projects/demo/operations/a", {}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(SPEC_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.name)).toEqual([
      "delete_operation",
      "get_operation",
      "list_locations",
      "list_operations",
      "cancel_operation",
      "wait_operation",
      "list_glossaries",
      "create_glossary",
      "get_supported_languages",
      "batch_translate_document",
      "batch_translate_text",
      "detect_language",
      "translate_document",
      "translate_text",
    ]);
  });

  test("translate_text handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ translations: [{ translatedText: "bonjour" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "translate_text");
    if (!tool) {
      throw new Error("translate_text tool missing");
    }
    const result = await tool.handler({
      parent: "projects/demo/locations/global",
      body: { contents: ["hello"], targetLanguageCode: "fr" },
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"translations":[{"translatedText":"bonjour"}]}');
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v3beta1/projects/demo/locations/global:translateText");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad token" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("detect_language", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("detect_language", {
      parent: "projects/demo",
      body: { content: "hola" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches tools", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SPEC_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-translate-v3beta1-openapi");
  });

  test("get_supported_languages handler forwards display language and model", async () => {
    const { fetch, calls } = mockFetch(() => json({ languages: [{ languageCode: "en" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_supported_languages", {
      parent: "projects/demo/locations/global",
      displayLanguageCode: "en",
      model: "general/nmt",
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v3beta1/projects/demo/locations/global/supportedLanguages");
    expect(url.searchParams.get("displayLanguageCode")).toBe("en");
    expect(url.searchParams.get("model")).toBe("general/nmt");
  });
});
