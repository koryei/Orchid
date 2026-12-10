import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DocConverterClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: FormData | null;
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
      body: init?.body instanceof FormData ? init.body : null,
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

const svgPayload = {
  blob_name: "converted/deck.svg",
  blob_url: "https://api.presalytics.io/doc-converter/blobs/deck.svg",
};

const pptxBytes = new Uint8Array([80, 75, 3, 4, 20, 0, 0, 0]);
const pptxBase64 = btoa(String.fromCharCode(...pptxBytes));

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "POST /svgconvert",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DocConverterClient", () => {
  test("svgconvert posts a multipart body to /svgconvert", async () => {
    const { fetch, calls } = mockFetch(() => json(svgPayload));
    const client = new DocConverterClient({ fetch });
    const result = await client.svgconvert(pptxBytes, { filename: "deck.pptx" });
    expect(result.blob_name).toBe("converted/deck.svg");
    expect(result.blob_url).toBe(svgPayload.blob_url);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.presalytics.io/doc-converter/svgconvert");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    const file = calls[0]?.body?.get("file");
    expect(file instanceof Blob).toBe(true);
    if (file instanceof Blob) {
      expect(file.size).toBe(pptxBytes.byteLength);
      expect(file.type).toBe(
        "application/vnd.openxmlformats-officedocument.presentationml.presentation"
      );
    }
  });

  test("svgconvert accepts Blob and ArrayBuffer payloads and sends the bearer token", async () => {
    const { fetch, calls } = mockFetch(() => json(svgPayload));
    const client = createClient({ fetch, apiKey: "token-123" });
    await client.svgconvert(new Blob([pptxBytes], { type: "application/octet-stream" }), {
      filename: "deck.pptx",
      contentType: "application/octet-stream",
    });
    await client.svgconvert(pptxBytes.buffer as ArrayBuffer, { filename: "deck2.pptx" });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-123");
    const first = calls[0]?.body?.get("file");
    expect(first instanceof Blob ? first.type : "").toBe("application/octet-stream");
  });

  test("rejects empty payloads and unsafe file names before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json(svgPayload));
    const client = new DocConverterClient({ fetch });
    await expect(client.svgconvert(new Uint8Array([]))).rejects.toThrow("must not be empty");
    await expect(client.svgconvert(pptxBytes, { filename: "../escape.pptx" })).rejects.toThrow(
      "Unsafe file name"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects unsupported protocols", () => {
    expect(() => new DocConverterClient({ baseUrl: "ftp://example.test" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new DocConverterClient({ baseUrl: "file:///tmp/api" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("normalizes a trailing slash on the base URL", () => {
    const client = new DocConverterClient({ baseUrl: "https://example.test/doc-converter/" });
    expect(client.buildUrl("/svgconvert").toString()).toBe(
      "https://example.test/doc-converter/svgconvert"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(svgPayload)
    );
    const client = new DocConverterClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.svgconvert(pptxBytes)).resolves.toEqual(svgPayload);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DocConverterClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.svgconvert(pptxBytes).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 415 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "invalid file type" }, 415));
    const client = new DocConverterClient({ fetch, maxRetries: 3 });
    await expect(client.svgconvert(pptxBytes)).rejects.toThrow("HTTP 415");
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new DocConverterClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.svgconvert(pptxBytes, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new DocConverterClient({
      fetch: mockFetch(() => json(svgPayload)).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.svgconvert(pptxBytes)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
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

  test("svgconvert handler decodes base64 and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(svgPayload));
    const tools = createMcpTools(new DocConverterClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "svgconvert");
    if (!tool) {
      throw new Error("svgconvert tool missing");
    }
    const result = await tool.handler({
      document: pptxBase64,
      filename: "deck.pptx",
      contentType: "application/octet-stream",
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(svgPayload);
    expect(calls).toHaveLength(1);
    const file = calls[0]?.body?.get("file");
    expect(file instanceof Blob ? file.size : 0).toBe(pptxBytes.byteLength);
  });

  test("svgconvert validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 400));
    const server = createMcpServer(new DocConverterClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("svgconvert", { document: "not base64!" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("svgconvert", { document: pptxBase64 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(
      new DocConverterClient({ fetch: mockFetch(() => json(svgPayload)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-presalytics.io-converter-0.1-openapi");
    expect(server.version).toBe("0.1");
  });
});
