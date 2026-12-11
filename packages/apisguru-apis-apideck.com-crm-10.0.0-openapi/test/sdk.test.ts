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

function envelope<T>(data: T) {
  return {
    status_code: 200,
    status: "OK",
    service: "zoho-crm",
    resource: "contacts",
    operation: "all",
    data,
  };
}

describe("SDK endpoint manifest", () => {
  test("declares all 40 OpenAPI operations with unique keys", () => {
    expect(SDK_ENDPOINTS).toHaveLength(40);
    const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    expect(new Set(keys).size).toBe(40);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });

  test("covers each CRM resource with the five REST operations", () => {
    const resources = ["activities", "companies", "contacts", "leads", "notes", "opportunities", "pipelines", "users"];
    for (const resource of resources) {
      const base = `/crm/${resource}`;
      const keys = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`);
      expect(keys).toContain(`GET ${base}`);
      expect(keys).toContain(`POST ${base}`);
      expect(keys).toContain(`GET ${base}/{id}`);
      expect(keys).toContain(`PATCH ${base}/{id}`);
      expect(keys).toContain(`DELETE ${base}/{id}`);
    }
  });
});

describe("OrchidClient", () => {
  test("contactsAll sends pagination, deep filters and Apideck headers", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope([{ id: "1", name: "Elon Musk" }])));
    const client = new OrchidClient({
      fetch,
      apiKey: "secret-key",
      appId: "app-id",
      consumerId: "consumer-id",
      serviceId: "hubspot",
    });
    const result = await client.contactsAll({
      limit: 50,
      cursor: "abc",
      fields: "id,name",
      filter: { first_name: "Elon" },
      sort: { by: "created_at", direction: "desc" },
    });
    expect(result.data).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe("/crm/contacts");
    expect(url.searchParams.get("limit")).toBe("50");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("fields")).toBe("id,name");
    expect(url.searchParams.get("filter[first_name]")).toBe("Elon");
    expect(url.searchParams.get("sort[by]")).toBe("created_at");
    expect(call?.headers.get("Authorization")).toBe("Bearer secret-key");
    expect(call?.headers.get("x-apideck-app-id")).toBe("app-id");
    expect(call?.headers.get("x-apideck-consumer-id")).toBe("consumer-id");
    expect(call?.headers.get("x-apideck-service-id")).toBe("hubspot");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("companiesAdd posts a JSON body and forwards the raw flag", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ id: "42" }), 201));
    const client = new OrchidClient({ fetch });
    const result = await client.companiesAdd({ name: "SpaceX" }, { raw: true });
    expect(result.data).toEqual({ id: "42" });
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(new URL(call?.url ?? "").searchParams.get("raw")).toBe("true");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ name: "SpaceX" });
  });

  test("leadsOne encodes the id path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ id: "a/b c" })));
    const client = new OrchidClient({ fetch });
    await client.leadsOne("a/b c");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/crm/leads/a%2Fb%20c");
  });

  test("opportunitiesUpdate patches a record and notesDelete deletes one", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname.includes("opportunities") ? json(envelope({ id: "7" })) : json(envelope({ id: "9" }))
    );
    const client = new OrchidClient({ fetch });
    await client.opportunitiesUpdate("7", { title: "New Rocket" });
    await client.notesDelete("9");
    expect(calls[0]?.method).toBe("PATCH");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ title: "New Rocket" });
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/crm/notes/9");
  });

  test("pipelinesAll and usersOne work through the shared request path", async () => {
    const { fetch, calls } = mockFetch((url) =>
      url.pathname === "/crm/pipelines" ? json(envelope([])) : json(envelope({ id: "u1" }))
    );
    const client = new OrchidClient({ fetch });
    await client.pipelinesAll();
    await client.usersOne("u1", { fields: "id" });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/crm/pipelines");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/crm/users/u1");
    expect(new URL(calls[1]?.url ?? "").searchParams.get("fields")).toBe("id");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(envelope([]))
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.activitiesAll()).resolves.toMatchObject({ status_code: 200 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError with the parsed body", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.usersAll().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.contactsOne("1")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.notesAll()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.leadsAll({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/crm/leads")).toThrow("Unsupported protocol");
  });

  test("keeps hostile path input on the configured origin (SSRF blocked)", () => {
    const client = createClient({ baseUrl: "https://example.test/api" });
    for (const hostile of ["https://evil.test/crm/leads", "//evil.test/crm/leads", "/\\evil.test/crm"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://example.test");
      expect(url.hostname).toBe("example.test");
    }
  });

  test("rejects CRLF injection in header values", async () => {
    const { fetch } = mockFetch(() => json(envelope([])));
    const client = new OrchidClient({ fetch, headers: { "x-evil": "a\r\nb" } });
    await expect(client.leadsAll()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI endpoint with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(40);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys)).toEqual(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("contacts_list handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope([{ id: "1" }])));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "contacts_list");
    if (!tool) {
      throw new Error("contacts_list tool missing");
    }
    const result = await tool.handler({ limit: 5 });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toMatchObject({ data: [{ id: "1" }] });
    expect(new URL(calls[0]?.url ?? "").searchParams.get("limit")).toBe("5");
  });

  test("companies_add validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("companies_add", { body: "not-an-object" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("companies_add", { body: { name: "SpaceX" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("leads_update and notes_delete dispatch to the right SDK methods", async () => {
    const { fetch, calls } = mockFetch(() => json(envelope({ id: "1" })));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const updated = await server.callTool("leads_update", { id: "1", body: { name: "Elon" } });
    expect(updated.isError).toBeUndefined();
    const removed = await server.callTool("notes_delete", { id: "2" });
    expect(removed.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("PATCH");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/crm/leads/1");
    expect(calls[1]?.method).toBe("DELETE");
    expect(new URL(calls[1]?.url ?? "").pathname).toBe("/crm/notes/2");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(envelope([]))).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(40);
    expect(server.name).toBe("apisguru-apis-apideck.com-crm-10.0.0-openapi");
  });
});
