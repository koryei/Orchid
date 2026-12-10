import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  readOperationId,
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

const accepted = (operationLocation: string): Response =>
  new Response(null, { status: 202, headers: { "Operation-Location": operationLocation } });

const BASE = "https://westcentralus.api.cognitive.microsoft.com/vision/v2.0";
const READ_LOCATION = `${BASE}/read/operations/abc123`;
const TEXT_LOCATION = `${BASE}/textOperations/def456`;

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /read/core/asyncBatchAnalyze",
      "GET /read/operations/{operationId}",
      "POST /recognizeText",
      "GET /textOperations/{operationId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("batchReadFile posts the image url and returns the operation id", async () => {
    const { fetch, calls } = mockFetch(() => accepted(READ_LOCATION));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    const result = await client.batchReadFile({ url: "https://example.test/scan.png" });
    expect(result.operationId).toBe("abc123");
    expect(result.operationLocation).toBe(READ_LOCATION);
    expect(result.status).toBe(202);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(`${BASE}/read/core/asyncBatchAnalyze`);
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ url: "https://example.test/scan.png" });
  });

  test("getReadOperationResult decodes recognition results", async () => {
    const payload = {
      status: "Succeeded",
      recognitionResults: [
        { page: 1, unit: "pixel", width: 600, height: 400, lines: [{ text: "Our greatest glory is not" }] },
      ],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getReadOperationResult("abc123");
    expect(result.status).toBe("Succeeded");
    expect(result.recognitionResults?.[0]?.lines[0]?.text).toBe("Our greatest glory is not");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.endsWith("/read/operations/abc123")).toBe(true);
  });

  test("recognizeText forwards the mode query parameter", async () => {
    const { fetch, calls } = mockFetch(() => accepted(TEXT_LOCATION));
    const client = new OrchidClient({ fetch });
    const result = await client.recognizeText({
      url: "https://example.test/handwriting.png",
      mode: "Handwritten",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v2.0/recognizeText");
    expect(url.searchParams.get("mode")).toBe("Handwritten");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ url: "https://example.test/handwriting.png" });
    expect(result.operationId).toBe("def456");
  });

  test("getTextOperationResult decodes the recognized lines", async () => {
    const payload = {
      status: "Succeeded",
      recognitionResult: {
        lines: [{ boundingBox: [202, 618, 2047, 643], text: "hello", words: [{ text: "hello" }] }],
      },
    };
    const { fetch } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.getTextOperationResult("def456");
    expect(result.status).toBe("Succeeded");
    expect(result.recognitionResult?.lines[0]?.words?.[0]?.text).toBe("hello");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ status: "Running" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getReadOperationResult("abc123")).resolves.toEqual({ status: "Running" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InternalServerError", message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTextOperationResult("def456").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "InternalServerError", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "InvalidImageUrl", message: "bad url" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.batchReadFile({ url: "https://example.test/x.png" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getReadOperationResult("abc123")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in the operation id", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.getReadOperationResult("../admin")).rejects.toThrow("Invalid operation id");
    expect(calls).toHaveLength(0);
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/recognizeText")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, maxRetries: 0, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.getReadOperationResult("abc123")).rejects.toThrow("CRLF");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getReadOperationResult("abc123", { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("readOperationId extracts the trailing segment", () => {
    expect(readOperationId(READ_LOCATION)).toBe("abc123");
    expect(readOperationId(`${TEXT_LOCATION}/`)).toBe("def456");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /read/core/asyncBatchAnalyze",
      "GET /read/operations/{operationId}",
      "POST /recognizeText",
      "GET /textOperations/{operationId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("batch_read_file handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => accepted(READ_LOCATION));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_read_file");
    if (!tool) {
      throw new Error("batch_read_file tool missing");
    }
    const result = await tool.handler({ url: "https://example.test/scan.png" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ operationId: "abc123", status: 202 });
    expect(calls[0]?.method).toBe("POST");
  });

  test("recognize_text validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadArgument", message: "bad mode" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("recognize_text", { url: "https://example.test/a.png", mode: "Nope" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recognize_text", {
      url: "https://example.test/a.png",
      mode: "Printed",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("get_text_operation_result handler returns the operation payload", async () => {
    const { fetch } = mockFetch(() => json({ status: "Running" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_text_operation_result", { operationId: "def456" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"status":"Running"}');
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
