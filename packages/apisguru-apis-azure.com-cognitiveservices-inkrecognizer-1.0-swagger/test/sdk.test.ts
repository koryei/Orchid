import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type AnalysisResponse,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const RECOGNITION: AnalysisResponse = {
  language: "en-US",
  unit: "mm",
  unitMultiple: 1,
  recognitionUnits: [
    {
      id: 0,
      parentId: -1,
      category: "root",
      class: "container",
      strokeIds: [1],
      childIds: [1],
    },
    {
      id: 1,
      parentId: 0,
      category: "inkWord",
      class: "leaf",
      strokeIds: [1],
      recognizedText: "default",
      alternates: [{ category: "inkWord", recognizedString: "defaults", confidence: 0.4 }],
    },
  ],
};

const REQUEST = {
  language: "en-US",
  strokes: [{ id: 1, points: [{ x: 1, y: 2 }, { x: 3, y: 4 }] }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["PUT /recognize"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("recognize sends a PUT with JSON body to /recognize and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOGNITION));
    const client = new OrchidClient({ fetch });
    const result = await client.recognize({ request: REQUEST });
    expect(result.recognitionUnits).toHaveLength(2);
    expect(result.recognitionUnits[1]?.recognizedText).toBe("default");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://azure.local/inkrecognizer/v1.0-preview/recognize");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(REQUEST);
  });

  test("sends the subscription key and correlation id headers", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOGNITION));
    const client = createClient({ fetch, apiKey: "secret-key" });
    await client.recognize({ request: REQUEST, clientRequestId: "req-123" });
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("req-123");
  });

  test("honours a custom base URL", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOGNITION));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.recognize({ request: REQUEST });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/recognize");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ code: "TooManyRequests", message: "slow down" }, 429, { "Retry-After": "0" }) : json(RECOGNITION)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.recognize({ request: REQUEST })).resolves.toMatchObject({ language: "en-US" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "Unavailable", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.recognize({ request: REQUEST }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "Unavailable", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadRequest", message: "invalid" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.recognize({ request: REQUEST })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.recognize({ request: REQUEST })).rejects.toThrow("Malformed JSON response");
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
      client.recognize({ request: REQUEST }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols for base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/recognize")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["PUT /recognize"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("recognize handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(RECOGNITION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "ink_recognizer_recognize");
    if (!tool) {
      throw new Error("ink_recognizer_recognize tool missing");
    }
    const result = await tool.handler({ request: REQUEST, clientRequestId: "abc" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ language: "en-US" });
    expect(calls[0]?.headers.get("x-ms-client-request-id")).toBe("abc");
  });

  test("recognize handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "Unauthorized", message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("ink_recognizer_recognize", { request: { strokes: [] } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("ink_recognizer_recognize", { request: REQUEST });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RECOGNITION)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
