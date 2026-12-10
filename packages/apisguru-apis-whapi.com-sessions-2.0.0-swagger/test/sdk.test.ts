import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const TGT = `TGT-${"1".repeat(40)}`;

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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /tickets",
      "DELETE /tickets/{tgt}",
      "GET /tickets/{tgt}",
      "GET /tickets/{tgt}/serviceTicket",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("logIn posts the credentials as JSON with auth headers", async () => {
    const session = { ticket: TGT, expiryDateTime: "2024-01-01T00:00:00Z" };
    const { fetch, calls } = mockFetch(() => json(session));
    const client = new OrchidClient({ fetch, apiKey: "app-key", apiSecret: "app-secret", territory: "ES" });
    const result = await client.logIn({ username: "player1", password: "secret1", extended: true });

    expect(result).toEqual(session);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://sandbox.whapi.com/v2/sessions/tickets");
    expect(calls[0]?.headers.get("apiKey")).toBe("app-key");
    expect(calls[0]?.headers.get("apiSecret")).toBe("app-secret");
    expect(calls[0]?.headers.get("territory")).toBe("ES");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      username: "player1",
      password: "secret1",
      extended: true,
    });
  });

  test("validateSession hits the ticket path and forwards field-selection params", async () => {
    const { fetch, calls } = mockFetch(() => json({ valid: true }));
    const client = createClient({ fetch });
    const result = await client.validateSession(TGT, {
      fields: ["expiryDateTime", "extended"],
      exclude: "location",
      languageAsPerTerritory: false,
    });

    expect(result).toEqual({ valid: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/sessions/tickets/${TGT}`);
    expect(url.searchParams.get("fields")).toBe("expiryDateTime,extended");
    expect(url.searchParams.get("exclude")).toBe("location");
    expect(url.searchParams.get("languageAsPerTerritory")).toBe("false");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("logOut issues a DELETE and rejects malformed ticket identifiers", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: true }));
    const client = new OrchidClient({ fetch });
    await expect(client.logOut(TGT)).resolves.toEqual({ success: true });
    expect(calls[0]?.method).toBe("DELETE");
    await expect(client.logOut("short")).rejects.toThrow("Invalid tgt ticket format");
    expect(calls).toHaveLength(1);
  });

  test("getServiceTicket requires a target and appends it to the query", async () => {
    const { fetch, calls } = mockFetch(() => json({ ticket: "ST-1", location: "https://svc.test/" }));
    const client = new OrchidClient({ fetch });
    const ticket = await client.getServiceTicket(TGT, "https://svc.test/");
    expect(ticket.ticket).toBe("ST-1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/v2/sessions/tickets/${TGT}/serviceTicket`);
    expect(url.searchParams.get("target")).toBe("https://svc.test/");
    await expect(client.getServiceTicket(TGT, "")).rejects.toThrow("target is required");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json({ valid: false })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.validateSession(TGT)).resolves.toEqual({ valid: false });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "20501" }] }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.validateSession(TGT).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ errors: [{ code: "20501" }] });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 credential failures", async () => {
    const { fetch, calls } = mockFetch(() => json({ errors: [{ code: "20501" }] }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.logIn({ username: "player1", password: "secret1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.validateSession(TGT)).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.validateSession(TGT, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/tickets")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({ headers: { "X-Test": "value\r\nInjected: 1" } });
    await expect(injected.validateSession(TGT)).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual([
      "POST /tickets",
      "DELETE /tickets/{tgt}",
      "GET /tickets/{tgt}",
      "GET /tickets/{tgt}/serviceTicket",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("validate_session handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ valid: true }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "validate_session");
    if (!tool) {
      throw new Error("validate_session tool missing");
    }
    const result = await tool.handler({ tgt: TGT });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"valid\":true}");
  });

  test("log_in handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ errors: [{ code: "20501" }] }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("log_in", { username: "player1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("log_in", { username: "player1", password: "secret1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
  });
});
