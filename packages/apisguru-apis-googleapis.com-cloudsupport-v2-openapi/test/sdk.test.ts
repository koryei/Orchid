import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /v2/caseClassifications:search",
      "GET /v2/{name}",
      "PATCH /v2/{name}",
      "POST /v2/{name}:close",
      "GET /v2/{name}:download",
      "POST /v2/{name}:escalate",
      "GET /v2/{parent}/attachments",
      "POST /v2/{parent}/attachments",
      "GET /v2/{parent}/cases",
      "POST /v2/{parent}/cases",
      "GET /v2/{parent}/cases:search",
      "GET /v2/{parent}/comments",
      "POST /v2/{parent}/comments",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.startsWith("cloudsupport."))).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCase builds the templated path and decodes the JSON case", async () => {
    const supportCase = { name: "projects/p/cases/16033687", priority: "P3", state: "NEW" };
    const { fetch, calls } = mockFetch(() => json(supportCase));
    const client = new OrchidClient({ fetch });
    const result = await client.getCase("projects/p/cases/16033687");
    expect(result).toEqual(supportCase as never);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://cloudsupport.googleapis.com/v2/projects/p/cases/16033687");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("searchCaseClassifications forwards paging and query string parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ caseClassifications: [{ id: "abc" }] }));
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.searchCaseClassifications({
      pageSize: 25,
      pageToken: "tok",
      query: "display_name:*Compute*",
    });
    expect(result.caseClassifications).toEqual([{ id: "abc" }]);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v2/caseClassifications:search");
    expect(url.searchParams.get("pageSize")).toBe("25");
    expect(url.searchParams.get("pageToken")).toBe("tok");
    expect(url.searchParams.get("query")).toBe("display_name:*Compute*");
    expect(url.searchParams.get("key")).toBe("client-key");
  });

  test("patchCase sends the update mask and JSON body with PATCH", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/cases/1", priority: "P1" }));
    const client = new OrchidClient({ fetch });
    await client.patchCase("projects/p/cases/1", { priority: "P1" }, { updateMask: "priority" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PATCH");
    expect(url.searchParams.get("updateMask")).toBe("priority");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ priority: "P1" });
  });

  test("closeCase and escalateCase post JSON bodies to action endpoints", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/cases/9" }));
    const client = new OrchidClient({ fetch });
    await client.closeCase("projects/p/cases/9", {});
    await client.escalateCase("projects/p/cases/9", {
      escalation: { reason: "BUSINESS_IMPACT", justification: "outage" },
    });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "POST /v2/projects/p/cases/9:close",
      "POST /v2/projects/p/cases/9:escalate",
    ]);
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      escalation: { reason: "BUSINESS_IMPACT", justification: "outage" },
    });
  });

  test("downloadMedia returns raw text and uploadAttachment posts octet-stream bytes", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? new Response("file-bytes", { status: 200 })
        : json({ filename: "note.txt", name: "projects/p/attachments/1" })
    );
    const client = new OrchidClient({ fetch });
    const media = await client.downloadMedia("projects/p/cases/1/attachments/2");
    expect(media).toBe("file-bytes");
    const attachment = await client.uploadAttachment("projects/p/cases/1", "hello world", {
      filename: "note.txt",
      mimeType: "text/plain",
    });
    expect(attachment.filename).toBe("note.txt");
    expect(calls[0]?.headers.get("Accept")).toBe("*/*");
    expect(calls[1]?.headers.get("Content-Type")).toBe("application/octet-stream");
    const uploadUrl = new URL(calls[1]?.url ?? "");
    expect(uploadUrl.searchParams.get("attachment.filename")).toBe("note.txt");
    expect(calls[1]?.body).toBe("hello world");
  });

  test("listCases, createCase, searchCases and comment calls hit the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.listCases("projects/p", { filter: "state=OPEN", pageSize: 5 });
    await client.createCase("projects/p", { displayName: "Test case created by me." });
    await client.searchCases("projects/p", { query: "state=OPEN" });
    await client.listComments("projects/p/cases/1");
    await client.createComment("projects/p/cases/1", { body: "This is a test comment." });
    await client.listAttachments("projects/p/cases/1", { pageSize: 3 });
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "GET /v2/projects/p/cases",
      "POST /v2/projects/p/cases",
      "GET /v2/projects/p/cases:search",
      "GET /v2/projects/p/cases/1/comments",
      "POST /v2/projects/p/cases/1/comments",
      "GET /v2/projects/p/cases/1/attachments",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("filter")).toBe("state=OPEN");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("query")).toBe("state=OPEN");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ cases: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listCases("projects/p")).resolves.toEqual({ cases: [] } as never);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getCase("projects/p/cases/1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ error: "bad key" }, 401));
    await expect(new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 }).getCase("a/b")).rejects.toThrow(
      "HTTP 401"
    );
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    await expect(new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 }).getCase("a/b")).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("aborts via the caller signal and rejects unsupported base URLs", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getCase("a/b", { signal: controller.signal })).rejects.toThrow("aborted");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v2/x")).toThrow(
      "Unsupported protocol"
    );
  });

  test("keeps the configured origin for hostile path and query input", () => {
    const client = new OrchidClient({ baseUrl: "https://cloudsupport.googleapis.com" });
    const url = client.buildUrl("/v2//evil.test/cases", { name: "https://evil.test/steal", filter: "@evil.test" });
    expect(url.origin).toBe("https://cloudsupport.googleapis.com");
    expect(url.hostname).toBe("cloudsupport.googleapis.com");
    expect(url.searchParams.get("name")).toBe("https://evil.test/steal");
  });

  test("rejects missing and traversing path parameters", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await expect(client.invoke("GET", "/v2/{name}", { path: {} })).rejects.toThrow(
      "Missing required path parameter: name"
    );
    await expect(client.invoke("GET", "/v2/{name}", { path: { name: "projects/../secrets" } })).rejects.toThrow(
      "Illegal path segment in parameter name"
    );
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(client.getCase("a/b")).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("cases_get handler executes the SDK call and returns JSON text", async () => {
    const { fetch } = mockFetch(() => json({ name: "projects/p/cases/1", priority: "P2" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "cases_get");
    if (!tool) {
      throw new Error("cases_get tool missing");
    }
    const result = await tool.handler({ name: "projects/p/cases/1" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ name: "projects/p/cases/1", priority: "P2" });
  });

  test("cases_create handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("cases_create", { parent: "projects/p", body: { priority: "nope" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("cases_create", {
      parent: "projects/p",
      body: { displayName: "A Test Case", priority: "P2" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("cases_escalate handler forwards the escalation payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/p/cases/1", escalated: true }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("cases_escalate", {
      name: "projects/p/cases/1",
      escalation: { reason: "BUSINESS_IMPACT", justification: "This is a test escalation." },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      escalation: { reason: "BUSINESS_IMPACT", justification: "This is a test escalation." },
    });
  });

  test("unknown tools return an error result while listTools stays complete", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
