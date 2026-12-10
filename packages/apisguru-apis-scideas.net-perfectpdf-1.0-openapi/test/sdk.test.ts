import { describe, expect, test } from "bun:test";
import { ApiError, PerfectPdfClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  MCP_TOOLS,
  convertHtmlToPdfInput,
  createMcpServer,
  createTools,
  findTool,
  perfectPdfApiBodyInput,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  accept: string | null;
  contentType: string | null;
  body: string | null;
}

const PDF = "%PDF-1.4 perfect pdf document";

function htmlResponse(body: string, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html", ...headers },
  });
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function malformedJsonResponse(): Response {
  return new Response("{not json", {
    status: 200,
    headers: { "Content-Type": "application/json" },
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
      accept: headers.get("Accept"),
      contentType: headers.get("Content-Type"),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? htmlResponse("Error: html empty", 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers the single OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(1);
    expect(SDK_ENDPOINTS[0]?.method).toBe("POST");
    expect(SDK_ENDPOINTS[0]?.path).toBe("/perfectpdf/api");
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("post_perfectpdf_api");
  });

  test("MCP_TOOLS covers the same operation with schema and handler", () => {
    expect(MCP_TOOLS.length).toBe(1);
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(sdkKeys.has(`${tool.method} ${tool.path}`)).toBe(true);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("convert_html_to_pdf")?.path).toBe("/perfectpdf/api");
    expect(findTool("does_not_exist")).toBeUndefined();
  });
});

describe("PerfectPdfClient", () => {
  test("convertToPdf posts api_key and html as JSON to /perfectpdf/api", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "abc123" });
    const result = await client.convertToPdf({ html: "<div>My PDF</div>" });

    expect(result).toBe(PDF);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.contentType).toBe("application/json");
    expect(call?.accept).toBe("text/html, application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ api_key: "abc123", html: "<div>My PDF</div>" });
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://scideas.net");
    expect(url.pathname).toBe("/perfectpdf/api");
  });

  test("an explicit api_key overrides the client key and a custom base URL is honored", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const client = new PerfectPdfClient({ fetch: mock.fetch, apiKey: "client-key", baseUrl: "https://example.test" });
    await client.convertToPdf({ api_key: "request-key", html: "<p>x</p>" });

    const call = mock.calls[0];
    expect(JSON.parse(call?.body ?? "{}").api_key).toBe("request-key");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/perfectpdf/api");
  });

  test("an error message returned with 200 is surfaced as text", async () => {
    const mock = makeFetch([htmlResponse("Error: html empty")]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k" });
    const result = await client.convertToPdf({ html: "<p>x</p>" });

    expect(result).toBe("Error: html empty");
  });

  test("retries a 429 response honoring Retry-After and then succeeds", async () => {
    const mock = makeFetch([jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }), htmlResponse(PDF)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });
    const result = await client.convertToPdf({ html: "<p>x</p>" });

    expect(result).toBe(PDF);
    expect(mock.calls.length).toBe(2);
  });

  test("retries 503 responses up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      htmlResponse(PDF),
    ]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.convertToPdf({ html: "<p>x</p>" });

    expect(result).toBe(PDF);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on 500 without retrying past the limit", async () => {
    const mock = makeFetch([htmlResponse("boom", 500)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 0 });

    await expect(client.convertToPdf({ html: "<p>x</p>" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 JSON response is malformed", async () => {
    const mock = makeFetch([malformedJsonResponse()]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseDelayMs: 1 });

    await expect(client.convertToPdf({ html: "<p>x</p>" })).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a missing api key before issuing a request", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.convertToPdf({ html: "<p>x</p>" })).rejects.toThrow("Missing api_key");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a non-http base URL before issuing a request", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "ftp://example.test" });

    await expect(client.convertToPdf({ html: "<p>x</p>" })).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF injection in header values", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const client = createClient({ fetch: mock.fetch, apiKey: "k", headers: { "X-Trace": "a\r\nInjected: 1" } });

    await expect(client.convertToPdf({ html: "<p>x</p>" })).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("a base path prefix is preserved and dot segments cannot change the origin", async () => {
    const mock = makeFetch([htmlResponse(PDF), htmlResponse(PDF)]);
    const prefixed = createClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "https://example.test/gateway" });
    await prefixed.convertToPdf({ html: "<p>x</p>" });
    const traversal = createClient({ fetch: mock.fetch, apiKey: "k", baseUrl: "https://example.test/../evil" });
    await traversal.convertToPdf({ html: "<p>x</p>" });

    const first = new URL(mock.calls[0]?.url ?? "");
    expect(first.origin).toBe("https://example.test");
    expect(first.pathname).toBe("/gateway/perfectpdf/api");
    const second = new URL(mock.calls[1]?.url ?? "");
    expect(second.origin).toBe("https://example.test");
    expect(second.pathname.endsWith("/perfectpdf/api")).toBe(true);
  });
});

describe("MCP tool handlers", () => {
  test("the tool handler validates input and calls the SDK method", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const server = createMcpServer({ fetch: mock.fetch, apiKey: "k" });
    const result = await server.callTool("convert_html_to_pdf", { html: "<p>x</p>" });

    expect(result).toBe(PDF);
    expect(mock.calls.length).toBe(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").pathname).toBe("/perfectpdf/api");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ api_key: "k", html: "<p>x</p>" });
  });

  test("the tool handler forwards an explicit api_key override", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const tools = createTools(new PerfectPdfClient({ fetch: mock.fetch }));
    const tool = tools.find((entry) => entry.name === "convert_html_to_pdf");
    const result = await tool?.handler({ html: "<p>x</p>", api_key: "override" });

    expect(result).toBe(PDF);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").api_key).toBe("override");
  });

  test("the tool handler rejects invalid input before any HTTP call", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const tools = createTools(new PerfectPdfClient({ fetch: mock.fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "convert_html_to_pdf");

    await expect(tool?.handler({ html: "" })).rejects.toThrow();
    await expect(tool?.handler({ html: "<p>x</p>", extra: true })).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("unknown tool names are rejected", async () => {
    const mock = makeFetch([htmlResponse(PDF)]);
    const server = createMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("nope", {})).rejects.toThrow("Unknown MCP tool: nope");
    expect(mock.calls.length).toBe(0);
  });

  test("schemas require html and enforce strict objects", () => {
    expect(convertHtmlToPdfInput.safeParse({ html: "<p>x</p>" }).success).toBe(true);
    expect(convertHtmlToPdfInput.safeParse({ html: "<p>x</p>", api_key: "k" }).success).toBe(true);
    expect(convertHtmlToPdfInput.safeParse({}).success).toBe(false);
    expect(convertHtmlToPdfInput.safeParse({ html: "<p>x</p>", unknown: 1 }).success).toBe(false);
    expect(perfectPdfApiBodyInput.safeParse({ api_key: "k", html: "<p>x</p>" }).success).toBe(true);
    expect(perfectPdfApiBodyInput.safeParse({ html: "<p>x</p>" }).success).toBe(false);
  });
});
