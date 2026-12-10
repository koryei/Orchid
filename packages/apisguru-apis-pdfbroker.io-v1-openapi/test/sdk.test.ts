import { describe, expect, test } from "bun:test";
import { ApiError, PdfBrokerClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  PdfConcatInput,
  PdfIsUpInput,
  WkHtmlToPdfInput,
  createPdfIsUpTool,
  createPdfToImageTool,
  createXslFoWithTransformTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  authorization: string | null;
  body: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200, contentType = "application/json"): Response {
  return new Response(body, { status, headers: { "Content-Type": contentType } });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      contentType: headers.get("content-type"),
      authorization: headers.get("authorization"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ errorMessage: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all seven PdfBroker operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(7);
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual([
      "GET /api/pdf",
      "POST /api/pdf/pdfconcat",
      "POST /api/pdf/pdftoimage",
      "POST /api/pdf/pdfwritestring",
      "POST /api/pdf/wkhtmltopdf",
      "POST /api/pdf/xslfo",
      "POST /api/pdf/xslfowithtransform",
    ]);
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS exposes one executable tool per endpoint with a Zod schema", () => {
    expect(MCP_TOOLS.length).toBe(7);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find((entry) => entry.method === endpoint.method && entry.path === endpoint.path);
      expect(tool).toBeDefined();
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
    expect(findTool("pdf_is_up")?.path).toBe("/api/pdf");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("PdfBrokerClient", () => {
  test("pdfIsUp issues GET /api/pdf against the configured base url", async () => {
    const mock = makeFetch([jsonResponse({ pdfFileBase64String: null, errorMessage: null })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    const result = await client.pdfIsUp();

    expect(result.errorMessage).toBeNull();
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("https://example.test/api/pdf");
  });

  test("pdfConcat posts a JSON body and returns the base64 pdf", async () => {
    const mock = makeFetch([jsonResponse({ pdfFileBase64String: "JVBERi0xLjQ=", errorMessage: null })]);
    const client = new PdfBrokerClient({ fetch: mock.fetch });
    const result = await client.pdfConcat({ pdfDocumentsAsBase64String: ["QQ==", "Qg=="] });

    expect(result.pdfFileBase64String).toBe("JVBERi0xLjQ=");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://api.pdfbroker.io/api/pdf/pdfconcat");
    expect(call?.contentType).toBe("application/json");
    expect(call?.body).toBe(JSON.stringify({ pdfDocumentsAsBase64String: ["QQ==", "Qg=="] }));
  });

  test("pdfToImage accepts multipart form data without forcing a JSON content type", async () => {
    const mock = makeFetch([jsonResponse({ imageBase64String: "data:image/png;base64,AAA" })]);
    const client = createClient({ fetch: mock.fetch });
    const form = new FormData();
    form.append("pdfdocument", new Blob([new Uint8Array([1, 2, 3])]), "doc.pdf");
    form.append("options", JSON.stringify({ pageNumber: 1 }));

    const result = await client.pdfToImage(form);
    expect(result.imageBase64String).toContain("data:image/png");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBeNull();
  });

  test("pdfWriteString forwards bearer auth and the write-string payload", async () => {
    const mock = makeFetch([jsonResponse({ pdfFileBase64String: "AAAA", errorMessage: null })]);
    const client = createClient({ fetch: mock.fetch, accessToken: "token-123" });
    await client.pdfWriteString({
      pdfFileBase64String: "QQ==",
      options: { text: "hello", pageNumber: 1, textColor: { r: 1, g: 2, b: 3 } },
    });

    const call = mock.calls[0];
    expect(call?.authorization).toBe("Bearer token-123");
    expect(call?.url).toBe("https://api.pdfbroker.io/api/pdf/pdfwritestring");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      pdfFileBase64String: "QQ==",
      options: { text: "hello", pageNumber: 1, textColor: { r: 1, g: 2, b: 3 } },
    });
  });

  test("wkHtmlToPdf and xslFo hit their dedicated paths", async () => {
    const mock = makeFetch([jsonResponse({ pdfFileBase64String: "AAA" }), jsonResponse({ pdfFileBase64String: "BBB" })]);
    const client = createClient({ fetch: mock.fetch });
    const first = await client.wkHtmlToPdf({
      url: "https://www.pdfbroker.io",
      wkHtmlToPdfArguments: { grayscale: "" },
    });
    const second = await client.xslFo({ foDocumentBase64String: "QQ==", metadata: { title: "t" } });

    expect(first.pdfFileBase64String).toBe("AAA");
    expect(second.pdfFileBase64String).toBe("BBB");
    expect(mock.calls[0]?.url).toBe("https://api.pdfbroker.io/api/pdf/wkhtmltopdf");
    expect(mock.calls[1]?.url).toBe("https://api.pdfbroker.io/api/pdf/xslfo");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ errorMessage: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ pdfFileBase64String: "OK" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.xslFoWithTransform({
      foDocumentBase64String: "QQ==",
      xmlDataDocumentBase64String: "Qg==",
    });

    expect(result.pdfFileBase64String).toBe("OK");
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response before giving up", async () => {
    const mock = makeFetch([
      jsonResponse({ errorMessage: "unavailable" }, 503),
      jsonResponse({ errorMessage: "unavailable" }, 503),
      jsonResponse({ pdfFileBase64String: "OK" }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.pdfIsUp();

    expect(result.pdfFileBase64String).toBe("OK");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 400 response without retrying", async () => {
    const mock = makeFetch([jsonResponse({ statusCode: 400, errorMessage: "bad input" }, 400)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.pdfConcat({ pdfDocumentsAsBase64String: ["QQ=="] })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a successful response carries malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.pdfIsUp()).rejects.toBeInstanceOf(ApiError);
  });

  test("returns raw pdf bytes as text when the response is application/pdf", async () => {
    const mock = makeFetch([rawResponse("%PDF-1.4 binary", 200, "application/pdf")]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.pdfIsUp();

    expect(typeof result).toBe("string");
  });

  test("rejects a base url with an unsupported protocol", async () => {
    const mock = makeFetch([]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" });

    await expect(client.pdfIsUp()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects header values containing CRLF sequences", async () => {
    const mock = makeFetch([]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.pdfIsUp()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("pdf_is_up handler validates input and calls the SDK client", async () => {
    const mock = makeFetch([jsonResponse({ pdfFileBase64String: null })]);
    const tool = createPdfIsUpTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.pdfFileBase64String).toBeNull();
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toBe("https://api.pdfbroker.io/api/pdf");
  });

  test("pdf_to_image handler posts the validated payload", async () => {
    const mock = makeFetch([jsonResponse({ imageBase64String: "data:image/png;base64,AAA" })]);
    const tool = createPdfToImageTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      pdfFileBase64String: "QQ==",
      options: { pageNumber: 2, imageFormat: "image/png", jpegQuality: 80 },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.imageBase64String).toContain("data:image/png");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({
      pdfFileBase64String: "QQ==",
      options: { pageNumber: 2, imageFormat: "image/png", jpegQuality: 80 },
    });
  });

  test("xsl_fo_with_transform handler requires both documents", async () => {
    const mock = makeFetch([jsonResponse({ pdfFileBase64String: "PDF" })]);
    const tool = createXslFoWithTransformTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({
      foDocumentBase64String: "QQ==",
      xmlDataDocumentBase64String: "Qg==",
      metadata: { keywords: ["pdf", "api"], enablePrinting: true },
    });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.pdfFileBase64String).toBe("PDF");
    expect(mock.calls[0]?.url).toBe("https://api.pdfbroker.io/api/pdf/xslfowithtransform");
  });

  test("schemas reject invalid or unknown input", () => {
    expect(PdfIsUpInput.safeParse({ unexpected: true }).success).toBe(false);
    expect(PdfConcatInput.safeParse({ pdfDocumentsAsBase64String: [] }).success).toBe(false);
    expect(PdfConcatInput.safeParse({ pdfDocumentsAsBase64String: ["QQ=="] }).success).toBe(true);
    expect(WkHtmlToPdfInput.safeParse({}).success).toBe(false);
    expect(WkHtmlToPdfInput.safeParse({ url: "https://www.pdfbroker.io" }).success).toBe(true);
    expect(WkHtmlToPdfInput.safeParse({ htmlBase64String: "PGh0bWw+" }).success).toBe(true);
  });

  test("handler rejects input that fails schema validation before any request", async () => {
    const mock = makeFetch([]);
    const tool = createPdfToImageTool({ fetch: mock.fetch });

    await expect(tool.handler({ pdfFileBase64String: "" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });
});
