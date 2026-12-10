import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SureVoipClient,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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
  test("covers every OpenAPI operation exactly once", () => {
    expect(SDK_ENDPOINTS).toHaveLength(30);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /");
    expect(keys).toContain("POST /announcements");
    expect(keys).toContain("POST /calls");
    expect(keys).toContain("POST /charges");
    expect(keys).toContain("GET /customers/{account}");
    expect(keys).toContain("GET /customers/{account}/announcements");
    expect(keys).toContain("GET /customers/{account}/announcements/{announcement_id}");
    expect(keys).toContain("DELETE /customers/{account}/announcements/{announcement_id}");
    expect(keys).toContain("POST /support/echo");
    expect(keys).toContain("GET /support/ip-address");
    expect(keys).toContain("GET /support/service-status");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("SureVoipClient", () => {
  test("getServiceStatus hits /service-status and decodes JSON", async () => {
    const { fetch, calls } = mockFetch(() => json([{ id: 1, status: "operational" }]));
    const client = new SureVoipClient({ fetch });
    const result = await client.getServiceStatus();
    expect(result).toEqual([{ id: 1, status: "operational" }]);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.surevoip.co.uk/service-status");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getCustomer substitutes the account path parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ company_name: "Acme", balance: 42 }));
    const client = createClient({ fetch });
    const customer = await client.getCustomer(1234);
    expect(customer).toEqual({ company_name: "Acme", balance: 42 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/customers/1234");
  });

  test("deleteCustomerAnnouncement encodes both path parameters and uses DELETE", async () => {
    const { fetch, calls } = mockFetch(() => new Response("", { status: 204 }));
    const client = new SureVoipClient({ fetch });
    await client.deleteCustomerAnnouncement(9, "abc/def");
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/customers/9/announcements/abc%2Fdef");
  });

  test("listResources forwards hypermedia and content-type query params", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "OK" }));
    const client = new SureVoipClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.listResources({ hypermedia: "no", contentType: "text/xml" });
    expect(result).toEqual({ status: "OK" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/");
    expect(url.searchParams.get("hypermedia")).toBe("no");
    expect(url.searchParams.get("content-type")).toBe("text/xml");
  });

  test("createCall serialises the JSON payload and sets Content-Type", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ Call: "in-progress", Location: "https://api.surevoip.co.uk/calls/1" }, 202)
    );
    const client = new SureVoipClient({ fetch });
    const payload = { to: "442035159995", from: "442035159999", caller_id: "1224900123" };
    const created = await client.createCall(payload);
    expect(created).toEqual({ Call: "in-progress", Location: "https://api.surevoip.co.uk/calls/1" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("echo round-trips an arbitrary payload through POST /support/echo", async () => {
    const { fetch, calls } = mockFetch((_url, init) =>
      new Response(init?.body ?? "{}", { status: 200, headers: { "Content-Type": "application/json" } })
    );
    const client = new SureVoipClient({ fetch });
    const echoed = await client.echo({ hello: "world", n: 3 });
    expect(echoed).toEqual({ hello: "world", n: 3 });
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/support/echo");
  });

  test("retries 429 honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json([{ id: 1 }])
    );
    const client = new SureVoipClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listSip()).resolves.toEqual([{ id: 1 }]);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new SureVoipClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listSms().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new SureVoipClient({ fetch, maxRetries: 3 });
    await expect(client.getBilling()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SureVoipClient({ fetch, maxRetries: 0 });
    await expect(client.listTopups()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new SureVoipClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listPartners({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and missing path parameters", async () => {
    const client = new SureVoipClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/sip")).toThrow("Unsupported protocol");
    const http = new SureVoipClient({ baseUrl: "https://example.test" });
    expect(() => http.call("GET", "/customers/{account}")).toThrow("Missing path parameter: account");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(30);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(30);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_service_status handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ status: "operational" }]));
    const tools = createMcpTools(new SureVoipClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_service_status");
    if (!tool) {
      throw new Error("get_service_status tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"status\":\"operational\"}]");
  });

  test("get_customer validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "forbidden" }, 403));
    const server = createMcpServer(new SureVoipClient({ fetch }));
    const invalid = await server.callTool("get_customer", { account: -1 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_customer", { account: 7 });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("create_call forwards the dial plan to POST /calls", async () => {
    const { fetch, calls } = mockFetch(() => json({ Call: "queued" }, 202));
    const server = createMcpServer(new SureVoipClient({ fetch }));
    const result = await server.callTool("create_call", {
      to: "442035159995",
      from: "442035159999",
      caller_id: "1224900123",
      options: { connect_key: 1, play_audio: [{ announcement_id: "zgL4QmsB" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent.to).toBe("442035159995");
    expect(sent.options.play_audio[0].announcement_id).toBe("zgL4QmsB");
  });

  test("unknown tools return an error result and listTools reports every tool", async () => {
    const server = createMcpServer(new SureVoipClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(30);
    expect(server.name).toBe("apisguru-apis-surevoip.co.uk-9dcb0dc8-openapi");
  });
});
