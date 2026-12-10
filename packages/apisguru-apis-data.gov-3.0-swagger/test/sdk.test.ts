import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /docket.{response_format}",
      "GET /document.{response_format}",
      "GET /documents.{response_format}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getDocket fills the response format and forwards docketId", async () => {
    const payload = { docketId: "EPA-HQ-OAR-2011-0028", title: "Air rules", agency: "EPA" };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const docket = await client.getDocket({ docketId: "EPA-HQ-OAR-2011-0028" });
    expect(docket).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.data.gov");
    expect(url.pathname).toBe("/regulations/v3/docket.json");
    expect(url.searchParams.get("docketId")).toBe("EPA-HQ-OAR-2011-0028");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDocument supports xml format and the document filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ documentId: "EPA-HQ-OAR-2011-0028-0108" }));
    const client = createClient({ fetch });
    const doc = await client.getDocument({
      responseFormat: "xml",
      documentId: "EPA-HQ-OAR-2011-0028-0108",
      federalRegisterNumber: "2014-12345",
    });
    expect(doc.documentId).toBe("EPA-HQ-OAR-2011-0028-0108");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/regulations/v3/document.xml");
    expect(url.searchParams.get("documentId")).toBe("EPA-HQ-OAR-2011-0028-0108");
    expect(url.searchParams.get("federalRegisterNumber")).toBe("2014-12345");
  });

  test("searchDocuments forwards the advanced-search parameter set", async () => {
    const payload = { totalNumRecords: 2, documents: [] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new OrchidClient({ fetch });
    const result = await client.searchDocuments({
      s: "clean air",
      dct: "FR",
      dkt: "R",
      cp: "O",
      rpp: "25",
      po: 50,
      cs: 15,
      np: 3,
      sb: "postedDate",
      so: "DESC",
      cat: "EUMM",
    });
    expect(result.totalNumRecords).toBe(2);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/regulations/v3/documents.json");
    expect(url.searchParams.get("s")).toBe("clean air");
    expect(url.searchParams.get("dct")).toBe("FR");
    expect(url.searchParams.get("dkt")).toBe("R");
    expect(url.searchParams.get("cp")).toBe("O");
    expect(url.searchParams.get("rpp")).toBe("25");
    expect(url.searchParams.get("po")).toBe("50");
    expect(url.searchParams.get("cs")).toBe("15");
    expect(url.searchParams.get("np")).toBe("3");
    expect(url.searchParams.get("sb")).toBe("postedDate");
    expect(url.searchParams.get("so")).toBe("DESC");
    expect(url.searchParams.get("cat")).toBe("EUMM");
  });

  test("omits undefined and empty query parameters but keeps zero values", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalNumRecords: 0, documents: [] }));
    const client = new OrchidClient({ fetch });
    await client.searchDocuments({ s: "", countsOnly: 0, po: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()].sort()).toEqual(["countsOnly", "po"]);
    expect(url.searchParams.get("countsOnly")).toBe("0");
    expect(url.searchParams.get("po")).toBe("0");
  });

  test("sends the api key as a query parameter when configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ docketId: "SEC-2012-0044" }));
    const client = new OrchidClient({ fetch, apiKey: "demo-key" });
    await client.getDocket({ docketId: "SEC-2012-0044" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("api_key")).toBe("demo-key");
  });

  test("honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json({ documents: [] }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.searchDocuments({});
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/documents.json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ docketId: "A-1" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDocket({ docketId: "A-1" })).resolves.toEqual({ docketId: "A-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.searchDocuments({}).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad request" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDocket({ docketId: "bad" })).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDocket({ docketId: "A-1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.searchDocuments({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/docket.json")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getDocket({ docketId: "A-1" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /docket.{response_format}",
      "GET /document.{response_format}",
      "GET /documents.{response_format}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_docket handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ docketId: "EPA-HQ-OAR-2011-0028" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_docket");
    if (!tool) {
      throw new Error("get_docket tool missing");
    }
    const result = await tool.handler({ docketId: "EPA-HQ-OAR-2011-0028", responseFormat: "json" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"docketId\":\"EPA-HQ-OAR-2011-0028\"}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/regulations/v3/docket.json");
  });

  test("get_docket handler rejects a missing docketId", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("get_docket", {});
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("search_documents handler validates input and forwards paging", async () => {
    const { fetch, calls } = mockFetch(() => json({ totalNumRecords: 0, documents: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("search_documents", { rpp: "7" });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("search_documents", { s: "water", rpp: "100", po: 200, so: "ASC" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("s")).toBe("water");
    expect(url.searchParams.get("rpp")).toBe("100");
    expect(url.searchParams.get("po")).toBe("200");
    expect(url.searchParams.get("so")).toBe("ASC");
  });

  test("get_document handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_document", { documentId: "X-1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
  });
});
