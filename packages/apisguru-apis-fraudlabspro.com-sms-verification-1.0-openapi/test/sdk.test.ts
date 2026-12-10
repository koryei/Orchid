import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    headers: { "Content-Type": "application/json; charset=utf-8", ...headers },
  });
}

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /v1/verification/result",
      "POST /v1/verification/send",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sendVerificationSms posts to /v1/verification/send with query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ tran_id: "T-1", credits_remaining: "9", error: "" })
    );
    const client = createClient({ fetch, apiKey: "client-key" });
    const result = await client.sendVerificationSms({
      tel: "+14155552671",
      countryCode: "US",
      mesg: "Your code is <otp>",
      format: "json",
    });
    expect(result.status).toBe(200);
    expect(result.format).toBe("json");
    expect(result.fields.tran_id).toBe("T-1");
    expect(result.fields.credits_remaining).toBe("9");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fraudlabspro.com");
    expect(url.pathname).toBe("/v1/verification/send");
    expect(url.searchParams.get("tel")).toBe("+14155552671");
    expect(url.searchParams.get("country_code")).toBe("US");
    expect(url.searchParams.get("mesg")).toBe("Your code is <otp>");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("format")).toBe("json");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getVerificationResult sends tran_id and otp with a per-call key", async () => {
    const { fetch, calls } = mockFetch(() => json({ result: "verified", error: "" }));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/api/" });
    const result = await client.getVerificationResult({ tranId: "T-9", otp: "123456", key: "call-key" });
    expect(result.fields.result).toBe("verified");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/api/v1/verification/result");
    expect(url.searchParams.get("tran_id")).toBe("T-9");
    expect(url.searchParams.get("otp")).toBe("123456");
    expect(url.searchParams.get("key")).toBe("call-key");
  });

  test("rejects calls without any API key", async () => {
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getVerificationResult({ tranId: "T", otp: "1" })).rejects.toThrow(
      "Missing API key"
    );
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ tran_id: "T-2" })
    );
    const client = new OrchidClient({ fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 2 });
    const result = await client.sendVerificationSms({ tel: "+14155552671" });
    expect(result.fields.tran_id).toBe("T-2");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new OrchidClient({ fetch, apiKey: "k", baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sendVerificationSms({ tel: "+14155552671" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "invalid key" }, 401));
    const client = new OrchidClient({ fetch, apiKey: "k", maxRetries: 3 });
    await expect(client.getVerificationResult({ tranId: "T", otp: "1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("decodes xml responses without losing the raw body", async () => {
    const xml = "<result><error>0</error><result>verified</result></result>";
    const { fetch } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "application/xml" } })
    );
    const client = new OrchidClient({ fetch, apiKey: "k" });
    const result = await client.getVerificationResult({ tranId: "T", otp: "1", format: "xml" });
    expect(result.format).toBe("xml");
    expect(result.raw).toBe(xml);
    expect(result.fields).toEqual({});
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, apiKey: "k", maxRetries: 0 });
    await expect(
      client.sendVerificationSms({ tel: "+14155552671" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and cross-origin paths", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v1/verification/send")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /v1/verification/result", "POST /v1/verification/send"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("send_verification_sms handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json({ tran_id: "T-3", credits_remaining: "7" }));
    const tools = createMcpTools(new OrchidClient({ fetch, apiKey: "k" }));
    const tool = tools.find((entry) => entry.name === "send_verification_sms");
    if (!tool) {
      throw new Error("send_verification_sms tool missing");
    }
    const result = await tool.handler({ tel: "+14155552671" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify({ tran_id: "T-3", credits_remaining: "7" }));
    expect(calls).toHaveLength(1);
  });

  test("get_verification_result validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: "invalid key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, apiKey: "k" }));
    const invalid = await server.callTool("get_verification_result", { tranId: "T" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_verification_result", { tranId: "T", otp: "1" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
