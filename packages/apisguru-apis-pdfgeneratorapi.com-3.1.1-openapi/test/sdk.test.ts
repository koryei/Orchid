import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PdfGeneratorClient,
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

const EXPECTED_ENDPOINTS = [
  "GET /templates",
  "POST /templates",
  "POST /templates/output",
  "DELETE /templates/templateId",
  "GET /templates/templateId",
  "PUT /templates/templateId",
  "POST /templates/templateId/copy",
  "POST /templates/templateId/editor",
  "POST /templates/templateId/output",
  "DELETE /workspaces/workspaceId",
  "GET /workspaces/workspaceId",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    const ids = SDK_ENDPOINTS.map((e) => e.operationId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.length > 0)).toBe(true);
  });
});

describe("PdfGeneratorClient", () => {
  test("getTemplates sends the bearer token and decodes the template list", async () => {
    const templates = [{ id: 24382, name: "Invoice template", tags: ["invoice"] }];
    const { fetch, calls } = mockFetch(() => json({ response: templates }));
    const client = new PdfGeneratorClient({ fetch, token: "jwt-token" });
    const result = await client.getTemplates();
    expect(result).toEqual({ response: templates });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://us1.pdfgeneratorapi.com/api/v3/templates");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("createTemplate posts the JSON configuration", async () => {
    const created = { id: 1, name: "Invoice template" };
    const { fetch, calls } = mockFetch(() => json({ response: created }));
    const client = createClient({ fetch });
    const result = await client.createTemplate({ name: "Invoice template", tags: ["invoice"] });
    expect(result).toEqual({ response: created });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Invoice template", tags: ["invoice"] });
  });

  test("template id endpoints encode the path segment and forward the query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: { id: 19375 } }));
    const client = new PdfGeneratorClient({ fetch });
    await client.getTemplate(19375);
    await client.updateTemplate(19375, { name: "Renamed" });
    await client.deleteTemplate(19375);
    await client.copyTemplate(19375, "My copied template");

    expect(calls.map((c) => c.method)).toEqual(["GET", "PUT", "DELETE", "POST"]);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/templates/19375");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("templateId")).toBe("19375");
    expect(new URL(calls[3]?.url ?? "").pathname).toBe("/api/v3/templates/19375/copy");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("name")).toBe("My copied template");
    expect(calls[2]?.body).toBeNull();
  });

  test("mergeTemplate and mergeTemplates pass document options as query parameters", async () => {
    const document = { response: "JVBERi0xLjcK", meta: { encoding: "base64" } };
    const { fetch, calls } = mockFetch(() => json(document));
    const client = new PdfGeneratorClient({ fetch });

    await client.mergeTemplate(19375, { id: 12312, name: "Sample Data" }, { format: "pdf", output: "base64" });
    await client.mergeTemplates(
      [{ template: 52272, data: { key: "value" } }, { template: 52273, data: "https://example.test/data.json" }],
      { name: "My document", format: "html", output: "url" }
    );

    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/templates/19375/output");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("format")).toBe("pdf");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("output")).toBe("base64");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ id: 12312, name: "Sample Data" });

    const batchUrl = new URL(calls[1]?.url ?? "");
    expect(batchUrl.pathname).toBe("/api/v3/templates/output");
    expect(batchUrl.searchParams.get("name")).toBe("My document");
    expect(batchUrl.searchParams.get("format")).toBe("html");
    expect(batchUrl.searchParams.get("output")).toBe("url");
    expect(JSON.parse(calls[1]?.body ?? "[]")).toHaveLength(2);
  });

  test("getEditorUrl and workspace endpoints hit the documented paths", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.endsWith("/editor") ? json({ response: "https://editor.test/abc" }) : json({ response: { success: true } })
    );
    const client = new PdfGeneratorClient({ fetch });

    await client.getEditorUrl(19375, { id: 12312 }, "en");
    await client.getWorkspace("demo.example@actualreports.com");
    await client.deleteWorkspace("demo.example@actualreports.com");

    const editorUrl = new URL(calls[0]?.url ?? "");
    expect(editorUrl.pathname).toBe("/api/v3/templates/19375/editor");
    expect(editorUrl.searchParams.get("language")).toBe("en");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/v3/workspaces/demo.example%40actualreports.com");
    expect(calls[1]?.method).toBe("GET");
    expect(calls[2]?.method).toBe("DELETE");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ response: [] })
    );
    const client = new PdfGeneratorClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTemplates()).resolves.toEqual({ response: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new PdfGeneratorClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTemplates().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Authentication failed" }, 401));
    const client = new PdfGeneratorClient({ fetch, maxRetries: 3 });
    await expect(client.getTemplates()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PdfGeneratorClient({ fetch, maxRetries: 0 });
    await expect(client.getTemplates()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PdfGeneratorClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTemplates({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new PdfGeneratorClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/templates")).toThrow("Unsupported protocol");

    const { fetch } = mockFetch(() => json({ response: [] }));
    const injected = new PdfGeneratorClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(injected.getTemplates()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict tool per OpenAPI operation", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_templates handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ response: [{ id: 1 }] }));
    const tools = createMcpTools(new PdfGeneratorClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_templates");
    if (!tool) {
      throw new Error("list_templates tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"response\":[{\"id\":1}]}");
  });

  test("generate_document validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "Template not found" }, 404));
    const server = createMcpServer(new PdfGeneratorClient({ fetch }));

    const invalid = await server.callTool("generate_document", { templateId: 0, data: {} });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const failure = await server.callTool("generate_document", { templateId: 19375, data: { id: 1 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v3/templates/19375/output");
  });

  test("successful tool calls and unknown tool lookups", async () => {
    const { fetch } = mockFetch(() => json({ response: { success: true } }));
    const server = createMcpServer(new PdfGeneratorClient({ fetch }));
    const ok = await server.callTool("delete_workspace", { workspaceId: "demo@example.com" });
    expect(ok.isError).toBeUndefined();
    expect(ok.content[0]?.text).toBe("{\"response\":{\"success\":true}}");

    const missing = await server.callTool("does_not_exist", {});
    expect(missing.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
