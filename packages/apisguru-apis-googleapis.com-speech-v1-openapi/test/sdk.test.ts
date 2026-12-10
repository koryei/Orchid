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

const PHRASE_PARENT = "projects/demo/locations/global";
const PHRASE_NAME = `${PHRASE_PARENT}/phraseSets/set-1`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(11);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(11);
    for (const expected of [
      "GET /v1/operations",
      "GET /v1/operations/{name}",
      "POST /v1/speech:longrunningrecognize",
      "POST /v1/speech:recognize",
      "DELETE /v1/{name}",
      "GET /v1/{name}",
      "PATCH /v1/{name}",
      "GET /v1/{parent}/customClasses",
      "POST /v1/{parent}/customClasses",
      "GET /v1/{parent}/phraseSets",
      "POST /v1/{parent}/phraseSets",
    ]) {
      expect(keys).toContain(expected);
    }
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("recognize posts JSON to /v1/speech:recognize and decodes the response", async () => {
    const response = {
      results: [{ alternatives: [{ transcript: "hello world", confidence: 0.9 }] }],
      requestId: "req-1",
    };
    const { fetch, calls } = mockFetch(() => json(response));
    const client = new OrchidClient({ fetch });
    const result = await client.recognize({ config: { languageCode: "en-US" } });
    expect(result).toEqual(response);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://speech.googleapis.com/v1/speech:recognize");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ config: { languageCode: "en-US" } });
  });

  test("longRunningRecognize returns the operation resource", async () => {
    const operation = { name: "operations/123", done: false };
    const { fetch, calls } = mockFetch(() => json(operation));
    const client = createClient({ fetch });
    const result = await client.longRunningRecognize({ audio: { uri: "gs://bucket/audio.flac" } });
    expect(result).toEqual(operation);
    expect(calls[0]?.url).toBe("https://speech.googleapis.com/v1/speech:longrunningrecognize");
    expect(calls[0]?.method).toBe("POST");
  });

  test("listOperations forwards query parameters including system params", async () => {
    const { fetch, calls } = mockFetch(() => json({ operations: [] }));
    const client = new OrchidClient({ fetch, apiKey: "client-key" });
    await client.listOperations({ filter: "done=true", pageSize: 20, prettyPrint: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/operations");
    expect(url.searchParams.get("filter")).toBe("done=true");
    expect(url.searchParams.get("pageSize")).toBe("20");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(calls[0]?.method).toBe("GET");
  });

  test("getOperation keeps nested operation names and encodes unsafe segments", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "operations/9", done: true }));
    const client = new OrchidClient({ fetch });
    await client.getOperation("operations/9");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/v1/operations/operations/9");
    await client.getOperation("operations/9 #frag");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/v1/operations/operations/9%20%23frag");
  });

  test("get/delete/patch phrase set use the shared /v1/{name} template", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PHRASE_NAME }));
    const client = new OrchidClient({ fetch });
    await client.getPhraseSet(PHRASE_NAME);
    await client.deletePhraseSet(PHRASE_NAME);
    await client.patchPhraseSet(PHRASE_NAME, { phrases: [{ value: "orchid" }] }, { updateMask: "phrases" });
    expect(calls.map((call) => call.method)).toEqual(["GET", "DELETE", "PATCH"]);
    for (const call of calls) {
      expect(new URL(call.url).origin).toBe("https://speech.googleapis.com");
      expect(new URL(call.url).pathname).toBe(`/v1/${PHRASE_NAME}`);
    }
    expect(new URL(calls[2]?.url ?? "").searchParams.get("updateMask")).toBe("phrases");
    expect(JSON.parse(calls[2]?.body ?? "{}")).toEqual({ phrases: [{ value: "orchid" }] });
  });

  test("list and create resources under a parent", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("customClasses") && url.searchParams.has("pageSize")
        ? json({ customClasses: [], nextPageToken: "next" })
        : json({ name: `${PHRASE_PARENT}/phraseSets/new` })
    );
    const client = new OrchidClient({ fetch });
    const listed = await client.listCustomClasses(PHRASE_PARENT, { pageSize: 5 });
    expect(listed.nextPageToken).toBe("next");
    await client.createCustomClass(PHRASE_PARENT, { customClassId: "cc" });
    await client.listPhraseSets(PHRASE_PARENT);
    await client.createPhraseSet(PHRASE_PARENT, { phraseSet: { phrases: [] } });
    expect(calls.map((call) => call.method)).toEqual(["GET", "POST", "GET", "POST"]);
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(`/v1/${PHRASE_PARENT}/customClasses`);
  });

  test("retries 429 respecting Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "quota" }, 429, { "Retry-After": "0" }) : json({ operations: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listOperations()).resolves.toEqual({ operations: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unavailable" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "unavailable" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getPhraseSet(PHRASE_NAME)).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a 2xx response", async () => {
    const { fetch } = mockFetch(() => new Response("{broken", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.recognize({})).rejects.toThrow("Malformed JSON response");
  });

  test("sends a bearer token header when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "ya29.token" });
    await client.getOperation("operations/1");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer ya29.token");
  });

  test("rejects unsafe path parameters and non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/operations")).toThrow("Unsupported protocol");
    const safe = new OrchidClient();
    expect(() => safe.buildUrl("/v1/{name}", { name: "a/../b" })).toThrow("Unsafe path segment");
    expect(() => safe.buildUrl("/v1/{name}", {})).toThrow("Missing required path parameter");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listOperations({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one strict-schema tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(11);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("recognize tool executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "recognize");
    if (!tool) {
      throw new Error("recognize tool missing");
    }
    const result = await tool.handler({ config: { languageCode: "en-GB" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"results\":[]}");
    expect(calls[0]?.url).toBe("https://speech.googleapis.com/v1/speech:recognize");
  });

  test("patch_phrase_set tool passes path, body and update mask", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: PHRASE_NAME }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("patch_phrase_set", {
      name: PHRASE_NAME,
      updateMask: "boost",
      phraseSet: { boost: 12 },
    });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("boost");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ boost: 12 });
  });

  test("invalid input is rejected by the Zod schema before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_operation", { name: "" });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("HTTP failures surface as tool errors with the status code", async () => {
    const { fetch } = mockFetch(() => json({ error: "not found" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_phrase_set", { name: PHRASE_NAME });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(11);
  });
});
