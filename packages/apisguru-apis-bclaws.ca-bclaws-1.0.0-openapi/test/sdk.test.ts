import { describe, expect, test } from "bun:test";
import {
  ASPECT_IDS,
  ApiError,
  BcLawsClient,
  SDK_ENDPOINTS,
  createClient,
  fillPath,
  isAspectId,
  type FetchLike,
} from "../src/client";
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
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /content/{aspectId}",
      "GET /content/{aspectId}/{civixDocumentId}",
      "GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}",
      "GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/search/{searchString}",
      "GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml",
      "GET /document/id/{aspectId}/{civixIndexId}/{civixDocumentId}/xml/search/{searchString}",
      "GET /search/{aspectId}/fullsearch",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("BcLawsClient", () => {
  test("listAspectContent requests the aspect listing", async () => {
    const payload = { items: [{ name: "statreg" }] };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new BcLawsClient({ fetch });
    const result = await client.listAspectContent("complete");
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://www.bclaws.ca/civix/content/complete");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getAspectDocument encodes the document identifier", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const client = createClient({ fetch });
    await client.getAspectDocument("complete", "statreg");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/civix/content/complete/statreg");
  });

  test("getDocumentHtml returns raw HTML text", async () => {
    const { fetch, calls } = mockFetch(
      () => new Response("<html><body>Water Act</body></html>", { status: 200 })
    );
    const client = new BcLawsClient({ fetch });
    const html = await client.getDocumentHtml({
      aspectId: "complete",
      civixIndexId: "statreg",
      civixDocumentId: "01009_01",
    });
    expect(html).toContain("Water Act");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/civix/document/id/complete/statreg/01009_01"
    );
    expect(calls[0]?.headers.get("Accept")).toBe("*/*");
  });

  test("searchDocumentHtml encodes the search string in the path", async () => {
    const { fetch, calls } = mockFetch(() => new Response("ok", { status: 200 }));
    const client = new BcLawsClient({ fetch });
    await client.searchDocumentHtml({
      aspectId: "complete",
      civixIndexId: "statreg",
      civixDocumentId: "01009_01",
      searchString: "water quality",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/civix/document/id/complete/statreg/01009_01/search/water%20quality"
    );
  });

  test("getDocumentXml and searchDocumentXml target the xml routes", async () => {
    const { fetch, calls } = mockFetch(() => new Response("<xml/>", { status: 200 }));
    const client = new BcLawsClient({ fetch });
    await client.getDocumentXml({
      aspectId: "oic",
      civixIndexId: "statreg",
      civixDocumentId: "01009_01",
    });
    await client.searchDocumentXml({
      aspectId: "oic",
      civixIndexId: "statreg",
      civixDocumentId: "01009_01",
      searchString: "water",
    });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/civix/document/id/oic/statreg/01009_01/xml");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe(
      "/civix/document/id/oic/statreg/01009_01/xml/search/water"
    );
  });

  test("fullSearch forwards every required query parameter", async () => {
    const payload = { items: [{ id: "01009_01" }], total: 1 };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = new BcLawsClient({ fetch, baseUrl: "http://www.bclaws.ca/civix/" });
    const result = await client.fullSearch("complete", {
      q: "water",
      s: "0",
      e: 20,
      nFrag: 5,
      lFrag: 100,
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.protocol).toBe("http:");
    expect(url.pathname).toBe("/civix/search/complete/fullsearch");
    expect(url.searchParams.get("q")).toBe("water");
    expect(url.searchParams.get("s")).toBe("0");
    expect(url.searchParams.get("e")).toBe("20");
    expect(url.searchParams.get("nFrag")).toBe("5");
    expect(url.searchParams.get("lFrag")).toBe("100");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ok: true })
    );
    const client = new BcLawsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listAspectContent("complete")).resolves.toEqual({ ok: true });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new BcLawsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listAspectContent("complete").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad aspect" }, 400));
    const client = new BcLawsClient({ fetch, maxRetries: 3 });
    await expect(client.listAspectContent("complete")).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new BcLawsClient({ fetch, maxRetries: 0 });
    await expect(client.listAspectContent("complete")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new BcLawsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.listAspectContent("complete", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new BcLawsClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/content/complete")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new BcLawsClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.listAspectContent("complete")).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("path helpers", () => {
  test("fillPath encodes every placeholder", () => {
    expect(fillPath("/a/{one}/b/{two}", { one: "x y", two: "z/1" })).toBe("/a/x%20y/b/z%2F1");
  });

  test("fillPath rejects missing placeholders", () => {
    expect(() => fillPath("/a/{one}", {})).toThrow("Missing path parameter: one");
  });

  test("isAspectId accepts only documented aspects", () => {
    expect(ASPECT_IDS).toHaveLength(9);
    expect(isAspectId("complete")).toBe(true);
    expect(isAspectId("arch_oic")).toBe(true);
    expect(isAspectId("nope")).toBe(false);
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

  test("list_aspect_content handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ items: [{ name: "statreg" }] }));
    const tools = createMcpTools(new BcLawsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_aspect_content");
    if (!tool) {
      throw new Error("list_aspect_content tool missing");
    }
    const result = await tool.handler({ aspectId: "complete" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"items\":[{\"name\":\"statreg\"}]}");
  });

  test("full_search validates input and forwards paging parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ items: [] }));
    const server = createMcpServer(new BcLawsClient({ fetch }));
    const invalid = await server.callTool("full_search", { aspectId: "complete", q: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("full_search", {
      aspectId: "complete",
      q: "water",
      s: "0",
      e: 20,
      nFrag: 5,
      lFrag: 100,
    });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("q")).toBe("water");
    expect(url.searchParams.get("nFrag")).toBe("5");
  });

  test("get_document_html reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new BcLawsClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_document_html", {
      aspectId: "complete",
      civixIndexId: "statreg",
      civixDocumentId: "01009_01",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new BcLawsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(7);
  });
});
