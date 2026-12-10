import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const sampleLead = { name: "Elon Musk", company_name: "Spacex" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS).toHaveLength(5);
    expect(SDK_ENDPOINTS).toEqual([
      { method: "GET", path: "/lead/leads", operationId: "leadsAll" },
      { method: "POST", path: "/lead/leads", operationId: "leadsAdd" },
      { method: "GET", path: "/lead/leads/{id}", operationId: "leadsOne" },
      { method: "PATCH", path: "/lead/leads/{id}", operationId: "leadsUpdate" },
      { method: "DELETE", path: "/lead/leads/{id}", operationId: "leadsDelete" },
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).size).toBe(5);
  });
});

describe("OrchidClient", () => {
  test("leadsAll sends paging, deepObject filters, sorting and auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 200, data: [] }));
    const client = new OrchidClient({
      fetch,
      apiKey: "key-123",
      appId: "app-1",
      consumerId: "consumer-1",
      serviceId: "pipedrive",
    });
    const result = await client.leadsAll({
      limit: 5,
      cursor: "abc",
      fields: "name,emails.email",
      filter: { first_name: "Elon" },
      sort: { by: "created_at", direction: "desc" },
    });
    expect(result.status_code).toBe(200);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://unify.apideck.com");
    expect(url.pathname).toBe("/lead/leads");
    expect(url.searchParams.get("limit")).toBe("5");
    expect(url.searchParams.get("cursor")).toBe("abc");
    expect(url.searchParams.get("fields")).toBe("name,emails.email");
    expect(url.searchParams.get("filter[first_name]")).toBe("Elon");
    expect(url.searchParams.get("sort[by]")).toBe("created_at");
    expect(url.searchParams.get("sort[direction]")).toBe("desc");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer key-123");
    expect(calls[0]?.headers.get("x-apideck-app-id")).toBe("app-1");
    expect(calls[0]?.headers.get("x-apideck-consumer-id")).toBe("consumer-1");
    expect(calls[0]?.headers.get("x-apideck-service-id")).toBe("pipedrive");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("leadsAdd posts the JSON body and returns the unified id envelope", async () => {
    const { fetch, calls } = mockFetch(() => json({ status_code: 201, data: { id: "12345" } }, 201));
    const client = createClient({ fetch });
    const created = await client.leadsAdd({ lead: sampleLead, raw: true });
    expect(created.data).toEqual({ id: "12345" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify(sampleLead));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("raw")).toBe("true");
  });

  test("leadsOne interpolates and encodes path parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ data: { id: "1", name: "Elon", company_name: "Spacex" } })
    );
    const client = createClient({ fetch, baseUrl: "https://example.test/" });
    const lead = await client.leadsOne({ id: "a/b c", fields: "name" });
    expect(lead.data?.name).toBe("Elon");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/lead/leads/a%2Fb%20c");
    expect(url.searchParams.get("fields")).toBe("name");
  });

  test("leadsUpdate patches and leadsDelete deletes the addressed lead", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      json({ status_code: 200, data: { id: "1" }, operation: call === 1 ? "update" : "delete" })
    );
    const client = new OrchidClient({ fetch });
    const updated = await client.leadsUpdate({
      id: "1",
      lead: { name: "Elon", company_name: "Spacex" },
    });
    const deleted = await client.leadsDelete({ id: "1" });
    expect(updated.operation).toBe("update");
    expect(deleted.operation).toBe("delete");
    expect(calls.map((call) => call.method)).toEqual(["PATCH", "DELETE"]);
    expect(calls.map((call) => new URL(call.url).pathname)).toEqual([
      "/lead/leads/1",
      "/lead/leads/1",
    ]);
    expect(calls[0]?.body).toBe(JSON.stringify({ name: "Elon", company_name: "Spacex" }));
    expect(calls[1]?.body).toBeUndefined();
  });

  test("retries 429 honouring Retry-After, then succeeds", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ data: [] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.leadsAll()).resolves.toEqual({ data: [] });
    expect(calls).toHaveLength(2);
  });

  test("surfaces ApiError once retries on 503 are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.leadsOne({ id: "1" }).catch((err: unknown) => err);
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
    await expect(client.leadsAll()).rejects.toThrow("HTTP 401");
    expect(unauthorized.calls).toHaveLength(1);

    const malformed = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client2 = new OrchidClient({ fetch: malformed.fetch, maxRetries: 0 });
    await expect(client2.leadsOne({ id: "1" })).rejects.toThrow("Malformed JSON response");
  });

  test("rejects missing path params, non-HTTP base URLs and CRLF header injection", async () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/lead/leads/{id}")).toThrow("Missing path parameter: id");
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/lead/leads")).toThrow(
      "Unsupported protocol"
    );
    const { fetch } = mockFetch(() => json({ data: [] }));
    const evil = new OrchidClient({ fetch, apiKey: "key\r\nX-Evil: 1", maxRetries: 0 });
    await expect(evil.leadsAll()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one strict-Zod tool per OpenAPI operation", () => {
    expect(MCP_TOOLS).toHaveLength(5);
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /lead/leads",
      "POST /lead/leads",
      "GET /lead/leads/{id}",
      "PATCH /lead/leads/{id}",
      "DELETE /lead/leads/{id}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "leadsAll",
      "leadsAdd",
      "leadsOne",
      "leadsUpdate",
      "leadsDelete",
    ]);
  });

  test("leads_one handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "1", name: "Elon" } }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "leads_one");
    if (!tool) {
      throw new Error("leads_one tool missing");
    }
    const result = await tool.handler({ id: "1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ data: { id: "1", name: "Elon" } }));
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/lead/leads/1");
  });

  test("leads_add handler validates the lead payload before calling the API", async () => {
    const { fetch, calls } = mockFetch(() => json({ data: { id: "9" } }, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "leads_add");
    if (!tool) {
      throw new Error("leads_add tool missing");
    }
    const invalid = await tool.handler({ lead: { company_name: "Spacex" } });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);

    const valid = await tool.handler({ lead: sampleLead });
    expect(valid.isError).toBeUndefined();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("leads_all", { limit: 0 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("leads_delete", { id: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result while listTools covers all tools", async () => {
    const { fetch } = mockFetch(() => json({ data: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(5);
    expect(server.name).toBe("apisguru-apis-apideck.com-lead-10.0.0-openapi");
    expect(server.version).toBe("10.0.0");
  });
});
