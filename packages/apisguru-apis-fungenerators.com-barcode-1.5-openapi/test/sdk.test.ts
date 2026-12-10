import { describe, expect, test } from "bun:test";
import {
  API_SECRET_HEADER,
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

const TYPES_PAYLOAD = {
  success: { total: 28 },
  contents: { types: { C39: "Code 39", C128: "Code 128 (Standard)", EAN13: "EAN-13" } },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /barcode/decode",
      "GET /barcode/decode/types",
      "GET /barcode/encode",
      "GET /barcode/encode/types",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getEncodeTypes decodes the types envelope and sends the API secret header", async () => {
    const { fetch, calls } = mockFetch(() => json(TYPES_PAYLOAD));
    const client = new OrchidClient({ fetch, apiSecret: "client-secret" });
    const result = await client.getEncodeTypes();
    expect(result.contents?.types?.C39).toBe("Code 39");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/barcode/encode/types");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get(API_SECRET_HEADER)).toBe("client-secret");
  });

  test("getDecodeTypes hits /barcode/decode/types without a secret when none configured", async () => {
    const { fetch, calls } = mockFetch(() => json(TYPES_PAYLOAD));
    const client = createClient({ fetch });
    await client.getDecodeTypes();
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/barcode/decode/types");
    expect(calls[0]?.headers.get(API_SECRET_HEADER)).toBeNull();
  });

  test("encodeBarcode forwards every query parameter", async () => {
    const payload = {
      success: { total: 1 },
      contents: [{ encoding: "base64", format: "png", content: "iVBORw0KGgo=" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiSecret: "client-secret" });
    const result = await client.encodeBarcode({
      number: "234567",
      barcodeformat: "C128",
      outputformat: "svg",
      widthfactor: 2,
      totalheight: 80,
    });
    expect(result.contents?.[0]?.format).toBe("png");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/barcode/encode");
    expect(url.searchParams.get("number")).toBe("234567");
    expect(url.searchParams.get("barcodeformat")).toBe("C128");
    expect(url.searchParams.get("outputformat")).toBe("svg");
    expect(url.searchParams.get("widthfactor")).toBe("2");
    expect(url.searchParams.get("totalheight")).toBe("80");
    expect(calls[0]?.headers.get(API_SECRET_HEADER)).toBe("client-secret");
  });

  test("encodeBarcode omits undefined optional parameters and honours a per-call secret", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 }, contents: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/", apiSecret: "a" });
    await client.encodeBarcode({ number: "12345", apiSecret: "call-secret" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/barcode/encode");
    expect(url.searchParams.has("barcodeformat")).toBe(false);
    expect(url.searchParams.has("totalheight")).toBe(false);
    expect(calls[0]?.headers.get(API_SECRET_HEADER)).toBe("call-secret");
  });

  test("decodeBarcode posts a urlencoded form body", async () => {
    const payload = {
      success: { total: 1 },
      contents: [{ value: 234567, format: "C39", content_type: "number" }],
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch, apiSecret: "secret" });
    const result = await client.decodeBarcode({ barimage: "image-bytes" });
    expect(result.contents?.[0]?.value).toBe(234567);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("barimage=image-bytes");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/barcode/decode");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { message: "slow down" } }, 429, { "Retry-After": "0" }) : json(TYPES_PAYLOAD)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getEncodeTypes()).resolves.toEqual(TYPES_PAYLOAD);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getEncodeTypes().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDecodeTypes()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getEncodeTypes()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getEncodeTypes({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/barcode/encode")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ headers: { "X-Test": "a\r\nInjected: 1" } });
    return expect(client.getEncodeTypes()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /barcode/decode",
      "GET /barcode/decode/types",
      "GET /barcode/encode",
      "GET /barcode/encode/types",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_encode_types handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(TYPES_PAYLOAD));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_encode_types");
    if (!tool) {
      throw new Error("get_encode_types tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").success.total).toBe(28);
  });

  test("encode_barcode validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { code: 401, message: "Unauthorized" } }, 401)
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("encode_barcode", { number: "", outputformat: "bmp" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("encode_barcode", { number: "12345" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("decode_barcode handler runs through the server dispatcher", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: [{ value: "234567", format: "C39" }] })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("decode_barcode", { barimage: "png-bytes" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.body).toBe("barimage=png-bytes");
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
