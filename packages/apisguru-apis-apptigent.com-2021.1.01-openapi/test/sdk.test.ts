import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PowerToolsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null;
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
      body: init?.body ?? null,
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
    expect(SDK_ENDPOINTS.length).toBeGreaterThanOrEqual(80);
    expect(SDK_ENDPOINTS.every((entry) => entry.method === "POST")).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.path)).size).toBe(SDK_ENDPOINTS.length);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(SDK_ENDPOINTS.length);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "POST",
      path: "/AddToCollection",
      operationId: "AddToCollection",
    });
    expect(SDK_ENDPOINTS.at(-1)).toEqual({
      method: "POST",
      path: "/XMLtoJSON",
      operationId: "XmlToJson",
    });
  });
});

describe("PowerToolsClient", () => {
  test("posts JSON to the documented base URL with the API key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: 6 }));
    const client = new PowerToolsClient({ fetch, clientId: "client-id" });
    const sum = await client.calculateSum({ decimals: 2, input: [1, 2, 3] });
    expect(sum.result).toBe(6);
    expect(calls[0]?.url).toBe("https://connect.apptigent.com/api/utilities/CalculateSum");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-IBM-Client-Id")).toBe("client-id");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ decimals: 2, input: [1, 2, 3] });
  });

  test("omits the body when no input is supplied", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "guid" }));
    const client = createClient({ fetch });
    const guid = await client.generateGuid();
    expect(guid.result).toBe("guid");
    expect(calls[0]?.body).toBeNull();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
    expect(calls[0]?.headers.get("X-IBM-Client-Id")).toBeNull();
  });

  test("sends multipart form data for the image endpoints", async () => {
    const { fetch, calls } = mockFetch(() => new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const client = new PowerToolsClient({ fetch });
    const image = await client.flipImage({ file: "raw-bytes", orientation: "Vertical" });
    expect(Array.from(image)).toEqual([1, 2, 3]);
    expect(calls[0]?.url).toBe("https://connect.apptigent.com/api/utilities/FlipImage");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("orientation")).toBe("Vertical");
    expect(form.get("file")).toBe("raw-bytes");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("decodes binary payloads from the QR code endpoint", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([137, 80, 78, 71]), { status: 200 }));
    const client = new PowerToolsClient({ fetch });
    const png = await client.generateQrCode({ input: "hello", payload: "Plain Text (string)" });
    expect(png.length).toBe(4);
    expect(png[0]).toBe(137);
  });

  test("rejects unsafe paths and unsupported protocols", () => {
    const client = new PowerToolsClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("/../etc/passwd")).toThrow("Unsafe path");
    expect(() => client.buildUrl("/CalculateSum?x=1")).toThrow("Unsafe path");
    expect(() => new PowerToolsClient({ baseUrl: "ftp://example.test/api" }).buildUrl("/A")).toThrow(
      "Unsupported protocol"
    );
    expect(
      new PowerToolsClient({ baseUrl: "https://example.test/api/utilities/" }).buildUrl("/CalculateSum").toString()
    ).toBe("https://example.test/api/utilities/CalculateSum");
  });

  test("retries 429 honouring Retry-After then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ result: 0 }, 429, { "Retry-After": "0" }) : json({ result: 2 })
    );
    const client = new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.calculateAbsolute({ decimals: 0, input: -2 })).resolves.toEqual({ result: 2 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "down" }, 503));
    const client = new PowerToolsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.calculateSine({ decimals: 2, input: 1 }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ result: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "bad input" }, 400));
    const client = new PowerToolsClient({ fetch, maxRetries: 3 });
    await expect(client.calculateTangent({ decimals: 2, input: 1 })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PowerToolsClient({ fetch, maxRetries: 0 });
    await expect(client.calculateMedian({ decimals: 2, input: [1, 2] })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("rejects CRLF header injection", async () => {
    const client = new PowerToolsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.calculateVariance({ decimals: 2, input: [1, 2] })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("forwards the caller abort signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new PowerToolsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.calculateCosine({ decimals: 2, input: 0 }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    expect(new Set(MCP_TOOLS.map((tool) => tool.name)).size).toBe(MCP_TOOLS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("calculate_sum handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ result: 10 }));
    const tools = createMcpTools(new PowerToolsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "calculate_sum");
    if (!tool) {
      throw new Error("calculate_sum tool missing");
    }
    const result = await tool.handler({ decimals: 2, input: [1, 2, 3, 4] });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"result\":10}");
  });

  test("encode_string validates input and reports HTTP failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "denied" }, 401));
    const server = createMcpServer(new PowerToolsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("encode_string", { source: 42 });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("encode_string", { source: "The brown cow" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("convert_case and split_string handlers run end to end", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/ConvertCase") ? json({ result: "THE BROWN COW" }) : json({ data: ["a", "b"] })
    );
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const upper = await server.callTool("convert_case", { alphacase: "Upper", input: "the brown cow" });
    expect(upper.isError).toBeUndefined();
    expect(JSON.parse(upper.content[0]?.text ?? "{}").result).toBe("THE BROWN COW");
    const split = await server.callTool("split_string", { input: "a,b", characters: "," });
    expect(JSON.parse(split.content[0]?.text ?? "{}").data).toEqual(["a", "b"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/api/utilities/ConvertCase",
      "/api/utilities/SplitString",
    ]);
    const rejected = await server.callTool("convert_case", { alphacase: "Upper" });
    expect(rejected.isError).toBe(true);
  });

  test("binary tools return base64 text and unknown tools error out", async () => {
    const { fetch } = mockFetch(() => new Response(new Uint8Array([104, 105]), { status: 200 }));
    const server = createMcpServer(new PowerToolsClient({ fetch }));
    const file = await server.callTool("string_to_file", {
      input: "hello",
      filename: "test",
      extension: "TXT",
    });
    expect(file.isError).toBeUndefined();
    expect(JSON.parse(file.content[0]?.text ?? "{}")).toEqual({ byteLength: 2, base64: "aGk=" });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-apptigent.com-2021.1.01-openapi");
    expect(server.version).toBe("2021.1.01");
  });
});
