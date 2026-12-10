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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique operation id", () => {
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(keys).toEqual([
      "DELETE /v1/blocks/{id}",
      "GET /v1/blocks/{id}",
      "PATCH /v1/blocks/{id}",
      "GET /v1/blocks/{id}/children",
      "PATCH /v1/blocks/{id}/children",
      "GET /v1/comments",
      "GET /v1/databases/{id}",
      "PATCH /v1/databases/{id}",
      "POST /v1/databases/{id}/query",
      "GET /v1/pages/{id}",
      "PATCH /v1/pages/{id}",
      "GET /v1/pages/{page_id}/properties/{property_id}",
      "GET /v1/users/{id}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("retrieveAPage resolves the path template and sends auth + version headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ object: "page", id: "abc" }));
    const client = new OrchidClient({ fetch, token: "secret-token", notionVersion: "2022-06-28" });
    const page = await client.retrieveAPage({ id: "abc" });
    expect(page).toEqual({ object: "page", id: "abc" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.notion.com/v1/pages/abc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer secret-token");
    expect(calls[0]?.headers.get("Notion-Version")).toBe("2022-06-28");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("per-call notionVersion overrides the client default", async () => {
    const { fetch, calls } = mockFetch(() => json({ object: "user" }));
    const client = createClient({ fetch, notionVersion: "2021-08-16" });
    await client.retrieveAUser({ id: "user-1", notionVersion: "2022-06-28" });
    expect(calls[0]?.headers.get("Notion-Version")).toBe("2022-06-28");
    expect(calls[0]?.url).toBe("https://api.notion.com/v1/users/user-1");
  });

  test("queryADatabase posts a JSON body to the query endpoint", async () => {
    const { fetch, calls } = mockFetch(() => json({ object: "list", results: [] }));
    const client = new OrchidClient({ fetch });
    const result = await client.queryADatabase({
      id: "db-1",
      body: { filter: { property: "Status", select: { equals: "Reading" } } },
    });
    expect(result).toEqual({ object: "list", results: [] });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://api.notion.com/v1/databases/db-1/query");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      filter: { property: "Status", select: { equals: "Reading" } },
    });
  });

  test("retrieveBlockChildren forwards page_size as a query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ object: "list", results: [] }));
    const client = new OrchidClient({ fetch });
    await client.retrieveBlockChildren({ id: "block-1", pageSize: 100 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/blocks/block-1/children");
    expect(url.searchParams.get("page_size")).toBe("100");
  });

  test("retrieveComments forwards the block_id filter", async () => {
    const { fetch, calls } = mockFetch(() => json({ object: "list", results: [] }));
    const client = new OrchidClient({ fetch });
    await client.retrieveComments({ blockId: "block-9", pageSize: "50" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/comments");
    expect(url.searchParams.get("block_id")).toBe("block-9");
    expect(url.searchParams.get("page_size")).toBe("50");
  });

  test("retrieveAPagePropertyItem encodes both path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ object: "property_item" }));
    const client = new OrchidClient({ fetch });
    await client.retrieveAPagePropertyItem({ pageId: "p 1", propertyId: "a/b" });
    expect(calls[0]?.url).toBe("https://api.notion.com/v1/pages/p%201/properties/a%2Fb");
  });

  test("deleteABlock uses the DELETE method and appendBlockChildren patches children", async () => {
    const { fetch, calls } = mockFetch(() => json({ archived: true }));
    const client = new OrchidClient({ fetch });
    await client.deleteABlock({ id: "b1" });
    await client.appendBlockChildren({ id: "b1", body: { children: [] } });
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.notion.com/v1/blocks/b1");
    expect(calls[1]?.method).toBe("PATCH");
    expect(calls[1]?.url).toBe("https://api.notion.com/v1/blocks/b1/children");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ object: "database" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.retrieveADatabase({ id: "db" })).resolves.toEqual({ object: "database" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.updatePageProperties({ id: "p1", body: {} }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.retrieveABlock({ id: "b1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.retrieveAUser({ id: "u1" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.retrieveAPage({ id: "p1" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("blocks SSRF attempts and missing path parameters", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/users/{id}", { id: "1" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().buildUrl("/v1/pages/{id}", {})).toThrow("Missing path parameter: id");
  });

  test("rejects CRLF injection in header values", async () => {
    const client = new OrchidClient({ headers: { "X-Evil": "a\r\nInjected: 1" } });
    await expect(client.retrieveAUser({ id: "u1" })).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("retrieve_a_page handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ object: "page", id: "p1" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "retrieve_a_page");
    if (!tool) {
      throw new Error("retrieve_a_page tool missing");
    }
    const result = await tool.handler({ id: "p1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"object\":\"page\",\"id\":\"p1\"}");
  });

  test("query_a_database validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("query_a_database", { id: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("query_a_database", { id: "db", body: { page_size: 1 } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-notion.com-1.0.0-openapi");
  });
});
