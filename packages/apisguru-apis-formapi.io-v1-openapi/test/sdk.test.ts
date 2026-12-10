import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DocspringClient,
  SDK_ENDPOINTS,
  basicAuthHeader,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

const templateFixture = {
  id: "tpl_000000000000000001",
  name: "Template 1",
  description: null,
  path: "/",
  parent_folder_id: null,
  template_type: "pdf",
  page_dimensions: [[612, 792]],
  webhook_url: null,
};

const submissionFixture = {
  id: "sub_000000000000000001",
  state: "pending",
  expired: false,
  test: false,
  template_id: "tpl_000000000000000001",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toHaveLength(35);
    expect(new Set(keys).size).toBe(35);
    expect(keys).toContain("POST /combined_submissions?v=2");
    expect(keys).toContain("GET /templates/{template_id}?full=true");
    expect(keys).toContain("POST /templates?desc=html");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("DocspringClient", () => {
  test("sends HTTP Basic auth and lists templates with query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([templateFixture]));
    const client = new DocspringClient({
      fetch,
      apiTokenId: "token123",
      apiTokenSecret: "secret456",
    });
    const templates = await client.listTemplates({ query: "Template 1", per_page: 10 });
    expect(templates[0]?.id).toBe("tpl_000000000000000001");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.docspring.com");
    expect(url.pathname).toBe("/api/v1/templates");
    expect(url.searchParams.get("query")).toBe("Template 1");
    expect(url.searchParams.get("per_page")).toBe("10");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Basic dG9rZW4xMjM6c2VjcmV0NDU2");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(() => client.listTemplates({ per_page: 99 })).toThrow(
      "per_page must be an integer between 1 and 50"
    );
    expect(() => client.listTemplates({ page: 0 })).toThrow("page must be an integer >= 1");
  });

  test("substitutes path parameters and drops empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json(submissionFixture));
    const client = createClient({ fetch });
    const submission = await client.getSubmission("sub_000000000000000001", {
      include_data: true,
    });
    expect(submission.id).toBe("sub_000000000000000001");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/v1/submissions/sub_000000000000000001");
    expect(url.searchParams.get("include_data")).toBe("true");
    await expect(client.getSubmission("bad/../id")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getTemplate("")).rejects.toThrow("Empty path parameter");
  });

  test("posts an HTML template JSON body and merges the document query", async () => {
    const { fetch, calls } = mockFetch(() => json(templateFixture, 201));
    const client = new DocspringClient({ fetch });
    await client.createHTMLTemplate({ template: { name: "Test HTML", template_type: "html" } });
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("desc")).toBe("html");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      template: { name: "Test HTML", template_type: "html" },
    });
  });

  test("encodes form uploads as urlencoded bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(templateFixture, 201));
    const client = new DocspringClient({ fetch });
    await client.createPDFTemplate({
      "template[name]": "Uploaded",
      "template[document]": "cache-id",
    });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("template%5Bname%5D=Uploaded&template%5Bdocument%5D=cache-id");
    expect(() =>
      client.createPDFTemplate({ "template[name]": " ", "template[document]": "x" })
    ).toThrow("template[name] must be a non-empty string");
  });

  test("serialises bodies for the batch and combined submission endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "success" }));
    const client = new DocspringClient({ fetch });
    await client.combineSubmissions({ submission_ids: ["sub_1", "sub_2"], test: true });
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      submission_ids: ["sub_1", "sub_2"],
      expires_in: null,
      metadata: {},
      password: null,
      test: true,
    });
    await client.combinePdfs({ source_pdfs: [{ type: "url", url: "https://example.test/a.pdf" }] });
    expect(new URL(calls[1]?.url ?? "").searchParams.get("v")).toBe("2");
    await client.batchGeneratePdfV1("tpl_000000000000000001", [{ data: { a: 1 } }]);
    expect(JSON.parse(calls[2]?.body ?? "[]")).toEqual([{ data: { a: 1 } }]);
    expect(() => client.combineSubmissions({ submission_ids: [] })).toThrow(
      "submission_ids must contain at least one id"
    );
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ status: "success" })
    );
    const client = new DocspringClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    const result = await client.testAuthentication();
    expect(result.status).toBe("success");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 with fixed backoff and surfaces ApiError once exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new DocspringClient({
      fetch,
      baseDelayMs: 1,
      maxRetries: 1,
      retryStrategy: "fixed",
    });
    const error = await client.getTemplate("tpl_000000000000000001").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "error", error: "not found" }, 404));
    const client = new DocspringClient({ fetch, maxRetries: 3 });
    await expect(client.getSubmission("sub_000000000000000001")).rejects.toThrow("HTTP 404");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new DocspringClient({ fetch, maxRetries: 0 });
    await expect(client.listFolders()).rejects.toThrow("Malformed JSON response");
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new DocspringClient({
      fetch: fetchImpl,
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(client.listFolders({}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection and unsupported protocols", async () => {
    const client = new DocspringClient({
      fetch: mockFetch(() => json([])).fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.listFolders()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(() =>
      new DocspringClient({ baseUrl: "ftp://example.test" }).buildUrl("/templates")
    ).toThrow("Unsupported protocol");
    const custom = new DocspringClient({ baseUrl: "https://example.test/api/v1" });
    expect(custom.buildUrl("/templates", {}, { query: "a b" }).toString()).toBe(
      "https://example.test/api/v1/templates?query=a+b"
    );
    expect(custom.buildUrl("/folders/{id}", { id: "fld_1" }).pathname).toBe("/api/v1/folders/fld_1");
    expect(() => custom.buildUrl("/folders/{id}")).toThrow("Missing required path parameter");
    expect(basicAuthHeader("a", "b")).toBe("Basic YTpi");
    expect(() => basicAuthHeader("", "b")).toThrow("must be non-empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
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
    }
  });

  test("list_templates handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([templateFixture]));
    const tools = createMcpTools(new DocspringClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_templates");
    if (!tool) {
      throw new Error("list_templates tool missing");
    }
    const result = await tool.handler({ query: "Template 1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual([templateFixture]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("query")).toBe("Template 1");
  });

  test("validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "error", error: "Unauthorized" }, 401));
    const server = createMcpServer(new DocspringClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("get_submission", {});
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const badType = await server.callTool("get_submission", { submission_id: 42 });
    expect(badType.isError).toBe(true);
    const failure = await server.callTool("get_submission", {
      submission_id: "sub_000000000000000001",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("generate_pdf handler posts the data body and unknown tools error", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ status: "success", submission: submissionFixture }, 201)
    );
    const server = createMcpServer(new DocspringClient({ fetch }));
    const ok = await server.callTool("generate_pdf", {
      template_id: "tpl_000000000000000001",
      data: { first_name: "John" },
      test: true,
    });
    expect(ok.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ data: { first_name: "John" }, test: true });
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-formapi.io-v1-openapi");
  });

  test("expire and folder tools hit their exact paths", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ id: "fld_000000000000000001", name: "F", path: "/" })
    );
    const server = createMcpServer(new DocspringClient({ fetch }));
    await server.callTool("delete_folder", { folder_id: "fld_000000000000000001" });
    await server.callTool("rename_folder", { folder_id: "fld_000000000000000001", name: "Renamed" });
    await server.callTool("expire_submission", { submission_id: "sub_000000000000000001" });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "DELETE /api/v1/folders/fld_000000000000000001",
      "POST /api/v1/folders/fld_000000000000000001/rename",
      "DELETE /api/v1/submissions/sub_000000000000000001",
    ]);
  });
});
