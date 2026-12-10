import { describe, expect, test } from "bun:test";
import { ApiError, CarboneClient, SDK_ENDPOINTS, createClient } from "../src/client.js";
import {
  DeleteTemplateInput,
  MCP_TOOLS,
  RenderDocumentInput,
  createDeleteTemplateTool,
  createDownloadRenderTool,
  createDownloadTemplateTool,
  createGetStatusTool,
  createRenderDocumentTool,
  createUploadTemplateTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function binaryResponse(buffer: ArrayBuffer, contentType: string, disposition: string, status = 200): Response {
  return new Response(buffer, {
    status,
    headers: { "Content-Type": contentType, "Content-Disposition": disposition },
  });
}

function bytesBuffer(values: number[]): ArrayBuffer {
  return new Uint8Array(values).buffer;
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const RENDER_OK = { success: true, data: { renderId: "render-42" } };
const TEMPLATE_OK = { success: true, data: { templateId: "template-7" } };
const STATUS_OK = { code: 200, message: "OK", success: true, version: "4.13.0" };

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS covers every documented method and path", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(keys).toEqual(
      [
        "DELETE /template/{templateId}",
        "GET /render/{renderId}",
        "GET /status",
        "GET /template/{templateId}",
        "POST /render/{templateId}",
        "POST /template",
      ].sort()
    );
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });

  test("MCP_TOOLS mirrors SDK_ENDPOINTS with schemas and handlers", () => {
    const sdkKeys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    const mcpKeys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(mcpKeys).toEqual(sdkKeys);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    expect(findTool("render_document")?.path).toBe("/render/{templateId}");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("CarboneClient", () => {
  test("renderDocument posts the JSON options and carbone-version header", async () => {
    const mock = makeFetch([jsonResponse(RENDER_OK)]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://carbone.test" });
    const result = await client.renderDocument({
      templateId: "tmpl-1",
      options: { data: { id: "42", name: "John" }, convertTo: "pdf", lang: "fr-fr" },
      carboneVersion: 5,
    });

    expect(result.data?.renderId).toBe("render-42");
    const call = mock.calls[0];
    expect(call).toBeDefined();
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://carbone.test");
    expect(url.pathname).toBe("/api/v1/render/tmpl-1");
    expect(call?.headers.get("carbone-version")).toBe("5");
    expect(call?.headers.get("content-type")).toBe("application/json");
    const payload = JSON.parse(call?.body ?? "{}");
    expect(payload.data.name).toBe("John");
    expect(payload.convertTo).toBe("pdf");
    expect(payload.lang).toBe("fr-fr");
  });

  test("renderDocument rejects a missing data-set before issuing a request", async () => {
    const mock = makeFetch([jsonResponse(RENDER_OK)]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.renderDocument({
        templateId: "tmpl-1",
        options: {} as unknown as { data: Record<string, unknown> },
      })
    ).rejects.toThrow("options.data is required");
    expect(mock.calls.length).toBe(0);
  });

  test("downloadRender returns the streamed document with its headers", async () => {
    const mock = makeFetch([binaryResponse(bytesBuffer([37, 80, 68, 70]), "application/pdf", 'filename="report.pdf"')]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.downloadRender({ renderId: "render-42" });

    expect(result.status).toBe(200);
    expect(result.contentType).toBe("application/pdf");
    expect(result.contentDisposition).toBe('filename="report.pdf"');
    expect(Array.from(result.body)).toEqual([37, 80, 68, 70]);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(new URL(mock.calls[0]?.url ?? "").pathname).toBe("/api/v1/render/render-42");
  });

  test("getStatus parses the status payload", async () => {
    const mock = makeFetch([jsonResponse(STATUS_OK)]);
    const client = new CarboneClient({ fetch: mock.fetch });
    const status = await client.getStatus();

    expect(status.version).toBe("4.13.0");
    expect(status.success).toBe(true);
    expect(mock.calls[0]?.headers.get("carbone-version")).toBe("4");
  });

  test("uploadTemplate sends the base64 content as JSON", async () => {
    const mock = makeFetch([jsonResponse(TEMPLATE_OK)]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.uploadTemplate({ template: "UEsDBAo=" });

    expect(result.data?.templateId).toBe("template-7");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}").template).toBe("UEsDBAo=");
    expect(mock.calls[0]?.headers.get("content-type")).toBe("application/json");
  });

  test("uploadTemplateFile sends multipart form data", async () => {
    const mock = makeFetch([jsonResponse(TEMPLATE_OK)]);
    const client = createClient({ fetch: mock.fetch });
    const file = new Blob([new Uint8Array([80, 75, 3, 4])], {
      type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    });
    const result = await client.uploadTemplateFile({ file, fileName: "invoice.docx" });

    expect(result.success).toBe(true);
    expect(mock.calls.length).toBe(1);
  });

  test("downloadTemplate and deleteTemplate hit the template resource", async () => {
    const mock = makeFetch([
      binaryResponse(
        bytesBuffer([80, 75, 3, 4]),
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        'filename="t.docx"'
      ),
      jsonResponse({ success: true }),
    ]);
    const client = createClient({ fetch: mock.fetch });

    const downloaded = await client.downloadTemplate({ templateId: "template-7" });
    expect(downloaded.contentDisposition).toBe('filename="t.docx"');
    expect(downloaded.body.length).toBe(4);

    const deleted = await client.deleteTemplate({ templateId: "template-7" });
    expect(deleted.success).toBe(true);
    expect(mock.calls[1]?.method).toBe("DELETE");
    expect(new URL(mock.calls[1]?.url ?? "").pathname).toBe("/api/v1/template/template-7");
  });

  test("retries a 429 response honouring Retry-After and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse(STATUS_OK),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const status = await client.getStatus();

    expect(status.code).toBe(200);
    expect(mock.calls.length).toBe(2);
  });

  test("retries a 503 response up to maxRetries", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse({ error: "unavailable" }, 503),
      jsonResponse(STATUS_OK),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });
    const status = await client.getStatus();

    expect(status.message).toBe("OK");
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "Template not found", success: false }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.deleteTemplate({ templateId: "nope" })).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("rejects a malformed JSON success body", async () => {
    const mock = makeFetch([
      new Response("{not json", { status: 200, headers: { "Content-Type": "application/json" } }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getStatus()).rejects.toBeInstanceOf(ApiError);
  });

  test("blocks path traversal inside path parameters", async () => {
    const mock = makeFetch([jsonResponse(RENDER_OK)]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.renderDocument({ templateId: "../secret", options: { data: {} } })).rejects.toThrow(
      "Invalid path parameter value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects CRLF sequences injected through custom headers", async () => {
    const mock = makeFetch([jsonResponse(STATUS_OK)]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Trace": "abc\r\nX-Evil: 1" } });

    await expect(client.getStatus()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("aborts a hanging request after the configured timeout", async () => {
    const hanging = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof globalThis.fetch;
    const client = createClient({ fetch: hanging, timeoutMs: 5, maxRetries: 0 });

    await expect(client.getStatus()).rejects.toThrow("aborted");
  });
});

describe("MCP tool handlers", () => {
  test("render_document validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse(RENDER_OK)]);
    const tool = createRenderDocumentTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ templateId: "tmpl-1", data: { id: "42" }, convertTo: "pdf" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.success).toBe(true);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/render/tmpl-1");
  });

  test("download_render returns the binary document", async () => {
    const mock = makeFetch([binaryResponse(bytesBuffer([1, 2, 3]), "image/png", 'filename="a.png"')]);
    const tool = createDownloadRenderTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ renderId: "render-42" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.contentType).toBe("image/png");
    expect(result.body.length).toBe(3);
  });

  test("get_status returns the API status", async () => {
    const mock = makeFetch([jsonResponse(STATUS_OK)]);
    const tool = createGetStatusTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({});
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result.version).toBe("4.13.0");
  });

  test("upload_template, download_template and delete_template are wired to the SDK", async () => {
    const mock = makeFetch([
      jsonResponse(TEMPLATE_OK),
      binaryResponse(bytesBuffer([9]), "text/html", 'filename="t.html"'),
      jsonResponse({ success: true }),
    ]);
    const upload = createUploadTemplateTool({ fetch: mock.fetch });
    const download = createDownloadTemplateTool({ fetch: mock.fetch });
    const remove = createDeleteTemplateTool({ fetch: mock.fetch });

    const uploadParsed = upload.inputSchema.safeParse({ template: "UEsDBAo=" });
    expect(uploadParsed.success).toBe(true);
    if (!uploadParsed.success) return;
    expect((await upload.handler(uploadParsed.data)).data?.templateId).toBe("template-7");

    const downloadParsed = download.inputSchema.safeParse({ templateId: "template-7" });
    expect(downloadParsed.success).toBe(true);
    if (!downloadParsed.success) return;
    expect((await download.handler(downloadParsed.data)).contentType).toBe("text/html");

    const deleteParsed = remove.inputSchema.safeParse({ templateId: "template-7" });
    expect(deleteParsed.success).toBe(true);
    if (!deleteParsed.success) return;
    expect((await remove.handler(deleteParsed.data)).success).toBe(true);

    expect(mock.calls.map((call) => call.method)).toEqual(["POST", "GET", "DELETE"]);
  });

  test("strict schemas reject empty identifiers and unknown properties", () => {
    expect(RenderDocumentInput.safeParse({ templateId: "", data: {} }).success).toBe(false);
    expect(RenderDocumentInput.safeParse({ templateId: "t" }).success).toBe(false);
    expect(RenderDocumentInput.safeParse({ templateId: "t", data: {}, unexpected: true }).success).toBe(false);
    expect(DeleteTemplateInput.safeParse({ templateId: "t", extra: 1 }).success).toBe(false);
    expect(DeleteTemplateInput.safeParse({ templateId: "t", carboneVersion: 4 }).success).toBe(true);
  });
});
