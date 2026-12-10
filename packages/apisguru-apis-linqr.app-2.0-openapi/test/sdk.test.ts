import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_SERVER, MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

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
    const rawBody = init?.body;
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof rawBody === "string" ? rawBody : null,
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

function png(): Response {
  return new Response(new Uint8Array([137, 80, 78, 71]), {
    status: 200,
    headers: { "Content-Type": "image/png" },
  });
}

const IMAGE_META = {
  id: "b550f00b-c9b2-4352-8769-679bc504cf42",
  source: "example.png",
  size: 13212,
  created: "2024-01-01T00:00:00Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /batch/qrcode",
      "GET /images",
      "POST /images",
      "DELETE /images/{id}",
      "GET /images/{id}",
      "POST /qrcode",
      "POST /qrcode/contact",
      "POST /qrcode/crypto",
      "POST /qrcode/email",
      "POST /qrcode/geo",
      "POST /qrcode/phone",
      "POST /qrcode/sms",
      "POST /qrcode/text",
      "POST /qrcode/wifi",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("imageListAll returns stored image metadata", async () => {
    const { fetch, calls } = mockFetch(() => json([IMAGE_META]));
    const client = new OrchidClient({ fetch });
    const images = await client.imageListAll();
    expect(images).toEqual([IMAGE_META]);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://linqr.app/images");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("qrCodeText posts JSON and returns binary image bytes", async () => {
    const { fetch, calls } = mockFetch(() => png());
    const client = createClient({ fetch, headers: { "X-RapidAPI-Key": "test-key" } });
    const result = await client.qrCodeText({
      data: "https://linqr.app",
      size: { width: 200, quiet_zone: 4, error_correction: "M" },
      output: { filename: "qrcode", format: "svg" },
    });
    expect(result.contentType).toBe("image/png");
    expect([...result.bytes]).toEqual([137, 80, 78, 71]);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://linqr.app/qrcode/text");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("X-RapidAPI-Key")).toBe("test-key");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      data: "https://linqr.app",
      size: { width: 200, quiet_zone: 4, error_correction: "M" },
      output: { filename: "qrcode", format: "svg" },
    });
  });

  test("imageList encodes the path parameter and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(IMAGE_META));
    const client = new OrchidClient({ fetch, baseUrl: "https://proxy.example.test/v2/" });
    const meta = await client.imageList("a b/c");
    expect(meta.id).toBe(IMAGE_META.id);
    expect(calls[0]?.url).toBe("https://proxy.example.test/v2/images/a%20b%2Fc");
  });

  test("imageDelete resolves on 204 with no body", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ fetch });
    await expect(client.imageDelete(IMAGE_META.id)).resolves.toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe(`https://linqr.app/images/${IMAGE_META.id}`);
  });

  test("imageUpload sends multipart form data", async () => {
    const { fetch, calls } = mockFetch(() => json(IMAGE_META));
    const client = new OrchidClient({ fetch });
    const meta = await client.imageUpload(new Uint8Array([1, 2, 3]), "logo.png");
    expect(meta).toEqual(IMAGE_META);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("qrCodeBatch requests an archive", async () => {
    const { fetch, calls } = mockFetch(
      () =>
        new Response(new Uint8Array([80, 75]), {
          status: 200,
          headers: { "Content-Type": "application/zip" },
        })
    );
    const client = new OrchidClient({ fetch });
    const archive = await client.qrCodeBatch({
      items: [{ data: "https://linqr.app" }],
      output: { filename: "qrcodes", format: "zip" },
    });
    expect(archive.contentType).toBe("application/zip");
    expect(archive.bytes.byteLength).toBe(2);
    expect(calls[0]?.headers.get("Accept")).toContain("application/zip");
  });

  test("retries 503 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ detail: "busy" }, 503, { "Retry-After": "0" }) : json([IMAGE_META])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.imageListAll()).resolves.toEqual([IMAGE_META]);
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError with status and body once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "boom" }, 500));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.qrCodeText({ data: "x" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toEqual({ detail: "boom" });
    }
    expect(calls).toHaveLength(1);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ detail: "invalid" }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.qrCodeWifi({ data: { ssid: "" } })).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.imageListAll()).rejects.toThrow("Malformed JSON response");
  });

  test("propagates caller aborts", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.imageListAll({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json([]));
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/images")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.imageListAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.inputSchema.safeParse({ __unexpected: true }).success).toBe(false);
    }
  });

  test("generate_text_qr_code handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => png());
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "generate_text_qr_code");
    if (!tool) {
      throw new Error("generate_text_qr_code tool missing");
    }
    const result = await tool.handler({ data: "hello" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[binary 4 bytes, image/png]");
    expect(calls[0]?.url).toBe("https://linqr.app/qrcode/text");
  });

  test("get_image and delete_image route through the server", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith(IMAGE_META.id) && calls.length === 1
        ? json(IMAGE_META)
        : new Response(null, { status: 204 })
    );
    const server = createMcpServer(new OrchidClient({ fetch }));
    const found = await server.callTool("get_image", { id: IMAGE_META.id });
    expect(found.isError).toBeUndefined();
    expect(found.content[0]?.text).toBe(JSON.stringify(IMAGE_META));
    const removed = await server.callTool("delete_image", { id: IMAGE_META.id });
    expect(removed.isError).toBeUndefined();
    expect(removed.content[0]?.text).toBe(JSON.stringify({ deleted: IMAGE_META.id }));
    expect(calls[1]?.method).toBe("DELETE");
  });

  test("validates input before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => png());
    const server = createMcpServer(new OrchidClient({ fetch }));
    const badId = await server.callTool("get_image", { id: "not-a-uuid" });
    expect(badId.isError).toBe(true);
    const badGeo = await server.callTool("generate_geo_qr_code", { data: { latitude: 200, longitude: 0 } });
    expect(badGeo.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ detail: "unauthorized" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("generate_wifi_qr_code", {
      data: { ssid: "net", password: "secret", security: "WPA" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("upload_image decodes base64 and posts multipart", async () => {
    const { fetch, calls } = mockFetch(() => json(IMAGE_META));
    const server = MCP_SERVER;
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "upload_image");
    if (!tool) {
      throw new Error("upload_image tool missing");
    }
    const result = await tool.handler({
      image_base64: btoa("123"),
      filename: "logo.png",
      content_type: "image/png",
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://linqr.app/images");
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  });
});
