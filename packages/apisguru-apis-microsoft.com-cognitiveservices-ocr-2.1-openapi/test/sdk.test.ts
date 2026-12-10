import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ComputerVisionOcrClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type ReadOperationResult,
  type TextOperationResult,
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
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof rawBody === "string" ? rawBody : undefined,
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

function accepted(location: string): Response {
  return new Response(null, { status: 202, headers: { "Operation-Location": location } });
}

const readResult: ReadOperationResult = {
  status: "Succeeded",
  recognitionResults: [
    {
      page: 1,
      clockwiseOrientation: 349.59,
      width: 600,
      height: 400,
      unit: "pixel",
      lines: [
        {
          boundingBox: [202, 618, 2047, 643, 2046, 840, 200, 813],
          text: "Our greatest glory is not",
          words: [
            { boundingBox: [204, 627, 481, 628, 481, 830, 204, 829], text: "Our" },
            {
              boundingBox: [1114, 630, 1549, 631, 1548, 833, 1114, 832],
              confidence: "Low",
              text: "glory",
            },
          ],
        },
      ],
    },
  ],
};

const textResult: TextOperationResult = {
  status: "Succeeded",
  recognitionResult: {
    lines: [{ boundingBox: [1, 2, 3, 4, 5, 6, 7, 8], text: "hello world" }],
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation in paths", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /read/core/asyncBatchAnalyze",
      "GET /read/operations/{operationId}",
      "POST /recognizeText",
      "GET /textOperations/{operationId}",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("ComputerVisionOcrClient", () => {
  test("batchReadFile posts the image URL and surfaces Operation-Location", async () => {
    const { fetch, calls } = mockFetch(() =>
      accepted("https://example.test/vision/v2.1/read/operations/abc")
    );
    const client = new ComputerVisionOcrClient({ fetch, apiKey: "key-123" });
    const result = await client.batchReadFile({ url: "https://example.com/page.png" });
    expect(result.operationLocation).toBe("https://example.test/vision/v2.1/read/operations/abc");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://westcentralus.api.cognitive.microsoft.com/vision/v2.1/read/core/asyncBatchAnalyze"
    );
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("key-123");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ url: "https://example.com/page.png" }));
  });

  test("batchReadFileInStream sends an octet-stream body", async () => {
    const { fetch, calls } = mockFetch(() => accepted("/vision/v2.1/read/operations/stream"));
    const client = createClient({ fetch });
    const result = await client.batchReadFileInStream(new Uint8Array([1, 2, 3]));
    expect(result.operationLocation).toBe("/vision/v2.1/read/operations/stream");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("getReadOperationResult encodes the operation id and decodes the payload", async () => {
    const { fetch, calls } = mockFetch(() => json(readResult));
    const client = new ComputerVisionOcrClient({ fetch });
    const result = await client.getReadOperationResult("e56ffa6e-1ee4-4042-bc07-993db706c95f");
    expect(result.status).toBe("Succeeded");
    expect(result.recognitionResults?.[0]?.lines[0]?.words?.[1]?.confidence).toBe("Low");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/vision/v2.1/read/operations/e56ffa6e-1ee4-4042-bc07-993db706c95f"
    );
    expect(calls[0]?.method).toBe("GET");
  });

  test("recognizeText forwards the mode query parameter", async () => {
    const { fetch, calls } = mockFetch(() => accepted("/vision/v2.1/textOperations/t1"));
    const client = new ComputerVisionOcrClient({
      fetch,
      baseUrl: "https://example.test/vision/v2.1/",
    });
    await client.recognizeText({ url: "https://example.com/note.jpg" }, "Handwritten");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/vision/v2.1/recognizeText");
    expect(url.searchParams.get("mode")).toBe("Handwritten");
  });

  test("recognizeTextInStream and getTextOperationResult share the text paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/recognizeText")
        ? accepted("/vision/v2.1/textOperations/t2")
        : json(textResult)
    );
    const client = new ComputerVisionOcrClient({ fetch });
    await client.recognizeTextInStream(new Uint8Array([9]), "Printed");
    const result = await client.getTextOperationResult("t2");
    expect(result.recognitionResult?.lines[0]?.text).toBe("hello world");
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual(["/vision/v2.1/recognizeText", "/vision/v2.1/textOperations/t2"]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("mode")).toBe("Printed");
  });

  test("rejects path traversal and missing path parameters", async () => {
    const client = new ComputerVisionOcrClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getReadOperationResult("../secret")).rejects.toThrow(
      "Unsafe path parameter"
    );
    await expect(client.getTextOperationResult("a/b")).rejects.toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/read/operations/{operationId}", {})).toThrow(
      "Missing required path parameter"
    );
  });

  test("rejects unsupported protocols", () => {
    const client = new ComputerVisionOcrClient({ baseUrl: "ftp://example.test/vision" });
    expect(() => client.buildUrl("/recognizeText")).toThrow("Unsupported protocol");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "Unspecified", message: "slow down" }, 429, { "Retry-After": "0" })
        : json(textResult)
    );
    const client = new ComputerVisionOcrClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTextOperationResult("t3")).resolves.toEqual(textResult);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "InternalServerError", message: "down" }, 503)
    );
    const client = new ComputerVisionOcrClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getReadOperationResult("op").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "InternalServerError", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "InvalidImageUrl", message: "bad url" }, 400)
    );
    const client = new ComputerVisionOcrClient({ fetch, maxRetries: 3 });
    await expect(client.batchReadFile({ url: "nope" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new ComputerVisionOcrClient({ fetch, maxRetries: 0 });
    await expect(client.getTextOperationResult("t4")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects CRLF header injection", async () => {
    const client = new ComputerVisionOcrClient({
      fetch: mockFetch(() => json(textResult)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.getTextOperationResult("t5")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new ComputerVisionOcrClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getReadOperationResult("op", { signal: controller.signal })
    ).rejects.toThrow("aborted");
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

  test("batch_read_file handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => accepted("/vision/v2.1/read/operations/x"));
    const tools = createMcpTools(new ComputerVisionOcrClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "batch_read_file");
    if (!tool) {
      throw new Error("batch_read_file tool missing");
    }
    const result = await tool.handler({ url: "https://example.com/a.png" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(
      JSON.stringify({ operationLocation: "/vision/v2.1/read/operations/x" })
    );
  });

  test("recognize_text validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadArgument", message: "nope" }, 401));
    const server = createMcpServer(new ComputerVisionOcrClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("recognize_text", { mode: "Handwritten" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const badMode = await server.callTool("recognize_text", {
      mode: "Scribbled",
      image: { url: "https://example.com/a.png" },
    });
    expect(badMode.isError).toBe(true);
    const failure = await server.callTool("recognize_text", {
      mode: "Printed",
      image: { url: "https://example.com/a.png" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("get_read_operation_result rejects traversal ids before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(readResult));
    const server = createMcpServer(new ComputerVisionOcrClient({ fetch }));
    const injected = await server.callTool("get_read_operation_result", {
      operationId: "../secret",
    });
    expect(injected.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("get_read_operation_result", { operationId: "op-1" });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(ok.content[0]?.text ?? "{}").status).toBe("Succeeded");
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new ComputerVisionOcrClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-microsoft.com-cognitiveservices-ocr-2.1-openapi");
    expect(server.version).toBe("2.1");
  });
});
