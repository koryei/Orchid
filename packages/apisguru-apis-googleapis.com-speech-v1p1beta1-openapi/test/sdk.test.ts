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

const PHRASE_SET_NAME = "projects/demo/locations/global/phraseSets/my-set";
const PARENT = "projects/demo/locations/global";

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "GET /v1p1beta1/operations",
      "GET /v1p1beta1/operations/{name}",
      "POST /v1p1beta1/speech:longrunningrecognize",
      "POST /v1p1beta1/speech:recognize",
      "DELETE /v1p1beta1/{name}",
      "GET /v1p1beta1/{name}",
      "PATCH /v1p1beta1/{name}",
      "GET /v1p1beta1/{parent}/customClasses",
      "POST /v1p1beta1/{parent}/customClasses",
      "GET /v1p1beta1/{parent}/phraseSets",
      "POST /v1p1beta1/{parent}/phraseSets",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.startsWith("speech."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listOperations forwards filter and pagination query params", async () => {
    const payload = { operations: [{ name: "operations/1", done: true }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    const result = await client.listOperations({ filter: "done", pageSize: 5, pageToken: "tok" });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p1beta1/operations");
    expect(url.searchParams.get("filter")).toBe("done");
    expect(url.searchParams.get("pageSize")).toBe("5");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getOperation encodes a multi-segment resource name into the path", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/abc", done: false }));
    const client = createClient({ fetch });
    const op = await client.getOperation("operations/abc");
    expect(op.done).toBe(false);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1p1beta1/operations/operations/abc");
  });

  test("recognize posts the JSON body with content type and OAuth bearer header", async () => {
    const response = { requestId: "42", results: [{ alternatives: [{ transcript: "hello" }] }] };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch, accessToken: "token-1" });
    const result = await client.recognize({
      config: { encoding: "LINEAR16", languageCode: "en-US", sampleRateHertz: 16000 },
      audio: { uri: "gs://bucket/audio.wav" },
    });
    expect(result).toEqual(response);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      config: { encoding: "LINEAR16", languageCode: "en-US", sampleRateHertz: 16000 },
      audio: { uri: "gs://bucket/audio.wav" },
    });
  });

  test("longRunningRecognize returns the operation and omits absent fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/lro-1", done: false }));
    const client = new OrchidClient({ fetch });
    const op = await client.longRunningRecognize({ outputConfig: { gcsUri: "gs://bucket/out" } });
    expect(op.name).toBe("operations/lro-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ outputConfig: { gcsUri: "gs://bucket/out" } });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1p1beta1/speech:longrunningrecognize");
  });

  test("phrase set CRUD hits the shared {name} template with the right verbs", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      init?.method === "DELETE" ? json({}) : json({ name: PHRASE_SET_NAME, boost: 10 })
    );
    const client = new OrchidClient({ fetch });
    expect(await client.getPhraseSet(PHRASE_SET_NAME)).toEqual({ name: PHRASE_SET_NAME, boost: 10 });
    expect(await client.updatePhraseSet(PHRASE_SET_NAME, { boost: 20 }, { updateMask: "boost" })).toEqual({
      name: PHRASE_SET_NAME,
      boost: 10,
    });
    expect(await client.deletePhraseSet(PHRASE_SET_NAME)).toEqual({});
    expect(calls.map((c) => c.method)).toEqual(["GET", "PATCH", "DELETE"]);
    for (const call of calls) {
      const url = new URL(call.url);
      expect(url.pathname).toBe(`/v1p1beta1/${PHRASE_SET_NAME}`);
    }
    expect(new URL(calls[1]?.url ?? "").searchParams.get("updateMask")).toBe("boost");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ boost: 20 });
  });

  test("custom class and phrase set collection endpoints forward the parent path", async () => {
    const { fetch, calls } = mockFetch((url, init) => {
      const isCustom = url.pathname.endsWith("customClasses");
      if (init?.method === "POST") {
        return isCustom ? json({ name: "c1", customClassId: "c1" }) : json({ name: "ps1", boost: 5 });
      }
      return isCustom ? json({ customClasses: [{ name: "c1" }] }) : json({ phraseSets: [] });
    });
    const client = new OrchidClient({ fetch });
    expect(await client.listCustomClasses(PARENT, { pageSize: 2 })).toEqual({
      customClasses: [{ name: "c1" }],
    });
    expect(
      await client.createCustomClass(PARENT, {
        customClass: { customClassId: "c1" },
        customClassId: "c1",
      })
    ).toEqual({ name: "c1", customClassId: "c1" });
    expect(await client.listPhraseSets(PARENT, { pageToken: "next" })).toEqual({ phraseSets: [] });
    expect(await client.createPhraseSet(PARENT, { phraseSet: { boost: 5 }, phraseSetId: "ps1" })).toEqual({
      name: "ps1",
      boost: 5,
    });
    expect(calls.map((c) => c.method)).toEqual(["GET", "POST", "GET", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(`/v1p1beta1/${PARENT}/customClasses`);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1p1beta1/${PARENT}/customClasses`);
    expect(new URL(calls[2]?.url ?? "").pathname).toBe(`/v1p1beta1/${PARENT}/phraseSets`);
    expect(new URL(calls[2]?.url ?? "").searchParams.get("pageToken")).toBe("next");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("pageSize")).toBe("2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.recognize({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "bad key" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.listOperations()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal and empty resource segments", async () => {
    const client = new OrchidClient({ baseUrl: "https://speech.googleapis.com" });
    await expect(client.getPhraseSet("projects/demo/../secret")).rejects.toThrow("traversal");
    await expect(client.getPhraseSet("projects//phraseSets")).rejects.toThrow("empty resource segment");
  });

  test("rejects cross-origin base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1p1beta1/operations")).toThrow("Unsupported protocol");
    const injecting = new OrchidClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Test": "value\r\nInjected: 1" },
    });
    await expect(injecting.listOperations()).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("speech_recognize handler executes the SDK call", async () => {
    const response = { results: [{ alternatives: [{ transcript: "hi there" }] }] };
    const { fetch, calls } = mockFetch(() => json(response));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "speech_recognize");
    if (!tool) {
      throw new Error("speech_recognize tool missing");
    }
    const result = await tool.handler({
      config: { languageCode: "en-US" },
      audio: { content: "AAAA" },
      prettyPrint: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(response));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      config: { languageCode: "en-US" },
      audio: { content: "AAAA" },
    });
  });

  test("phraseSets_patch handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "denied" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("phraseSets_patch", {
      name: PHRASE_SET_NAME,
      phraseSet: { bogus: 1 },
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("phraseSets_patch", {
      name: PHRASE_SET_NAME,
      phraseSet: { boost: 1 },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("phraseSets_delete handler returns the empty response", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("phraseSets_delete", { name: PHRASE_SET_NAME });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{}");
    expect(calls[0]?.method).toBe("DELETE");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-googleapis.com-speech-v1p1beta1-openapi");
  });
});
