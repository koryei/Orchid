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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(15);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "GET",
      path: "/issue-tracking/collections",
      operationId: "collectionsAll",
    });
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(15);
    expect(keys).toContain(
      "PATCH /issue-tracking/collections/{collection_id}/tickets/{ticket_id}/comments/{id}"
    );
    expect(keys).toContain("POST /issue-tracking/collections/{collection_id}/tickets");
    expect(keys).toContain("GET /issue-tracking/collections/{collection_id}/users/{id}");
  });
});

describe("OrchidClient", () => {
  test("collectionsAll sends paging, sort and pass_through with auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
      serviceId: "jira",
    });
    const result = await client.collectionsAll({
      limit: 5,
      cursor: "abc",
      raw: true,
      fields: "id,name",
      sort: { by: "name", direction: "desc" },
      passThrough: { search: "it" },
    });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/issue-tracking/collections");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("raw")).toBe("true");
    expect(url.searchParams.get("fields")).toBe("id,name");
    expect(url.searchParams.get("sort[by]")).toBe("name");
    expect(url.searchParams.get("sort[direction]")).toBe("desc");
    expect(url.searchParams.get("pass_through[search]")).toBe("it");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("jira");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("collectionsOne interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "apideck-io" } }));
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const collection = await client.collectionsOne({ collectionId: "apideck/io" });
    expect(collection.data).toEqual({ id: "apideck-io" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/issue-tracking/collections/apideck%2Fio");
  });

  test("ticket listing forwards sort and repeated filter values", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch });
    await client.collectionTicketsAll({
      collectionId: "col-1",
      limit: 10,
      sort: { by: "created_at", direction: "asc" },
      filter: { status: ["open", "closed"], assignee_id: "u1" },
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/issue-tracking/collections/col-1/tickets");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("sort[by]")).toBe("created_at");
    expect(url.searchParams.get("filter[status]")).toBe("open,closed");
    expect(url.searchParams.get("filter[assignee_id]")).toBe("u1");
  });

  test("ticket create, update and delete send JSON bodies with the right verbs", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "t-1" } }));
    const client = new OrchidClient({ fetch });
    await client.collectionTicketsAdd({
      collectionId: "col-1",
      ticket: { subject: "Help", status: "open" },
    });
    await client.collectionTicketsUpdate({
      collectionId: "col-1",
      ticketId: "t-1",
      ticket: { status: "closed" },
    });
    await client.collectionTicketsDelete({ collectionId: "col-1", ticketId: "t-1" });
    expect(calls.map((call) => call.method)).toEqual(["POST", "PATCH", "DELETE"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/issue-tracking/collections/col-1/tickets",
      "/issue-tracking/collections/col-1/tickets/t-1",
      "/issue-tracking/collections/col-1/tickets/t-1",
    ]);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ subject: "Help", status: "open" });
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ status: "closed" });
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[2]?.body).toBeNull();
  });

  describe("nested resources", () => {
    test("comments and users hit nested paths", async () => {
      const { fetch, calls } = mockFetch(() => json({ data: { id: "c-1" } }));
      const client = new OrchidClient({ fetch });
      await client.collectionTicketCommentsAll({ collectionId: "col", ticketId: "t-1" });
      await client.collectionTicketCommentsAdd({
        collectionId: "col",
        ticketId: "t-1",
        comment: { body: "What provider?" },
      });
      await client.collectionTicketCommentsOne({
        collectionId: "col",
        ticketId: "t-1",
        id: "c-1",
        limit: 1,
      });
      await client.collectionTicketCommentsUpdate({
        collectionId: "col",
        ticketId: "t-1",
        id: "c-1",
        comment: { body: "Updated" },
      });
      await client.collectionTicketCommentsDelete({
        collectionId: "col",
        ticketId: "t-1",
        id: "c-1",
      });
      await client.collectionUsersAll({ collectionId: "col" });
      await client.collectionUsersOne({ collectionId: "col", id: "u-1" });
      await client.collectionTagsAll({ collectionId: "col" });

      const paths = calls.map((call) => new URL(call.url).pathname);
      expect(paths).toEqual([
        "/issue-tracking/collections/col/tickets/t-1/comments",
        "/issue-tracking/collections/col/tickets/t-1/comments",
        "/issue-tracking/collections/col/tickets/t-1/comments/c-1",
        "/issue-tracking/collections/col/tickets/t-1/comments/c-1",
        "/issue-tracking/collections/col/tickets/t-1/comments/c-1",
        "/issue-tracking/collections/col/users",
        "/issue-tracking/collections/col/users/u-1",
        "/issue-tracking/collections/col/tags",
      ]);
      expect(new URL(calls[2]?.url ?? "").searchParams.get("limit")).toBe("1");
      expect(calls.map((call) => call.method)).toEqual([
        "GET",
        "POST",
        "GET",
        "PATCH",
        "DELETE",
        "GET",
        "GET",
        "GET",
      ]);
    });
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.collectionsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.collectionsOne({ collectionId: "col" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx errors and rejects malformed JSON", async () => {
    const unauthorized = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch: unauthorized.fetch, maxRetries: 3 });
    await expect(client.collectionUsersAll({ collectionId: "col" })).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.collectionsAll()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, non-HTTP base URLs and pins the request origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/issue-tracking/collections/{collection_id}")).toThrow(
      "Missing path parameter: collection_id"
    );
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    const hostile = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl(
      "/issue-tracking/collections/{collection_id}",
      { collection_id: "../../evil.test/steal" }
    );
    expect(hostile.origin).toBe("https://example.test");
    expect(hostile.pathname).toBe("/issue-tracking/collections/..%2F..%2Fevil.test%2Fsteal");
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const client = new OrchidClient({ fetch, apiKey: "key\r\nX-Injected: 1" });
    await expect(client.collectionsAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(15);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(15);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    const ids = MCP_TOOLS.map((tool) => tool.operationId);
    expect(ids).toContain("collectionsAll");
    expect(ids).toContain("collectionTicketsAdd");
    expect(ids).toContain("collectionTicketCommentsUpdate");
    expect(ids).toContain("collectionUsersOne");
  });

  test("collection_tickets_one handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "t-1" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "collection_tickets_one");
    if (!tool) {
      throw new Error("collection_tickets_one tool missing");
    }
    const result = await tool.handler({ collectionId: "col", ticketId: "t-1", fields: "id" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "t-1" } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      "/issue-tracking/collections/col/tickets/t-1"
    );
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("collections_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("collections_one", { collectionId: "col" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(15);
    expect(server.version).toBe("10.0.0");
    expect(server.name).toBe("apisguru-apis-apideck.com-issue-tracking-10.0.0-openapi");
  });
});
