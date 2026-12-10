import { describe, expect, test } from "bun:test";
import { ApiError, EasyPdfServerClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import { MCP_TOOLS, createMcpServer, createTools, findTool, makePdfInput } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  contentType: string | null;
  accept: string | null;
  body: string | null;
}

const PDF_BYTES = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a]);

function pdfResponse(status = 200): Response {
  return new Response(PDF_BYTES, {
    status,
    headers: { "Content-Type": "application/pdf" },
  });
}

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
      contentType: headers.get("Content-Type"),
      accept: headers.get("Accept"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ message: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(`${SDK_ENDPOINTS[0]?.method} ${SDK_ENDPOINTS[0]?.path}`).toBe("POST /make-pdf");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("makePdf");
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const tool = MCP_TOOLS[0];
    expect(tool?.method).toBe("POST");
    expect(tool?.path).toBe("/make-pdf");
    expect(typeof tool?.handler).toBe("function");
    expect(typeof tool?.inputSchema.safeParse).toBe("function");
    expect((tool?.description ?? "").length).toBeGreaterThan(0);
    expect(findTool("make_pdf")?.path).toBe("/make-pdf");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("EasyPdfServerClient", () => {
  test("makePdf posts JSON with the key and html and returns PDF bytes", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.makePdf({ key: "secret-key", html: "<h1>Hello</h1>" });

    expect(result.contentType).toBe("application/pdf");
    expect(result.status).toBe(200);
    expect(Array.from(result.bytes).slice(0, 4)).toEqual([0x25, 0x50, 0x44, 0x46]);

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(call?.accept).toBe("application/pdf");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ key: "secret-key", html: "<h1>Hello</h1>" });
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://api.easypdfserver.com");
    expect(url.pathname).toBe("/make-pdf");
  });

  test("makePdf sends the url variant and honors a custom base URL", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = new EasyPdfServerClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    await client.makePdf({ key: "k", url: "https://example.test/page" });

    const call = mock.calls[0];
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ key: "k", url: "https://example.test/page" });
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/make-pdf");
  });

  test("makePdf falls back to the client apiKey", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, apiKey: "client-key" });
    await client.makePdf({ key: "", html: "<p>x</p>" });

    expect(JSON.parse(mock.calls[0]?.body ?? "{}").key).toBe("client-key");
  });

  test("makePdf rejects a request without html or url before any HTTP call", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });

    await expect(client.makePdf({ key: "k" })).rejects.toThrow("Provide either `html` or `url`");
    expect(mock.calls.length).toBe(0);
  });

  test("makePdf rejects a request without an API key before any HTTP call", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.makePdf({ key: "", html: "<p>x</p>" })).rejects.toThrow("Missing API key");
    expect(mock.calls.length).toBe(0);
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "rate limited" }, 429, { "Retry-After": "0" }),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.makePdf({ key: "k", html: "<p>x</p>" });

    expect(result.status).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ message: "unavailable" }, 503),
      pdfResponse(),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.makePdf({ key: "k", url: "https://example.test" });

    expect(result.bytes.length).toBe(PDF_BYTES.length);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 401 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ message: "bad key" }, 401)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.makePdf({ key: "k", html: "<p>x</p>" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response returns JSON instead of a PDF", async () => {
    const mock = makeFetch([jsonResponse({ message: "not a pdf" })]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.makePdf({ key: "k", html: "<p>x</p>" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "ftp://example.test" });

    await expect(client.makePdf({ key: "k", html: "<p>x</p>" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([pdfResponse()]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.makePdf({ key: "k", html: "<p>x</p>" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("the make_pdf handler validates input and calls POST /make-pdf", async () => {
    const mock = makeFetch([pdfResponse()]);
    const server = createMcpServer({ fetch: mock.fetch, apiKey: "k" });
    const result = (await server.callTool("make_pdf", { html: "<p>hi</p>" })) as { bytes: Uint8Array };

    expect(result.bytes.length).toBe(PDF_BYTES.length);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/make-pdf");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").key).toBe("k");
  });

  test("the make_pdf handler rejects invalid input before any HTTP call", async () => {
    const mock = makeFetch([pdfResponse()]);
    const tools = createTools(new EasyPdfServerClient({ fetch: mock.fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "make_pdf");
    expect(tool).toBeDefined();

    await expect(tool?.handler({ key: "k" })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([pdfResponse()]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("makePdfInput rejects unknown properties and requires html or url", () => {
    expect(makePdfInput.safeParse({ html: "<p>x</p>" }).success).toBe(true);
    expect(makePdfInput.safeParse({ url: "https://example.test" }).success).toBe(true);
    expect(makePdfInput.safeParse({ html: "<p>x</p>", extra: true }).success).toBe(false);
    expect(makePdfInput.safeParse({ key: "k" }).success).toBe(false);
    expect(makePdfInput.safeParse({}).success).toBe(false);
  });
});
