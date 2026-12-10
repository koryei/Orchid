import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /analyze",
      "POST /describe",
      "POST /generateThumbnail",
      "GET /models",
      "POST /models/{model}/analyze",
      "POST /ocr",
      "POST /recognizeText",
      "POST /tag",
      "GET /textOperations/{operationId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("listModels hits GET /models and decodes the JSON payload", async () => {
    const payload = { models: [{ name: "celebrities", categories: ["people_"] }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    await expect(client.listModels()).resolves.toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://westus.api.cognitive.microsoft.com/vision/v1.0/models");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("analyzeImage forwards visualFeatures, details and language as query params", async () => {
    const analysis = { requestId: "abc", tags: [{ name: "person", confidence: 0.9 }] };
    const { fetch, calls } = mockFetch(() => json(analysis));
    const client = createClient({ fetch });
    const result = await client.analyzeImage({
      url: "https://example.test/cat.jpg",
      visualFeatures: ["Categories", "Tags"],
      details: "Celebrities",
      language: "en",
    });
    expect(result).toEqual(analysis);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v1.0/analyze");
    expect(url.searchParams.get("visualFeatures")).toBe("Categories,Tags");
    expect(url.searchParams.get("details")).toBe("Celebrities");
    expect(url.searchParams.get("language")).toBe("en");
    expect(calls[0]?.body).toBe(JSON.stringify({ url: "https://example.test/cat.jpg" }));
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });

  test("analyzeImageByDomain interpolates and encodes the model path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: { celebrities: [] } }));
    const client = new OrchidClient({ fetch });
    await client.analyzeImageByDomain({ model: "celebrities", url: "https://example.test/a.png" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v1.0/models/celebrities/analyze");
  });

  test("recognizePrintedText sends detectOrientation and the OCR language", async () => {
    const ocr = { language: "en", orientation: "Up", regions: [] };
    const { fetch, calls } = mockFetch(() => json(ocr));
    const client = new OrchidClient({ fetch });
    await expect(
      client.recognizePrintedText({
        url: "https://example.test/text.png",
        detectOrientation: true,
        language: "en",
      })
    ).resolves.toEqual(ocr);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v1.0/ocr");
    expect(url.searchParams.get("detectOrientation")).toBe("true");
    expect(url.searchParams.get("language")).toBe("en");
  });

  test("recognizeText returns the Operation-Location header", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(null, {
          status: 202,
          headers: { "Operation-Location": "https://example.test/op/1" },
        })
    );
    const client = new OrchidClient({ fetch });
    const accepted = await client.recognizeText({
      image: "binary-bytes",
      detectHandwriting: false,
    });
    expect(accepted.operationLocation).toBe("https://example.test/op/1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("detectHandwriting")).toBe("false");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  test("getTextOperationResult polls the text operation path", async () => {
    const payload: TextOperationResult = { status: "Succeeded", recognitionResult: { lines: [] } };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    await expect(client.getTextOperationResult({ operationId: "49a36324" })).resolves.toEqual(payload);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/vision/v1.0/textOperations/49a36324");
  });

  test("generateThumbnail returns binary data", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response(new Uint8Array([1, 2, 3]), {
          status: 200,
          headers: { "Content-Type": "application/octet-stream" },
        })
    );
    const client = new OrchidClient({ fetch });
    const buffer = await client.generateThumbnail({
      url: "https://example.test/a.png",
      width: 50,
      height: 50,
    });
    expect(Array.from(new Uint8Array(buffer))).toEqual([1, 2, 3]);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ tags: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.tagImage({ url: "https://example.test/a.png" })).resolves.toEqual({ tags: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "InternalServerError", message: "down" }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listModels().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "InternalServerError", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "BadArgument", message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.describeImage({ url: "https://example.test/a.png" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listModels()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listModels({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols for base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/models")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.listModels()).rejects.toThrow("Invalid CRLF sequence");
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

  test("list_models handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ models: [{ name: "celebrities" }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_models");
    if (!tool) {
      throw new Error("list_models tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ models: [{ name: "celebrities" }] }));
  });

  test("ocr handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "BadArgument", message: "bad key" }, 400));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("recognize_printed_text", {
      url: "https://example.test/a.png",
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("recognize_printed_text", {
      url: "https://example.test/a.png",
      detectOrientation: true,
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("analyze_image handler forwards parsed options to the SDK", async () => {
    const { fetch, calls } = mockFetch(() => json({ requestId: "r1" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("analyze_image", {
      url: "https://example.test/a.png",
      visualFeatures: "Description",
    });
    expect(result.isError).toBeUndefined();
    expect(new URL(calls[0]?.url ?? "").searchParams.get("visualFeatures")).toBe("Description");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(9);
  });
});
