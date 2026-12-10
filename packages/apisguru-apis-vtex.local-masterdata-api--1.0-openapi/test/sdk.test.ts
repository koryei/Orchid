import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  MasterDataApiError,
  MasterDataClient,
  SDK_ENDPOINTS,
} from "../src/client.js";
import { MCP_TOOLS, MasterDataMcpServer, findTool } from "../src/mcp.js";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(responses: Response[]): { fetch: typeof fetch; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  const queue = [...responses];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = queue.shift();
    if (!next) {
      throw new Error("no mocked response left");
    }
    return next;
  };
  return { fetch: fetchFn as typeof fetch, calls };
}

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toHaveLength(20);
    expect(new Set(keys).size).toBe(20);
    expect(keys).toContain("GET /api/dataentities");
    expect(keys).toContain("POST /api/dataentities/{acronym}/documents/{id}/clusters");
    expect(keys).toContain("GET /api/dataentities/{acronym}/search");
    for (const endpoint of SDK_ENDPOINTS) {
      expect(endpoint.operationId.length).toBeGreaterThan(0);
    }
  });
});

describe("MasterDataClient", () => {
  test("listDataEntities sends auth headers to the default base URL", async () => {
    const entities = [{ acronym: "CL", name: "Cliente", primaryKeyType: "GUID", allowGetAll: false }];
    const mock = mockFetch([jsonResponse(entities)]);
    const client = new MasterDataClient({ appKey: "key-value", appToken: "token-value", fetch: mock.fetch });

    const result = await client.listDataEntities();

    expect(result).toEqual(entities);
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.method).toBe("GET");
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/api/dataentities`);
    expect(mock.calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key-value");
    expect(mock.calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token-value");
    expect(mock.calls[0]?.body).toBeUndefined();
  });

  test("getDocument interpolates path params and forwards the _fields query", async () => {
    const mock = mockFetch([jsonResponse({ email: "me@example.com" })]);
    const client = new MasterDataClient({ fetch: mock.fetch });

    await client.getDocument("CL", "abc-123", "email");

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/CL/documents/abc-123");
    expect(url.searchParams.get("_fields")).toBe("email");
  });

  test("createNewDocument posts the JSON body and returns the document reference", async () => {
    const reference = { Id: "CL-1", Href: "http://example.test/api/dataentities/CL/documents/1" };
    const mock = mockFetch([jsonResponse(reference)]);
    const client = new MasterDataClient({ baseUrl: "https://example.test/", fetch: mock.fetch });

    const result = await client.createNewDocument("CL", { email: "me@example.com" });

    expect(result).toEqual(reference);
    expect(mock.calls[0]?.method).toBe("POST");
    expect(mock.calls[0]?.url).toBe("https://example.test/api/dataentities/CL/documents");
    expect(mock.calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ email: "me@example.com" });
  });

  test("searchDocuments sets the REST-Range header and every filter query", async () => {
    const mock = mockFetch([jsonResponse([{ firstName: "Maria" }])]);
    const client = new MasterDataClient({ fetch: mock.fetch });

    await client.searchDocuments("CL", {
      _fields: "email,firstName",
      _where: "firstName is not null",
      _sort: "firstName ASC",
      range: "resources=0-49",
    });

    const headers = mock.calls[0]?.headers;
    expect(headers?.get("REST-Range")).toBe("resources=0-49");
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/CL/search");
    expect(url.searchParams.get("_fields")).toBe("email,firstName");
    expect(url.searchParams.get("_where")).toBe("firstName is not null");
    expect(url.searchParams.get("_sort")).toBe("firstName ASC");
  });

  test("scrollDocuments maps typed params onto the documented query names", async () => {
    const mock = mockFetch([jsonResponse([])]);
    const client = new MasterDataClient({ fetch: mock.fetch });

    await client.scrollDocuments("CL", { isCluster: true, size: 250, fields: "email", token: "tok" });

    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/CL/scroll");
    expect(url.searchParams.get("isCluster")).toBe("true");
    expect(url.searchParams.get("_size")).toBe("250");
    expect(url.searchParams.get("_fields")).toBe("email");
    expect(url.searchParams.get("_token")).toBe("tok");
  });

  test("retries retryable 503 responses and then succeeds", async () => {
    const mock = mockFetch([
      jsonResponse({ message: "unavailable" }, 503),
      jsonResponse({ email: "me@example.com" }),
    ]);
    const client = new MasterDataClient({ fetch: mock.fetch, maxRetries: 2, baseDelayMs: 1 });

    const result = await client.getDocument("CL", "1");

    expect(result).toEqual({ email: "me@example.com" });
    expect(mock.calls).toHaveLength(2);
  });

  test("throws MasterDataApiError carrying the response body on 400", async () => {
    const errorBody = { error: { code: "BadRequest", message: "Invalid information in JSON" } };
    const mock = mockFetch([jsonResponse(errorBody, 400)]);
    const client = new MasterDataClient({ fetch: mock.fetch, maxRetries: 0 });

    const failure = client.getDataEntityStructure("CL");
    await expect(failure).rejects.toBeInstanceOf(MasterDataApiError);
    await expect(failure).rejects.toMatchObject({ status: 400, body: errorBody });
  });

  test("rejects header values containing CRLF sequences", () => {
    expect(() => new MasterDataClient({ appKey: "bad\r\nInjected: 1" })).toThrow();
  });

  test("rejects path traversal attempts in path parameters", async () => {
    const mock = mockFetch([jsonResponse({})]);
    const client = new MasterDataClient({ fetch: mock.fetch });

    await expect(client.getDocument("CL", "../../admin")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls).toHaveLength(0);
  });

  test("aborts requests that exceed the configured timeout", async () => {
    const hangingFetch = ((_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    }) as typeof fetch;
    const client = new MasterDataClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    await expect(client.listDataEntities()).rejects.toThrow();
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with strict schemas and handlers", () => {
    const pairs = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    const expected = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort();
    expect(pairs).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("getDocument schema requires the acronym and id and rejects unknown keys", () => {
    const tool = findTool("getDocument");
    expect(tool).toBeDefined();
    const schema = tool?.inputSchema;
    expect(schema?.safeParse({ acronym: "CL", id: "1" }).success).toBe(true);
    expect(schema?.safeParse({ acronym: "CL" }).success).toBe(false);
    expect(schema?.safeParse({ acronym: "CL", id: "1", bogus: true }).success).toBe(false);
  });

  test("putScores schema validates the score entries", () => {
    const schema = findTool("putScores")?.inputSchema;
    const valid = { acronym: "CL", id: "1", scores: [{ key: "Payment", point: 1, until: "10m" }] };
    expect(schema?.safeParse(valid).success).toBe(true);
    expect(schema?.safeParse({ ...valid, scores: [] }).success).toBe(false);
    expect(
      schema?.safeParse({ ...valid, scores: [{ key: "Payment", point: "one", until: "10m" }] }).success
    ).toBe(false);
  });
});

describe("MasterDataMcpServer", () => {
  test("callTool validates input and executes the SDK handler for getDocument", async () => {
    const document = { email: "me@example.com", firstName: "Maria" };
    const mock = mockFetch([jsonResponse(document)]);
    const server = new MasterDataMcpServer({ appKey: "k", fetch: mock.fetch });

    const result = await server.callTool<typeof document>("getDocument", { acronym: "CL", id: "42" });

    expect(result.content[0]?.json).toEqual(document);
    expect(mock.calls[0]?.url).toBe(`${DEFAULT_BASE_URL}/api/dataentities/CL/documents/42`);
  });

  test("callTool executes the createNewDocument handler with the parsed payload", async () => {
    const reference = { Id: "SP-9", Href: "http://example.test/api/dataentities/SP/documents/9" };
    const mock = mockFetch([jsonResponse(reference)]);
    const server = new MasterDataMcpServer({ fetch: mock.fetch });

    const result = await server.callTool<typeof reference>("createNewDocument", {
      acronym: "SP",
      document: { name: "Sample" },
    });

    expect(result.content).toHaveLength(1);
    expect(result.content[0]?.json).toEqual(reference);
    expect(JSON.parse(mock.calls[0]?.body ?? "{}")).toEqual({ name: "Sample" });
  });

  test("callTool rejects invalid input before any HTTP call", async () => {
    const mock = mockFetch([]);
    const server = new MasterDataMcpServer({ fetch: mock.fetch });

    await expect(server.callTool("createNewDocument", { acronym: "CL" })).rejects.toThrow();
    expect(mock.calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    const server = new MasterDataMcpServer({ fetch: mockFetch([]).fetch });
    await expect(server.callTool("dropDatabase", {})).rejects.toThrow("Unknown MCP tool");
  });

  test("listTools reports every tool with its method and path", () => {
    const server = new MasterDataMcpServer();
    const tools = server.listTools();
    expect(tools).toHaveLength(SDK_ENDPOINTS.length);
    expect(tools.map((tool) => tool.name)).toContain("searchDocuments");
    expect(tools.find((tool) => tool.name === "deleteDocument")?.method).toBe("DELETE");
  });
});
