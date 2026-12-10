import { describe, expect, test } from "bun:test";
import { ApiError, MasterDataClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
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
  test("covers all 26 OpenAPI operations", () => {
    expect(SDK_ENDPOINTS).toHaveLength(26);
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toContain(
      "POST /api/dataentities/{dataEntityName}/documents/{id}/clusters"
    );
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    const unique = new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    expect(unique.size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("MasterDataClient", () => {
  test("sends app credentials and creates a customer address", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "AD-1", Href: "http://api.vtex.com/AD-1" }));
    const client = new MasterDataClient({ fetch, appKey: "key", appToken: "token" });
    const created = await client.createNewCustomerAddress({ city: "Metropolis" }, { schema: "address-v1" });
    expect(created.Id).toBe("AD-1");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-VTEX-API-AppKey")).toBe("key");
    expect(calls[0]?.headers.get("X-VTEX-API-AppToken")).toBe("token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ city: "Metropolis" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/Address/documents");
    expect(url.searchParams.get("_schema")).toBe("address-v1");
  });

  test("getDocument interpolates both path parameters and projects fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "Client-1", email: "clark.kent@examplemail.com" }));
    const client = createClient({ fetch });
    const doc = await client.getDocument("Client", "Client-1", { fields: "_all" });
    expect(doc.email).toBe("clark.kent@examplemail.com");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/Client/documents/Client-1");
    expect(url.searchParams.get("_fields")).toBe("_all");
  });

  test("updateEntireDocument forwards _where and the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({ Id: "Client-1", Href: "http://api.vtex.com/Client-1" }));
    const client = new MasterDataClient({ fetch });
    await client.updateEntireDocument("Client", "Client-1", { firstName: "Clark" }, { where: "email is not null" });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("PUT");
    expect(url.searchParams.get("_where")).toBe("email is not null");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ firstName: "Clark" });
  });

  test("searchDocuments maps query parameters and the REST-Range header", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "Client-1" }]));
    const client = new MasterDataClient({ fetch });
    const results = await client.searchDocuments("Client", {
      where: "firstName is not null",
      fields: "email,firstName",
      sort: "firstName ASC",
      keyword: "Maria",
      range: "resources=0-10",
    });
    expect(results).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/Client/search");
    expect(url.searchParams.get("_where")).toBe("firstName is not null");
    expect(url.searchParams.get("_fields")).toBe("email,firstName");
    expect(url.searchParams.get("_sort")).toBe("firstName ASC");
    expect(url.searchParams.get("_keyword")).toBe("Maria");
    expect(calls[0]?.headers.get("REST-Range")).toBe("resources=0-10");
  });

  test("scrollDocuments forwards the scroll token", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "Client-2" }]));
    const client = new MasterDataClient({ fetch });
    await client.scrollDocuments("Client", { token: "token-value" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/Client/scroll");
    expect(url.searchParams.get("_token")).toBe("token-value");
  });

  test("validateDocumentByClusters stringifies the rule list", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 200 }));
    const client = new MasterDataClient({ fetch });
    await client.validateDocumentByClusters("Client", "Client-1", [{ name: "male", rule: "gender=male" }]);
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "[]")).toEqual([{ name: "male", rule: "gender=male" }]);
  });

  test("putIndices and versions endpoints reach the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new MasterDataClient({ fetch });
    await client.putIndices("Client", { name: "emailIndex", multiple: false, fields: "email" });
    await client.listVersions("Client", "Client-1", { load: true, fields: "id" });
    await client.getVersion("Client", "Client-1", "v1");
    await client.putVersion("Client", "Client-1", "v1");
    expect(calls.map((call) => `${call.method} ${new URL(call.url).pathname}`)).toEqual([
      "PUT /api/dataentities/Client/indices",
      "GET /api/dataentities/Client/documents/Client-1/versions",
      "GET /api/dataentities/Client/documents/Client-1/versions/v1",
      "PUT /api/dataentities/Client/documents/Client-1/versions/v1",
    ]);
    const versionsUrl = new URL(calls[1]?.url ?? "");
    expect(versionsUrl.searchParams.get("load")).toBe("true");
    expect(versionsUrl.searchParams.get("fields")).toBe("id");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      name: "emailIndex",
      multiple: false,
      fields: "email",
    });
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ id: "Client-1" })
    );
    const client = new MasterDataClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getDocument("Client", "Client-1")).resolves.toEqual({ id: "Client-1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 503, message: "down" }, 503));
    const client = new MasterDataClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getIndices("Client").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: 503, message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 403, message: "Unauthorized access" }, 403));
    const client = new MasterDataClient({ fetch, maxRetries: 3 });
    await expect(client.getSchemas("Client")).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MasterDataClient({ fetch, maxRetries: 0 });
    await expect(client.getSchemas("Client")).rejects.toThrow("Malformed JSON response");
  });

  test("rejects path traversal in path parameters", () => {
    const client = new MasterDataClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.getDocument("Client", "../admin")).toThrow("Invalid path parameter");
    expect(() => client.getIndices("")).toThrow("Invalid path parameter");
  });

  test("rejects unsupported base URL protocols", () => {
    const client = new MasterDataClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/dataentities/Client/schemas")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new MasterDataClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(client.getIndices("Client")).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MasterDataClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getIndices("Client", { signal: controller.signal })).rejects.toThrow("aborted");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort()).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`).sort()
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_document handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: "Client-1", email: "clark.kent@examplemail.com" }));
    const tools = createMcpTools(new MasterDataClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_document");
    if (!tool) {
      throw new Error("get_document tool missing");
    }
    const result = await tool.handler({ dataEntityName: "Client", id: "Client-1", fields: "email" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"id\":\"Client-1\",\"email\":\"clark.kent@examplemail.com\"}");
    expect(new URL(calls[0]?.url ?? "").searchParams.get("_fields")).toBe("email");
  });

  test("search_documents handler validates input and forwards filters", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: "Client-1" }]));
    const server = createMcpServer(new MasterDataClient({ fetch }));
    const invalid = await server.callTool("search_documents", { where: 5 });
    expect(invalid.isError).toBe(true);
    const ok = await server.callTool("search_documents", { dataEntityName: "Client", where: "email is not null" });
    expect(ok.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/dataentities/Client/search");
    expect(url.searchParams.get("_where")).toBe("email is not null");
  });

  test("create_new_document handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: 400, message: "Invalid information in JSON" }, 400));
    const server = createMcpServer(new MasterDataClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("create_new_document", {
      dataEntityName: "Client",
      body: { email: "clark.kent@examplemail.com" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("400:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new MasterDataClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
  });
});
