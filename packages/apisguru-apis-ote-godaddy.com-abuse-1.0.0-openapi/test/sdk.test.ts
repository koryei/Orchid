import { describe, expect, test } from "bun:test";
import {
  ABUSE_TYPES,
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
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

const TICKET = {
  ticketId: "1234567",
  reporter: "shopper-1",
  domainIp: "evil.example.com",
  closed: false,
  type: "PHISHING",
  target: "Example Bank",
  source: "https://evil.example.com/login",
  createdAt: "2024-01-01T00:00:00.000Z",
  closedAt: "2024-01-02T00:00:00.000Z",
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/abuse/tickets",
      "POST /v1/abuse/tickets",
      "GET /v1/abuse/tickets/{ticketId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getTickets forwards filters and pagination as query params", async () => {
    const payload = {
      ticketIds: ["1", "2"],
      pagination: { total: 2, next: "/v1/abuse/tickets?offset=2" },
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.getTickets({
      type: "PHISHING",
      closed: true,
      sourceDomainOrIp: "evil.example.com",
      target: "Example Bank",
      createdStart: "2024-01-01T00:00:00.000Z",
      createdEnd: "2024-02-01T00:00:00.000Z",
      limit: 10,
      offset: 5,
    });
    expect(result).toEqual(payload);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/v1/abuse/tickets");
    expect(url.searchParams.get("type")).toBe("PHISHING");
    expect(url.searchParams.get("closed")).toBe("true");
    expect(url.searchParams.get("sourceDomainOrIp")).toBe("evil.example.com");
    expect(url.searchParams.get("target")).toBe("Example Bank");
    expect(url.searchParams.get("createdStart")).toBe("2024-01-01T00:00:00.000Z");
    expect(url.searchParams.get("createdEnd")).toBe("2024-02-01T00:00:00.000Z");
    expect(url.searchParams.get("limit")).toBe("10");
    expect(url.searchParams.get("offset")).toBe("5");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("omits undefined and empty query parameters", async () => {
    const { fetch, calls } = mockFetch(() => json({ ticketIds: [] }));
    const client = new OrchidClient({ fetch });
    await client.getTickets({ type: undefined, target: "" });
    const url = new URL(calls[0]?.url ?? "");
    expect([...url.searchParams.keys()]).toEqual([]);
  });

  test("createTicket posts a JSON body and returns the new ticket id", async () => {
    const { fetch, calls } = mockFetch(() => json({ u_number: "9876543" }, 201));
    const client = new OrchidClient({
      fetch,
      headers: { Authorization: "sso-key key:secret" },
    });
    const created = await client.createTicket({
      type: "MALWARE",
      source: "https://evil.example.com/payload.exe",
      target: "Example Bank",
      intentional: true,
      info: "server logs attached",
    });
    expect(created.u_number).toBe("9876543");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.headers.get("Authorization")).toBe("sso-key key:secret");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      type: "MALWARE",
      source: "https://evil.example.com/payload.exe",
      target: "Example Bank",
      intentional: true,
      info: "server logs attached",
    });
  });

  test("getTicketInfo encodes the ticket id and honours a custom baseUrl", async () => {
    const { fetch, calls } = mockFetch(() => json(TICKET));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const ticket = await client.getTicketInfo("12 34");
    expect(ticket.ticketId).toBe("1234567");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/abuse/tickets/12%2034");
  });

  test("rejects path traversal and empty path parameters", async () => {
    const { fetch, calls } = mockFetch(() => json(TICKET));
    const client = new OrchidClient({ fetch });
    await expect(client.getTicketInfo("../admin")).rejects.toThrow("Invalid path parameter");
    await expect(client.getTicketInfo("a/b")).rejects.toThrow("Invalid path parameter");
    await expect(client.getTicketInfo("..")).rejects.toThrow("Invalid path parameter");
    await expect(client.getTicketInfo("")).rejects.toThrow("Path parameter must not be empty");
    await expect(client.getTicketInfo("a\nb")).rejects.toThrow("Invalid control character");
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ code: "TOO_MANY_REQUESTS", message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ ticketIds: ["1"] })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getTickets()).resolves.toEqual({ ticketIds: ["1"] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ code: "UNAVAILABLE", message: "down" }, 503)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getTickets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ code: "UNAVAILABLE", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: "INVALID", message: "bad" }, 422));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getTickets({ limit: 100 })).rejects.toThrow("HTTP 422");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getTickets()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getTickets({}, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported base URL protocols and CRLF header injection", async () => {
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => insecure.buildUrl("/v1/abuse/tickets")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({ ticketIds: [] }));
    const injected = new OrchidClient({ fetch, headers: { "X-Evil": "a\r\nb" } });
    await expect(injected.getTickets()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /v1/abuse/tickets",
      "POST /v1/abuse/tickets",
      "GET /v1/abuse/tickets/{ticketId}",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("list_abuse_tickets handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ ticketIds: ["1", "2"] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_abuse_tickets");
    if (!tool) {
      throw new Error("list_abuse_tickets tool missing");
    }
    const result = await tool.handler({ type: "SPAM", limit: 2 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"ticketIds":["1","2"]}');
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("type")).toBe("SPAM");
    expect(url.searchParams.get("limit")).toBe("2");
  });

  test("create_abuse_ticket validates input and posts the ticket", async () => {
    const { fetch, calls } = mockFetch(() => json({ u_number: "42" }, 201));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_abuse_ticket", { type: "NOT_A_TYPE" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const ok = await server.callTool("create_abuse_ticket", {
      type: "PHISHING",
      source: "https://evil.example.com",
    });
    expect(ok.isError).toBeUndefined();
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      type: "PHISHING",
      source: "https://evil.example.com",
    });
  });

  test("get_abuse_ticket handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ code: "NOT_FOUND", message: "no ticket" }, 404));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("get_abuse_ticket", { ticketId: "999" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("404:")).toBe(true);
  });

  test("unknown tools return an error result and every abuse type is accepted", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json({ ticketIds: [] })).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(3);
    for (const type of ABUSE_TYPES) {
      const ok = await server.callTool("list_abuse_tickets", { type });
      expect(ok.isError).toBeUndefined();
    }
  });
});
