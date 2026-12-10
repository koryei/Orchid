import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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

function empty(status = 200): Response {
  return new Response(null, { status });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /contacts",
      "GET /contacts/lists",
      "POST /contacts/lists",
      "DELETE /contacts/lists/{listid}",
      "PUT /contacts/lists/{listid}",
      "DELETE /contacts/{contactid}",
      "PUT /contacts/{contactid}",
      "POST /subscription/{listid}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(SDK_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("listContacts hits /contacts with paging and list filters", async () => {
    const page = { page: [{ _id: "c1", email: "a@b.c" }], total: 1 };
    const { fetch, calls } = mockFetch(() => json(page));
    const client = new OrchidClient({ fetch, apiKey: "my-key" });
    const result = await client.listContacts({ listid: "list-1", offset: 5, limit: 10, sort: "-email" });
    expect(result).toEqual(page);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.inboxroute.com");
    expect(url.pathname).toBe("/api/contacts");
    expect(url.searchParams.get("listid")).toBe("list-1");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("sort")).toBe("-email");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("my-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("listContactLists omits undefined query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ page: [], total: 0 }));
    const client = createClient({ fetch });
    const result = await client.listContactLists({ limit: 2 });
    expect(result).toEqual({ page: [], total: 0 });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/api/contacts/lists");
    expect(url.searchParams.has("offset")).toBe(false);
    expect(url.searchParams.get("limit")).toBe("2");
  });

  test("createContactList posts a JSON body and returns the new id", async () => {
    const { fetch, calls } = mockFetch(() => json({ _id: "new-list-id" }));
    const client = new OrchidClient({ fetch });
    const created = await client.createContactList({ name: "Newsletter" });
    expect(created).toEqual({ _id: "new-list-id" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Newsletter" });
  });

  test("path parameters are URL-encoded and the empty 200 body resolves to undefined", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new OrchidClient({ fetch });
    const result = await client.deleteContactList("a/b c");
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/contacts/lists/a%2Fb%20c");
  });

  test("updateContactList sends PUT with the list id in the path", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new OrchidClient({ fetch });
    await client.updateContactList("list-9", { name: "Renamed" });
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/contacts/lists/list-9");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ name: "Renamed" });
  });

  test("deleteContact and updateContact target /contacts/{contactid}", async () => {
    const { fetch, calls } = mockFetch(() => empty());
    const client = new OrchidClient({ fetch });
    await client.deleteContact("contact-1");
    await client.updateContact("contact-2", { status: 1, email: "x@y.z" });
    expect(calls).toHaveLength(2);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/contacts/contact-1");
    expect(calls[1]?.method).toBe("PUT");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/api/contacts/contact-2");
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({ status: 1, email: "x@y.z" });
  });

  test("subscribe posts to /subscription/{listid} and accepts a 204 empty response", async () => {
    const { fetch, calls } = mockFetch(() => empty(204));
    const client = new OrchidClient({ fetch });
    const result = await client.subscribe("list-1", {
      email: "a@b.c",
      singleoptin: true,
      ip: "127.0.0.1",
      confirmed: "2024-01-01T00:00:00Z",
    });
    expect(result).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/api/subscription/list-1");
    expect(JSON.parse(calls[0]?.body ?? "{}").email).toBe("a@b.c");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json([{ message: "slow down" }], 429, { "Retry-After": "0" }) : json({ total: 0 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listContactLists()).resolves.toEqual({ total: 0 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json([{ classification: "Unavailable" }], 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listContacts().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual([{ classification: "Unavailable" }]);
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 and keeps the parsed error body", async () => {
    const body = [{ classification: "AccesDenied", message: "Invalid api key" }];
    const { fetch, calls } = mockFetch(() => json(body, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    const error = await client.listContactLists().catch((err: unknown) => err);
    expect(calls).toHaveLength(1);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(401);
      expect(error.body).toEqual(body);
    }
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listContacts()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listContactLists({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and empty path segments", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/contacts")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => empty()).fetch });
    expect(() => client.deleteContact("")).toThrow("Path parameter must not be empty");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_contact_lists handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ page: [{ _id: "l1" }], total: 1 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_contact_lists");
    if (!tool) {
      throw new Error("list_contact_lists tool missing");
    }
    const result = await tool.handler({ limit: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"page\":[{\"_id\":\"l1\"}],\"total\":1}");
  });

  test("subscribe handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json([{ classification: "ValidationError" }], 422));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("subscribe", { listid: "l1", body: {} });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("subscribe", { listid: "l1", body: { email: "a@b.c" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("422:")).toBe(true);
  });

  test("delete_contact returns ok for an empty 200 response", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => empty()).fetch }));
    const result = await server.callTool("delete_contact", { contactid: "c1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });

  test("unknown tools return an error result and listTools matches MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.listTools().map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
  });
});
