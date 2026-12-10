import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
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

const BASE = "https://www.zoomconnect.com/app";

interface SpecOperation {
  method: string;
  path: string;
}

function specOperations(): SpecOperation[] {
  const specPath = new URL("../../../specs/valid/apisguru-apis-zoomconnect.com-1-swagger.json", import.meta.url);
  const doc = JSON.parse(readFileSync(specPath, "utf8")) as { paths?: Record<string, Record<string, unknown>> };
  const methods = ["get", "post", "put", "patch", "delete", "head", "options"];
  const out: SpecOperation[] = [];
  for (const [path, ops] of Object.entries(doc.paths ?? {})) {
    for (const method of methods) {
      if (ops[method] && typeof ops[method] === "object") {
        out.push({ method: method.toUpperCase(), path });
      }
    }
  }
  return out;
}

describe("SDK endpoint manifest", () => {
  test("covers 100% of the OpenAPI operations", () => {
    const expected = specOperations().map((op) => `${op.method} ${op.path}`).sort();
    const actual = SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`).sort();
    expect(actual).toEqual(expected);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getBalance hits the balance endpoint with auth headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ creditBalance: 42.5, links: [] }));
    const client = new OrchidClient({ fetch, email: "dev@example.test", token: "secret-token" });
    const balance = await client.getBalance();
    expect(balance).toEqual({ creditBalance: 42.5, links: [] });
    expect(calls[0]?.url).toBe(`${BASE}/api/rest/v1/account/balance`);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("email")).toBe("dev@example.test");
    expect(calls[0]?.headers.get("token")).toBe("secret-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getStatistics forwards query filters", async () => {
    const { fetch, calls } = mockFetch(() => json({ grandTotal: { total: 3 } }));
    const client = createClient({ fetch });
    await client.getStatistics({ from: "01-01-2024", to: "31-01-2024", calculateCreditValue: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/app/api/rest/v1/account/statistics");
    expect(url.searchParams.get("from")).toBe("01-01-2024");
    expect(url.searchParams.get("to")).toBe("31-01-2024");
    expect(url.searchParams.get("calculateCreditValue")).toBe("true");
  });

  test("sendSms posts a JSON body with the Content-Type header", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageId: "msg-1" }));
    const client = new OrchidClient({ fetch });
    const result = await client.sendSms({ recipientNumber: "+27820000000", message: "hello" });
    expect(result).toEqual({ messageId: "msg-1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify({ recipientNumber: "+27820000000", message: "hello" }));
  });

  test("path parameters are URL encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ contactId: "a b/c" }));
    const client = new OrchidClient({ fetch });
    await client.getContact("a b/c");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/app/api/rest/v1/contacts/a%20b%2Fc");
  });

  test("sendUrlGet puts the token in the path and the rest in the query", async () => {
    const { fetch, calls } = mockFetch(() => json("ok"));
    const client = new OrchidClient({ fetch });
    await client.sendUrlGet({ token: "tok-1", recipientNumber: "+27820000000", message: "hi" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/app/api/rest/v1/sms/send-url/tok-1");
    expect(url.searchParams.get("recipientNumber")).toBe("+27820000000");
    expect(url.searchParams.get("message")).toBe("hi");
    expect(url.searchParams.has("token")).toBe(false);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json({ creditBalance: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getBalance()).resolves.toEqual({ creditBalance: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listGroups().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getBalance()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.listTemplates()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getBalance({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/api/rest/v1/account/balance")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, email: "a\r\nX-Evil: 1" });
    await expect(client.getBalance()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const expected = specOperations().map((op) => `${op.method} ${op.path}`).sort();
    const actual = MCP_TOOLS.map((tool) => `${tool.method.toUpperCase()} ${tool.path}`).sort();
    expect(actual).toEqual(expected);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpectedField: true }).success).toBe(false);
    }
  });

  test("get_balance handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ creditBalance: 7 }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_balance");
    if (!tool) {
      throw new Error("get_balance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"creditBalance\":7}");
  });

  test("send_sms handler posts the validated body", async () => {
    const { fetch, calls } = mockFetch(() => json({ messageId: "m-9" }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("send_sms", { body: { recipientNumber: "+27820000000", message: "hi" } });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"messageId\":\"m-9\"}");
    expect(calls[0]?.method).toBe("POST");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("get_statistics", { from: 5 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_balance", {});
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-zoomconnect.com-1-swagger");
  });
});
