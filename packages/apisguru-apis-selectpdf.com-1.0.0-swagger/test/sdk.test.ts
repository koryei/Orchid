import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SelectPdfClient,
  createClient,
  isPdf,
  pdfToText,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : "";
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function pdf(text = "pdf-bytes"): Response {
  return new Response(new TextEncoder().encode(`%PDF-1.4\n${text}`), {
    status: 200,
    headers: { "Content-Type": "application/pdf" },
  });
}

function textResponse(body: string, status: number, headers: Record<string, string> = {}): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain", ...headers } });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /api2/convert"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("SelectPdfClient", () => {
  test("convert posts JSON parameters to /api2/convert and returns PDF bytes", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new SelectPdfClient({ fetch });
    const bytes = await client.convert({
      key: "license-key",
      html: "<b>test html string</b>",
      page_size: "A4",
      page_orientation: "Portrait",
      margin_top: 5,
    });
    expect(isPdf(bytes)).toBe(true);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://selectpdf.com/api2/convert");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.key).toBe("license-key");
    expect(sent.html).toBe("<b>test html string</b>");
    expect(sent.margin_top).toBe(5);
    expect(sent.margin_bottom).toBeUndefined();
  });

  test("convert supports form encoding and url sources", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    await client.convert({ key: "k", url: "https://selectpdf.com", page_size: "Letter" }, { encoding: "form" });
    expect(calls[0]?.url).toBe("https://example.test/api2/convert");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("key")).toBe("k");
    expect(form.get("url")).toBe("https://selectpdf.com");
    expect(form.get("page_size")).toBe("Letter");
  });

  test("convertWithKey uses the configured license key", async () => {
    const { fetch, calls } = mockFetch(() => pdf());
    const client = new SelectPdfClient({ fetch, apiKey: "client-key" });
    await client.convertWithKey({ html: "<i>hi</i>" });
    expect(JSON.parse(calls[0]?.body ?? "{}").key).toBe("client-key");
  });

  test("convertWithKey requires a configured key", async () => {
    const client = new SelectPdfClient({ fetch: mockFetch(() => pdf()).fetch });
    await expect(client.convertWithKey({ html: "<i>hi</i>" })).rejects.toThrow(
      "No license key configured on the client"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? textResponse("slow down", 429, { "Retry-After": "0" }) : pdf()
    );
    const client = new SelectPdfClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const bytes = await client.convert({ key: "k", html: "<b>x</b>" });
    expect(isPdf(bytes)).toBe(true);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => textResponse("down", 503));
    const client = new SelectPdfClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.convert({ key: "k", html: "<b>x</b>" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toBe("down");
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 authorization failures", async () => {
    const { fetch, calls } = mockFetch(() => textResponse("invalid license key", 401));
    const client = new SelectPdfClient({ fetch, maxRetries: 3 });
    const error = await client.convert({ key: "bad", html: "<b>x</b>" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SelectPdfClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.convert({ key: "k", html: "<b>x</b>" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new SelectPdfClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api2/convert")).toThrow("Unsupported protocol");
  });

  test("pdfToText decodes the returned document", async () => {
    const { fetch } = mockFetch(() => pdf("hello"));
    const client = new SelectPdfClient({ fetch });
    const bytes = await client.convert({ key: "k", html: "<b>x</b>" });
    expect(pdfToText(bytes)).toContain("hello");
  });
});

describe("MCP server", () => {
  test("exposes a tool per conversion mode with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(2);
    for (const tool of MCP_TOOLS) {
      expect(`${tool.method} ${tool.path}`).toBe("POST /api2/convert");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("convert_html_to_pdf handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => pdf("html-doc"));
    const tools = createMcpTools(new SelectPdfClient({ fetch, apiKey: "client-key" }));
    const tool = tools.find((entry) => entry.name === "convert_html_to_pdf");
    if (!tool) {
      throw new Error("convert_html_to_pdf tool missing");
    }
    const result = await tool.handler({ html: "<b>hi</b>", page_size: "A4" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toContain("html-doc");
    expect(JSON.parse(calls[0]?.body ?? "{}").html).toBe("<b>hi</b>");
  });

  test("convert_url_to_pdf validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => textResponse("invalid license key", 401));
    const server = createMcpServer(new SelectPdfClient({ fetch, apiKey: "client-key" }));
    const invalid = await server.callTool("convert_url_to_pdf", { url: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("convert_url_to_pdf", { url: "https://selectpdf.com" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new SelectPdfClient({ fetch: mockFetch(() => pdf()).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
