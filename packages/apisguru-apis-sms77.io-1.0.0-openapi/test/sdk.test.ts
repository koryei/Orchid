import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SmsResponse,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers });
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

function text(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "text/plain" } });
}

const EXPECTED_ENDPOINTS = [
  "GET /analytics",
  "GET /balance",
  "GET /contacts",
  "POST /contacts",
  "GET /hooks",
  "POST /hooks",
  "POST /lookup",
  "POST /lookup/cnam",
  "POST /lookup/format",
  "POST /lookup/hlr",
  "POST /lookup/mnp",
  "GET /pricing",
  "POST /sms",
  "GET /status",
  "POST /validate_for_voice",
  "POST /voice",
];

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(EXPECTED_ENDPOINTS);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(EXPECTED_ENDPOINTS.length);
  });
});

describe("OrchidClient", () => {
  test("balance decodes the plain-text amount and sends the API key header", async () => {
    const { fetch, calls } = mockFetch(() => text("12.34"));
    const client = new OrchidClient({ fetch, apiKey: "secret-key" });
    expect(await client.balance()).toBe(12.34);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://gateway.seven.io/api/balance");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-API-Key")).toBe("secret-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("balance rejects a non-numeric payload", async () => {
    const { fetch } = mockFetch(() => text("not-a-number"));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.balance()).rejects.toThrow("Malformed balance response");
  });

  test("sms posts every flag and required field as query parameters", async () => {
    const payload: SmsResponse = {
      balance: 10.5,
      messages: [{ id: "123", recipient: "491701234567", success: true }],
      sms_type: "direct",
      success: "100",
      total_price: 0.075,
    };
    const { fetch, calls } = mockFetch(() => json(payload));
    const client = createClient({ fetch });
    const result = await client.sms({
      to: "491701234567",
      text: "Hello orchid",
      from: "Orchid",
      unicode: 1,
      flash: 0,
      json: 1,
      foreign_id: "abc-1",
    });
    expect(result).toEqual(payload);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.pathname).toBe("/api/sms");
    expect(url.searchParams.get("to")).toBe("491701234567");
    expect(url.searchParams.get("text")).toBe("Hello orchid");
    expect(url.searchParams.get("from")).toBe("Orchid");
    expect(url.searchParams.get("unicode")).toBe("1");
    expect(url.searchParams.get("flash")).toBe("0");
    expect(url.searchParams.get("json")).toBe("1");
    expect(url.searchParams.get("foreign_id")).toBe("abc-1");
    expect(url.searchParams.has("delay")).toBe(false);
  });

  test("lookup joins number arrays with a comma and forwards the type", async () => {
    const { fetch, calls } = mockFetch(() => json({ code: 100, success: true }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    await client.lookup({ type: "hlr", number: ["491701234567", "491709876543"], json: "1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/lookup");
    expect(url.searchParams.get("type")).toBe("hlr");
    expect(url.searchParams.get("number")).toBe("491701234567,491709876543");
    expect(url.searchParams.get("json")).toBe("1");
  });

  test("status forwards msg_id and returns plain text", async () => {
    const { fetch, calls } = mockFetch(() => text("DELIVERED\n2020-01-09 15:41:30.656\n"));
    const client = new OrchidClient({ fetch });
    const result = await client.status({ msg_id: "abc123" });
    expect(result.startsWith("DELIVERED")).toBe(true);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("msg_id")).toBe("abc123");
  });

  test("hooksPost sends the webhook subscription fields", async () => {
    const { fetch, calls } = mockFetch(() => json({ id: 42, success: true }));
    const client = new OrchidClient({ fetch });
    const result = await client.hooksPost({
      action: "subscribe",
      target_url: "https://example.test/hook",
      event_type: "dlr",
      request_method: "JSON",
    });
    expect(result).toEqual({ id: 42, success: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("POST");
    expect(url.searchParams.get("action")).toBe("subscribe");
    expect(url.searchParams.get("target_url")).toBe("https://example.test/hook");
    expect(url.searchParams.get("event_type")).toBe("dlr");
    expect(url.searchParams.get("request_method")).toBe("JSON");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ countCountries: 1, countNetworks: 2 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.pricing()).resolves.toEqual({ countCountries: 1, countNetworks: 2 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.balance().catch((err: unknown) => err);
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
    await expect(client.voice({ to: "491701234567", text: "hi" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful JSON response", async () => {
    const { fetch } = mockFetch(
      () => new Response("{not-json", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.analytics()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.contactsGet({ action: "read" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols in the base URL", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/balance")).toThrow("Unsupported protocol");
  });

  test("rejects CRLF sequences in header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, apiKey: "key\r\nInjected: 1", maxRetries: 0 });
    await expect(client.balance()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(EXPECTED_ENDPOINTS);
    for (const tool of MCP_TOOLS) {
      expect(tool.name.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("balance tool executes the SDK call", async () => {
    const { fetch } = mockFetch(() => text("42.5"));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "balance");
    if (!tool) {
      throw new Error("balance tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("42.5");
  });

  test("sms_send handler serializes the JSON response", async () => {
    const { fetch } = mockFetch(() => json({ success: "100", total_price: 0.075 }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("sms_send", { to: "491701234567", text: "hi", json: 1 });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"success":"100","total_price":0.075}');
  });

  test("sms_send validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("sms_send", { to: "491701234567" });
    expect(invalid.isError).toBe(true);
    const wrongFlag = await server.callTool("sms_send", { to: "491701234567", text: "hi", unicode: 2 });
    expect(wrongFlag.isError).toBe(true);
    const failure = await server.callTool("sms_send", { to: "491701234567", text: "hi" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(EXPECTED_ENDPOINTS.length);
  });
});
