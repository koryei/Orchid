import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DoqsClient,
  SDK_ENDPOINTS,
  createClient,
  type CreateOrUpdateTemplateRequest,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: unknown;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers, body: init?.body });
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

const designerTemplate = {
  id: "tpl_1",
  name: "Invoice",
  template_html: "<p>{{name}}</p>",
  css: "p { color: red }",
  format: "a4",
  orientation: "portrait",
  components: [],
  preview_payload: {},
  margin: { top: 0, right: 0, bottom: 0, left: 0 },
};

const designerBody: CreateOrUpdateTemplateRequest = {
  components: [],
  name: "Invoice",
  template_html: "<p>{{name}}</p>",
  css: "p { color: red }",
  format: "a4",
  orientation: "portrait",
  preview_payload: {},
};

const template = {
  results: { id: "tpl_1", pages: 2, name: "Invoice", size_bytes: 1024, fields: [] },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /designer/templates",
      "POST /designer/templates",
      "POST /designer/templates/preview",
      "DELETE /designer/templates/{id}",
      "GET /designer/templates/{id}",
      "PUT /designer/templates/{id}",
      "POST /designer/templates/{id}/generate",
      "GET /templates",
      "POST /templates",
      "DELETE /templates/{id}",
      "GET /templates/{id}",
      "PUT /templates/{id}",
      "GET /templates/{id}/file",
      "POST /templates/{id}/fill",
    ]);
    expect(SDK_ENDPOINTS).toHaveLength(14);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DoqsClient", () => {
  test("listTemplates sends pagination and the x-api-key header", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: [{ pages: 1 }] }));
    const client = new DoqsClient({ fetch, apiKey: "secret-key" });
    const result = await client.listTemplates({ limit: 10, offset: 5 });
    expect(result.results).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/templates");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("x-api-key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createTemplate uploads multipart form data without a JSON content type", async () => {
    const { fetch, calls } = mockFetch(() => json(template, 201));
    const client = createClient({ fetch });
    const created = await client.createTemplate({ filename: "invoice.pdf", data: "PDF-BYTES" });
    expect(created.results.pages).toBe(2);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body instanceof FormData).toBe(true);
    const form = calls[0]?.body as FormData;
    expect(form.get("file")).not.toBeNull();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  test("template CRUD addresses the id path and serialises JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(template));
    const client = new DoqsClient({ fetch });
    await client.getTemplate("tpl_1");
    await client.updateTemplate("tpl_1", {
      fields: [{ bbox: { x: 0, y: 0, width: 10, height: 10 }, name: "a", page: 0, type: "text" }],
      name: "Renamed",
    });
    await client.deleteTemplate("tpl_1");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/templates/tpl_1",
      "PUT /v1/templates/tpl_1",
      "DELETE /v1/templates/tpl_1",
    ]);
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(String(calls[1]?.body)).name).toBe("Renamed");
  });

  test("getTemplateFile and fillTemplate hit the nested routes", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/file")
        ? json({ results: "https://files.example.test/a.pdf" })
        : json({ ok: true })
    );
    const client = new DoqsClient({ fetch });
    const file = await client.getTemplateFile("tpl_1");
    expect(file.results).toBe("https://files.example.test/a.pdf");
    await client.fillTemplate("tpl_1", { data: { name: "Ada" } });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/templates/tpl_1/file",
      "POST /v1/templates/tpl_1/fill",
    ]);
    expect(JSON.parse(String(calls[1]?.body))).toEqual({ data: { name: "Ada" } });
  });

  test("designer template endpoints cover list, create, read, update and delete", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: designerTemplate }));
    const client = new DoqsClient({ fetch });
    await client.listDesignerTemplates({ limit: 1 });
    await client.createDesignerTemplate(designerBody);
    await client.getDesignerTemplate("tpl_1");
    await client.updateDesignerTemplate("tpl_1", designerBody);
    await client.deleteDesignerTemplate("tpl_1");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v1/designer/templates",
      "POST /v1/designer/templates",
      "GET /v1/designer/templates/tpl_1",
      "PUT /v1/designer/templates/tpl_1",
      "DELETE /v1/designer/templates/tpl_1",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("1");
  });

  test("previewDesignerTemplate and generatePdf post their payloads", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/preview")
        ? json({ results: { html: "<p>hi</p>" } })
        : json({ pdf: "base64" })
    );
    const client = new DoqsClient({ fetch });
    const preview = await client.previewDesignerTemplate({
      data: { name: "Ada" },
      template_html: "<p>{{name}}</p>",
      css: "",
    });
    expect(preview.results.html).toBe("<p>hi</p>");
    await client.generatePdf("tpl_1", { data: { name: "Ada" } });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v1/designer/templates/preview",
      "POST /v1/designer/templates/tpl_1/generate",
    ]);
  });

  test("rejects path traversal, unsafe upload names and CRLF header injection", async () => {
    const client = new DoqsClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getTemplate("../secret")).rejects.toThrow("Unsafe path parameter");
    await expect(client.createTemplate({ filename: "../a.pdf", data: "x" })).rejects.toThrow(
      "Unsafe upload filename"
    );
    const injected = new DoqsClient({
      fetch: mockFetch(() => json({})).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(injected.listTemplates()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(() => client.buildUrl("/templates/{id}", {})).toThrow("Missing required path parameter");
    expect(() => new DoqsClient({ baseUrl: "ftp://example.test" }).buildUrl("/templates")).toThrow(
      "Unsupported protocol"
    );
  });

  test("retries 429 with Retry-After and surfaces ApiError when exhausted", async () => {
    const slow = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ results: [] })
    );
    const client = new DoqsClient({ fetch: slow.fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listTemplates()).resolves.toEqual({ results: [] });
    expect(slow.calls).toHaveLength(2);

    const down = mockFetch(() => json({ message: "down" }, 503));
    const failing = new DoqsClient({ fetch: down.fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await failing.listTemplates().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(down.calls).toHaveLength(2);
  });

  test("does not retry 4xx responses and forwards the caller abort signal", async () => {
    const missing = mockFetch(() => json({ message: "missing" }, 404));
    const client = new DoqsClient({ fetch: missing.fetch, maxRetries: 3 });
    await expect(client.getTemplate("nope")).rejects.toThrow("HTTP 404");
    expect(missing.calls).toHaveLength(1);

    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const aborting = new DoqsClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(aborting.listTemplates({}, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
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
      expect(tool.description.length).toBeGreaterThan(20);
    }
  });

  test("get_template handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(template));
    const tools = createMcpTools(new DoqsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_template");
    if (!tool) {
      throw new Error("get_template tool missing");
    }
    const result = await tool.handler({ id: "tpl_1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}").results.id).toBe("tpl_1");
    expect(calls[0]?.method).toBe("GET");
  });

  test("fill_template validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(new DoqsClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("fill_template", { id: "a/b" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("fill_template", { id: "tpl_1", data: { name: "Ada" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(JSON.parse(String(calls[0]?.body))).toEqual({ data: { name: "Ada" } });
  });

  test("create_designer_template and delete_designer_template run end to end", async () => {
    const { fetch, calls } = mockFetch(() => json({ results: designerTemplate }));
    const server = createMcpServer(new DoqsClient({ fetch }));
    const created = await server.callTool("create_designer_template", designerBody);
    expect(created.isError).toBeUndefined();
    expect(JSON.parse(created.content[0]?.text ?? "{}").results.id).toBe("tpl_1");
    const deleted = await server.callTool("delete_designer_template", { id: "tpl_1" });
    expect(deleted.content[0]?.text).toBe('{"deleted":"tpl_1"}');
    expect(calls.map((call) => call.method)).toEqual(["POST", "DELETE"]);
  });

  test("update_template accepts typed fields and rejects unknown keys", async () => {
    const { fetch, calls } = mockFetch(() => json(template));
    const server = createMcpServer(new DoqsClient({ fetch }));
    const result = await server.callTool("update_template", {
      id: "tpl_1",
      name: "Renamed",
      fields: [
        {
          bbox: { x: 1, y: 2, width: 3, height: 4 },
          name: "amount",
          page: 0,
          type: "date",
          format: "dd/MM/yyyy",
        },
      ],
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(String(calls[0]?.body)).fields).toHaveLength(1);
    const rejected = await server.callTool("update_template", {
      id: "tpl_1",
      fields: [],
      extra: true,
    });
    expect(rejected.isError).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new DoqsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-doqs.dev-1.0-openapi");
    expect(server.version).toBe("1.0");
  });
});
