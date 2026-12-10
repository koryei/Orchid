import { describe, expect, it } from "bun:test";
import {
  ApiError,
  ComputerVisionClient,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  callTool,
  createClient,
  createMcpServer,
  decodeImage,
} from "../src/index";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit): Promise<Response> =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => {
      reject(new DOMException("Aborted", "AbortError"));
    });
  })) as typeof globalThis.fetch;

const baseUrl = "https://cv.example.test/vision/v2.1";
const image = { url: "https://example.test/cat.jpg" };

const analysisBody = {
  categories: [{ name: "animal_cat", score: 0.98 }],
  metadata: { format: "Jpeg", height: 1000, width: 1500 },
  requestId: "req-1",
};

describe("SDK_ENDPOINTS parity", () => {
  it("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toHaveLength(17);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /models");
    expect(keys).toContain("POST /analyze");
    expect(keys).toContain("POST /models/{model}/analyze");
    expect(keys).toContain("POST /ocr?overload=stream");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("ComputerVisionClient", () => {
  it("posts the image body to /analyze with query selectors and the subscription key", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse(analysisBody));
    const client = createClient({ apiKey: "key-123", baseUrl, fetch });

    const result = await client.analyzeImage(image, {
      details: ["Celebrities"],
      language: "en",
      visualFeatures: ["Categories", "Tags"],
    });

    expect(result.requestId).toBe("req-1");
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/vision/v2.1/analyze");
    expect(url.searchParams.get("visualFeatures")).toBe("Categories,Tags");
    expect(url.searchParams.get("details")).toBe("Celebrities");
    expect(url.searchParams.get("language")).toBe("en");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("key-123");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual(image);
  });

  it("lists models with a GET request and no body", async () => {
    const { fetch, calls } = mockFetch(() =>
      jsonResponse({ models: [{ categories: ["people_"], name: "celebrities" }] }),
    );
    const client = createClient({ baseUrl, fetch });

    const result = await client.listModels();

    expect(result.models?.[0]?.name).toBe("celebrities");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe(`${baseUrl}/models`);
    expect(calls[0]?.body).toBeUndefined();
  });

  it("encodes the model path parameter for the domain analyze endpoint", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ requestId: "r", result: { celebrities: [] } }));
    const client = createClient({ baseUrl, fetch });

    const result = await client.analyzeImageByDomain(image, { language: "en", model: "celebrities" });

    expect(result.requestId).toBe("r");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v2.1/models/celebrities/analyze");
    expect(url.searchParams.get("language")).toBe("en");
  });

  it("rejects path parameters containing traversal sequences", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch });

    const error = await client.analyzeImageByDomain(image, { model: "../admin" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });

  it("sends the stream overload with octet-stream content and the literal overload query", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ requestId: "s-1", objects: [] }));
    const client = createClient({ baseUrl, fetch });

    const result = await client.detectObjectsInStream(new Uint8Array([1, 2, 3]));

    expect(result.requestId).toBe("s-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v2.1/detect");
    expect(url.searchParams.get("overload")).toBe("stream");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/octet-stream");
  });

  it("returns raw bytes for the thumbnail binary endpoints", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(new Uint8Array([9, 8, 7]), {
          headers: { "Content-Type": "image/png" },
          status: 200,
        }),
    );
    const client = createClient({ baseUrl, fetch });

    const result = await client.generateThumbnail(image, { height: 100, smartCropping: true, width: 200 });

    expect(result.contentType).toBe("image/png");
    expect(Array.from(result.bytes)).toEqual([9, 8, 7]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("width")).toBe("200");
    expect(url.searchParams.get("height")).toBe("100");
    expect(url.searchParams.get("smartCropping")).toBe("true");
  });

  it("retries 503 then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response(JSON.stringify({ code: "InternalServerError", message: "busy" }), { status: 503 })
        : jsonResponse({ language: "en", regions: [] }),
    );
    const client = createClient({ baseUrl, baseDelayMs: 1, fetch });

    const result = await client.recognizePrintedText(image, { detectOrientation: true, language: "en" });

    expect(result.language).toBe("en");
    expect(calls).toHaveLength(2);
  });

  it("honours Retry-After on 429 and then succeeds", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : jsonResponse({ requestId: "after", tags: [] }),
    );
    const client = createClient({ baseUrl, baseDelayMs: 1, fetch });

    const result = await client.tagImage(image);

    expect(result.requestId).toBe("after");
    expect(calls).toHaveLength(2);
  });

  it("surfaces the API error message for non-retryable failures", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response(JSON.stringify({ code: "InvalidImageUrl", message: "bad url" }), { status: 400 }),
    );
    const client = createClient({ baseUrl, baseDelayMs: 1, fetch });

    const error = await client.analyzeImage(image).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).message).toBe("bad url");
    expect(calls).toHaveLength(1);
  });

  it("aborts a request that exceeds the timeout", async () => {
    const client = new ComputerVisionClient({
      baseUrl,
      fetch: hangingFetch,
      maxRetries: 0,
      timeoutMs: 5,
    });

    const error = await client.listModels().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).name).toBe("AbortError");
  });

  it("rejects unsafe base URLs (SSRF guard)", async () => {
    const client = createClient({ baseUrl: "ftp://cv.example.test" });

    const error = await client.listModels().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("Unsupported protocol");
  });

  it("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    const error = await client.listModels().catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).toContain("CRLF");
  });
});

describe("MCP_TOOLS", () => {
  it("covers every endpoint with a strict schema and handler", () => {
    const mcpKeys = MCP_TOOLS.map((t) => `${t.method} ${t.path}`).sort();
    const sdkKeys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
  });

  it("invokes the SDK through a tool handler", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ requestId: "mcp-1", tags: [] }));
    const client = createClient({ baseUrl, fetch });
    const server = createMcpServer(client);

    const result = await server.callTool("tag_image", { image, language: "es" });

    expect(result).toEqual({ requestId: "mcp-1", tags: [] });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v2.1/tag");
    expect(url.searchParams.get("language")).toBe("es");
  });

  it("decodes base64 image payloads for stream tools", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ requestId: "stream-1" }));
    const client = createClient({ baseUrl, fetch });
    const payload = btoa(String.fromCharCode(4, 5, 6));

    const result = await callTool(client, "get_area_of_interest_in_stream", {
      image: { base64: payload },
    });

    expect(result).toEqual({ requestId: "stream-1" });
    expect(decodeImage({ base64: payload })).toEqual(new Uint8Array([4, 5, 6]));
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/vision/v2.1/areaOfInterest");
    expect(url.searchParams.get("overload")).toBe("stream");
  });

  it("rejects invalid arguments before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl, fetch });

    const error = await callTool(client, "generate_thumbnail", { height: 0, image, width: 5000 }).catch(
      (err: unknown) => err,
    );

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("rejects unknown tool names", async () => {
    const client = createClient({ baseUrl });
    const error = await callTool(client, "nope", {}).catch((err: unknown) => err);
    expect((error as Error).message).toBe("Unknown MCP tool: nope");
  });
});
