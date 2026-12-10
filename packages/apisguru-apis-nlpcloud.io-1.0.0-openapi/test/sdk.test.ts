import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NlpCloudClient,
  SDK_ENDPOINTS,
  createClient,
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
    const body = typeof init?.body === "string" ? init.body : null;
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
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

const dependenciesPayload = {
  words: [{ text: "Paris", tag: "NNP" }],
  arcs: [{ start: 0, end: 0, label: "ROOT", text: "Paris", dir: "left" }],
};

const entitiesPayload = {
  entities: [{ start: 0, end: 5, type: "GPE", text: "Paris" }],
};

const sentencePayload = {
  sentence_dependencies: [{ sentence: "Paris is big.", dependencies: dependenciesPayload }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /v1/en_core_web_sm/",
      "POST /v1/en_core_web_sm/dependencies",
      "POST /v1/en_core_web_sm/entities",
      "POST /v1/en_core_web_sm/sentence-dependencies",
      "GET /v1/en_core_web_sm/version",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("NlpCloudClient", () => {
  test("readVersion hits the version path and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ spacy: "3.7.2" }));
    const client = new NlpCloudClient({ fetch });
    const version = await client.readVersion();
    expect(version.spacy).toBe("3.7.2");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.nlpcloud.io/v1/en_core_web_sm/version");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("readRoot keeps the trailing slash of the model root", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "en_core_web_sm ready" }));
    const client = createClient({ fetch });
    await client.readRoot();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/en_core_web_sm/");
  });

  test("readEntities posts the text as JSON and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(entitiesPayload));
    const client = new NlpCloudClient({ fetch, apiKey: "secret-token" });
    const result = await client.readEntities({ text: "Paris is in France." });
    expect(result.entities[0]?.type).toBe("GPE");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.body).toBe(JSON.stringify({ text: "Paris is in France." }));
  });

  test("readDependencies and readSentenceDependencies decode their typed shapes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/sentence-dependencies") ? json(sentencePayload) : json(dependenciesPayload)
    );
    const client = new NlpCloudClient({ fetch });
    const deps = await client.readDependencies({ text: "Paris" });
    expect(deps.arcs[0]?.label).toBe("ROOT");
    const sentences = await client.readSentenceDependencies({ text: "Paris is big." });
    expect(sentences.sentence_dependencies[0]?.sentence).toBe("Paris is big.");
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/v1/en_core_web_sm/dependencies",
      "/v1/en_core_web_sm/sentence-dependencies",
    ]);
  });

  test("honours a custom base URL and strips its trailing slash", async () => {
    const { fetch, calls } = mockFetch(() => json({ spacy: "3.7.2" }));
    const client = new NlpCloudClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.readVersion();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/en_core_web_sm/version");
  });

  test("rejects unsupported protocols and unsafe path parameters", () => {
    expect(() =>
      new NlpCloudClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/en_core_web_sm/version")
    ).toThrow("Unsupported protocol");
    const client = new NlpCloudClient({ baseUrl: "https://example.test" });
    expect(() => client.buildUrl("/v1/{model}/version")).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/v1/{model}/version", { model: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(() => client.buildUrl("/v1/{model}/version", { model: "a/b" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "slow down" }, 429, { "Retry-After": "0" }) : json({ spacy: "3.7.2" })
    );
    const client = new NlpCloudClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.readVersion()).resolves.toEqual({ spacy: "3.7.2" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "down" }, 503));
    const client = new NlpCloudClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.readEntities({ text: "hi" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ detail: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 422 validation errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ detail: [{ loc: ["body", "text"], msg: "field required", type: "value_error.missing" }] }, 422)
    );
    const client = new NlpCloudClient({ fetch, maxRetries: 3 });
    const error = await client.readEntities({ text: "" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(422);
    }
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new NlpCloudClient({ fetch, maxRetries: 0 });
    await expect(client.readVersion()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new NlpCloudClient({
      fetch: mockFetch(() => json({ spacy: "3.7.2" })).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.readVersion()).rejects.toThrow("Invalid CRLF sequence in header value");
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

  test("read_version handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ spacy: "3.7.2" }));
    const tools = createMcpTools(new NlpCloudClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "read_version");
    if (!tool) {
      throw new Error("read_version tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"spacy\":\"3.7.2\"}");
  });

  test("read_entities validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const server = createMcpServer(new NlpCloudClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("read_entities", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("read_entities", { text: "Paris" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new NlpCloudClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nlpcloud.io-1.0.0-openapi");
  });
});
