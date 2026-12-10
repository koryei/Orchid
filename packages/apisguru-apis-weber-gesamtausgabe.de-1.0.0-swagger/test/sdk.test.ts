import { describe, expect, test } from "bun:test";
import {
  ApiError,
  DOC_TYPES,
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
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

const EXPECTED = [
  "GET /application/newID",
  "GET /application/status",
  "GET /code/findByElement/{element}",
  "GET /documents",
  "GET /documents/findByAuthor/{authorID}",
  "GET /documents/findByDate",
  "GET /documents/findByMention/{docID}",
  "GET /documents/{docID}",
  "GET /facets/{facet}",
  "GET /search/entity",
];

const DOCUMENT = {
  docID: "A002068",
  docType: "letters",
  title: "Brief an Friedrich Wilhelm Gubitz",
  uri: "https://weber-gesamtausgabe.de/A002068",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
    expect(DOC_TYPES).toHaveLength(12);
  });
});

describe("OrchidClient", () => {
  test("listDocuments sends the docType, offset and limit query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json([DOCUMENT]));
    const client = createClient({ fetch });
    const documents = await client.listDocuments({ docType: ["letters", "diaries"], limit: 5 });
    expect(documents).toEqual([DOCUMENT]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://weber-gesamtausgabe.de");
    expect(url.pathname).toBe("/api/v1/documents");
    expect(url.searchParams.get("docType")).toBe("letters,diaries");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("offset")).toBeNull();
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getDocumentsById encodes the docID path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json([DOCUMENT]));
    const client = new OrchidClient({ fetch });
    await client.getDocumentsById("A002068/../evil");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/v1/documents/A002068%2F..%2Fevil");
  });

  test("findDocumentsByDate sends fromDate and toDate", async () => {
    const { fetch, calls } = mockFetch(() => json([]));
    const client = new OrchidClient({
      fetch,
      baseUrl: "http://localhost:8080/exist/apps/WeGA-WebApp/api/v1/",
    });
    await client.findDocumentsByDate({ fromDate: "1786-11-18", toDate: "1820-01-01", limit: 2 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/exist/apps/WeGA-WebApp/api/v1/documents/findByDate");
    expect(url.searchParams.get("fromDate")).toBe("1786-11-18");
    expect(url.searchParams.get("toDate")).toBe("1820-01-01");
    expect(url.searchParams.get("limit")).toBe("2");
  });

  test("every helper targets its own documented path", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getStatus();
    await client.createNewId({ docType: ["persons"] });
    await client.listDocuments();
    await client.findDocumentsByAuthor("A002068", { offset: 1 });
    await client.findDocumentsByDate({ fromDate: "1786-11-18" });
    await client.findDocumentsByMention("A002068");
    await client.getDocumentsById("A002068");
    await client.findCodeSamplesByElement("persName");
    await client.getFacet("sender", { scope: "indices", docType: ["letters"] });
    await client.searchEntity({ q: "Weber", limit: 1 });
    expect(calls.map((call) => new URL(call.url).pathname.replace("/api/v1", ""))).toEqual([
      "/application/status",
      "/application/newID",
      "/documents",
      "/documents/findByAuthor/A002068",
      "/documents/findByDate",
      "/documents/findByMention/A002068",
      "/documents/A002068",
      "/code/findByElement/persName",
      "/facets/sender",
      "/search/entity",
    ]);
    expect(new URL(calls[8]?.url ?? "").searchParams.get("scope")).toBe("indices");
    expect(new URL(calls[8]?.url ?? "").searchParams.get("docType")).toBe("letters");
    expect(new URL(calls[7]?.url ?? "").searchParams.get("namespace")).toBe(
      "http://www.tei-c.org/ns/1.0"
    );
    expect(new URL(calls[9]?.url ?? "").searchParams.get("q")).toBe("Weber");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([DOCUMENT])
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listDocuments()).resolves.toEqual([DOCUMENT]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getStatus().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 400 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad facet" }, 400));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.getFacet("sender", { scope: "indices", docType: ["letters"] })
    ).rejects.toThrow("HTTP 400");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getStatus()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects invalid protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/documents")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json([]));
    const injected = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.listDocuments()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getStatus({ signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(EXPECTED);
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
      expect(entry.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_documents handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json([DOCUMENT]));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const entry = tools.find((candidate) => candidate.name === "list_documents");
    if (!entry) {
      throw new Error("list_documents tool missing");
    }
    const result = await entry.handler({ limit: 3 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify([DOCUMENT]));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("3");
  });

  test("get_facet handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "missing" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_facet", {
      facet: "sender",
      scope: "nope",
      docType: ["letters"],
    });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_facet", {
      facet: "addressee",
      scope: "A002068",
      docType: ["letters"],
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("create_wega_id rejects a missing docType and unknown tools error", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const invalid = await server.callTool("create_wega_id", {});
    expect(invalid.isError).toBe(true);
    const unknown = await server.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED.length);
  });
});
