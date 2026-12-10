import { describe, expect, test } from "bun:test";
import {
  Api2PdfClient,
  ApiError,
  SDK_ENDPOINTS,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  createMcpServer,
  createTools,
  findTool,
  mergeInput,
  zebraInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  authorization: string | null;
  contentType: string | null;
  body: string | null;
}

const SUCCESS = {
  pdf: "https://link-to-your-pdf",
  success: true,
  mbIn: 0.06463,
  mbOut: 0.73327,
  cost: 0.0007979,
};

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      authorization: headers.get("Authorization"),
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ reason: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers all 9 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS.length).toBe(9);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toContain("GET /chrome/url");
    expect(keys).toContain("POST /chrome/url");
    expect(keys).toContain("POST /chrome/html");
    expect(keys).toContain("POST /libreoffice/convert");
    expect(keys).toContain("POST /merge");
    expect(keys).toContain("POST /wkhtmltopdf/html");
    expect(keys).toContain("GET /wkhtmltopdf/url");
    expect(keys).toContain("POST /wkhtmltopdf/url");
    expect(keys).toContain("GET /zebra");
  });

  test("MCP_TOOLS covers the same 9 operations with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(9);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("merge_pdfs")?.path).toBe("/merge");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("Api2PdfClient", () => {
  test("chromeFromHtml posts JSON with the Authorization header", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "secret-key" });
    const result = await client.chromeFromHtml({ html: "<p>Hello World</p>", inlinePdf: true });

    expect(result.pdf).toBe("https://link-to-your-pdf");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.authorization).toBe("secret-key");
    expect(call?.contentType).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ html: "<p>Hello World</p>", inlinePdf: true });
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://v2018.api2pdf.com");
    expect(url.pathname).toBe("/chrome/html");
  });

  test("chromeFromUrlGET sends url and output as query parameters with apikey", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://example.test" });
    await client.chromeFromUrlGET({ url: "https://www.github.com", output: "json", apikey: "query-key" });

    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.authorization).toBeNull();
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/chrome/url");
    expect(url.searchParams.get("url")).toBe("https://www.github.com");
    expect(url.searchParams.get("output")).toBe("json");
    expect(url.searchParams.get("apikey")).toBe("query-key");
  });

  test("chromeFromUrlPost sends the request body as JSON", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    await client.chromeFromUrlPost({
      url: "https://www.github.com",
      options: { landscape: "true", printBackground: false },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      url: "https://www.github.com",
      options: { landscape: "true", printBackground: false },
    });
  });

  test("libreConvert and merge target their own paths", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS), jsonResponse(SUCCESS)]);
    const client = new Api2PdfClient({ fetch: mock.fetch, apiKey: "k" });
    await client.libreConvert({ url: "https://example.test/doc.docx" });
    await client.merge({ urls: ["a.pdf", "b.pdf"], fileName: "merged.pdf" });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/libreoffice/convert");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/merge");
    expect(JSON.parse(mock.calls[1]?.body ?? "{}")).toEqual({ urls: ["a.pdf", "b.pdf"], fileName: "merged.pdf" });
  });

  test("wkhtmltopdfFromHtml and wkhtmltopdfFromUrlPost hit the wkhtmltopdf paths", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS), jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    await client.wkhtmltopdfFromHtml({ html: "<h1>Hi</h1>", options: { pageSize: "A4" } });
    await client.wkhtmltopdfFromUrlPost({ url: "https://example.test", options: { orientation: "landscape" } });

    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/wkhtmltopdf/html");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/wkhtmltopdf/url");
    expect(mock.calls[0]?.authorization).toBe("k");
  });

  test("wkhtmltopdfFromUrlGET uses the query string apikey", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch });
    await client.wkhtmltopdfFromUrlGET({ url: "https://example.test", apikey: "query-key" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/wkhtmltopdf/url");
    expect(url.searchParams.get("apikey")).toBe("query-key");
  });

  test("zebraGET returns the raw barcode payload with query parameters", async () => {
    const png = "\u0089PNG-binary-placeholder";
    const mock = makeFetch([new Response(png, { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    const result = await client.zebraGET({ format: "QR_CODE", value: "hello", showlabel: true, height: 200, width: 200 });

    expect(result).toBe(png);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/zebra");
    expect(url.searchParams.get("format")).toBe("QR_CODE");
    expect(url.searchParams.get("value")).toBe("hello");
    expect(url.searchParams.get("showlabel")).toBe("true");
    expect(url.searchParams.get("height")).toBe("200");
    expect(url.searchParams.get("width")).toBe("200");
    expect(url.searchParams.get("apikey")).toBe("k");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ reason: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(SUCCESS),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.chromeFromHtml({ html: "<p>x</p>" });

    expect(result.success).toBe(true);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ reason: "unavailable" }, 503),
      jsonResponse({ reason: "unavailable" }, 503),
      jsonResponse(SUCCESS),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.merge({ urls: ["a.pdf"] });

    expect(result.pdf).toBe("https://link-to-your-pdf");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ reason: "bad key", success: false }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.chromeFromHtml({ html: "<p>x</p>" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response contains malformed JSON", async () => {
    const mock = makeFetch([new Response("{not json", { status: 200 })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.chromeFromUrlPost({ url: "https://example.test" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.chromeFromHtml({ html: "<p>x</p>" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.chromeFromHtml({ html: "<p>x</p>" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("every tool handler validates input and calls the matching SDK method", async () => {
    const responses = MCP_TOOLS.map(() => jsonResponse(SUCCESS));
    const mock = makeFetch(responses);
    const server = createMcpServer({ fetch: mock.fetch, apiKey: "k" });
    const argsByTool: Record<string, unknown> = {
      chrome_from_html: { html: "<p>x</p>" },
      chrome_from_url_get: { url: "https://example.test" },
      chrome_from_url_post: { url: "https://example.test" },
      libreoffice_convert: { url: "https://example.test/doc.docx" },
      merge_pdfs: { urls: ["a.pdf", "b.pdf"] },
      wkhtmltopdf_from_html: { html: "<p>x</p>" },
      wkhtmltopdf_from_url_get: { url: "https://example.test" },
      wkhtmltopdf_from_url_post: { url: "https://example.test" },
      zebra_barcode: { format: "CODE_39", value: "abc" },
    };

    for (const tool of MCP_TOOLS) {
      const result = await server.callTool(tool.name, argsByTool[tool.name]);
      expect(result).toBeDefined();
    }
    expect(mock.calls.length).toBe(MCP_TOOLS.length);
    const calledKeys = mock.calls.map((call) => {
      const url = new URL(call.url);
      return `${call.method} ${url.pathname}`;
    });
    expect(calledKeys.sort()).toEqual(
      MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()
    );
  });

  test("tool handlers reject invalid input before any HTTP call", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const tools = createTools(new Api2PdfClient({ fetch: mock.fetch }));
    const merge = tools.find((tool) => tool.name === "merge_pdfs");
    expect(merge).toBeDefined();

    await expect(merge?.handler({ urls: [] })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([jsonResponse(SUCCESS)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("merge schema rejects unknown properties and empty url lists", () => {
    expect(mergeInput.safeParse({ urls: ["a.pdf"], extra: true }).success).toBe(false);
    expect(mergeInput.safeParse({ urls: [] }).success).toBe(false);
    expect(mergeInput.safeParse({ urls: ["a.pdf"] }).success).toBe(true);
  });

  test("zebra schema requires format and value and rejects negative sizes", () => {
    expect(zebraInput.safeParse({ format: "QR_CODE", value: "x" }).success).toBe(true);
    expect(zebraInput.safeParse({ format: "QR_CODE" }).success).toBe(false);
    expect(zebraInput.safeParse({ format: "QR_CODE", value: "x", width: -5 }).success).toBe(false);
  });
});
