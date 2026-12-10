import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  SmsClient,
  createClient,
  normalizeFormat,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  form: URLSearchParams;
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
      form: new URLSearchParams(typeof init?.body === "string" ? init.body : ""),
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

const successPayload = {
  "message-count": "1",
  messages: [
    {
      to: "447700900000",
      "message-id": "0A0000000123ABCD1",
      "message-price": "0.03330000",
      status: "0",
      "remaining-balance": "3.14159265",
      network: "12345",
    },
  ],
};

const errorPayload = {
  "message-count": "1",
  messages: [{ status: "2", "error-text": "Missing to param" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual(["POST /{format}"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("send-an-sms");
  });

  test("normalizes the response format", () => {
    expect(normalizeFormat("JSON")).toBe("json");
    expect(normalizeFormat(" xml ")).toBe("xml");
    expect(() => normalizeFormat("yaml")).toThrow("Unsupported response format");
  });
});

describe("SmsClient", () => {
  test("sendSms posts a form-encoded body to /json", async () => {
    const { fetch, calls } = mockFetch(() => json(successPayload));
    const client = new SmsClient({ fetch, apiKey: "abcd1234", apiSecret: "abcdef0123456789" });
    const result = await client.sendSms({ from: "AcmeInc", to: "447700900000", text: "Hello World!" });

    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.url).toBe("https://rest.nexmo.com/sms/json");
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.form.get("api_key")).toBe("abcd1234");
    expect(call?.form.get("api_secret")).toBe("abcdef0123456789");
    expect(call?.form.get("from")).toBe("AcmeInc");
    expect(call?.form.get("to")).toBe("447700900000");
    expect(call?.form.get("text")).toBe("Hello World!");

    expect(result.status).toBe(200);
    expect(result.format).toBe("json");
    expect(result.messageCount).toBe(1);
    expect(result.messages[0]?.status).toBe("0");
    expect(result.errors).toHaveLength(0);
    expect(result.xml).toBeUndefined();
  });

  test("sendSms forwards every advanced parameter and serializes defaults", async () => {
    const { fetch, calls } = mockFetch(() => json(successPayload));
    const client = createClient({ fetch, apiKey: "abcd1234", apiSecret: "abcdef0123456789" });
    await client.sendSms({
      from: "AcmeInc",
      to: "447700900000",
      text: "Advanced",
      type: "unicode",
      ttl: 900000,
      "status-report-req": false,
      callback: "https://example.com/sms-dlr",
      "client-ref": "my-personal-reference",
      "message-class": 1,
      "protocol-id": 127,
      "account-ref": "customer1234",
      "content-id": "1107457532145798767",
      "entity-id": "1101456324675322134",
    });
    const form = calls[0]?.form;
    expect(form?.get("type")).toBe("unicode");
    expect(form?.get("ttl")).toBe("900000");
    expect(form?.get("status-report-req")).toBe("false");
    expect(form?.get("callback")).toBe("https://example.com/sms-dlr");
    expect(form?.get("client-ref")).toBe("my-personal-reference");
    expect(form?.get("message-class")).toBe("1");
    expect(form?.get("protocol-id")).toBe("127");
    expect(form?.get("account-ref")).toBe("customer1234");
    expect(form?.get("content-id")).toBe("1107457532145798767");
    expect(form?.get("entity-id")).toBe("1101456324675322134");
  });

  test("sendSms accepts per-message credentials and sig instead of api_secret", async () => {
    const { fetch, calls } = mockFetch(() => json(successPayload));
    const client = new SmsClient({ fetch });
    await client.sendSms({
      api_key: "wxyz9876",
      api_secret: "secret-secret",
      from: "AcmeInc",
      to: "447700900000",
      text: "Inline credentials",
    });
    expect(calls[0]?.form.get("api_key")).toBe("wxyz9876");
    expect(calls[0]?.form.get("api_secret")).toBe("secret-secret");

    const signed = mockFetch(() => json(successPayload));
    const signedClient = new SmsClient({ fetch: signed.fetch });
    await signedClient.sendSms({
      api_key: "wxyz9876",
      sig: "1A20E4E2069B609FDA6CECA9DE18D5CA",
      from: "AcmeInc",
      to: "447700900000",
      text: "Signed",
    });
    expect(signed.calls[0]?.form.get("sig")).toBe("1A20E4E2069B609FDA6CECA9DE18D5CA");
    expect(signed.calls[0]?.form.has("api_secret")).toBe(false);
  });

  test("sendSms can request the XML response format", async () => {
    const xml =
      '<mt-submission-response><messages count="1"><message><status>0</status><messageId>0A0000000123ABCD1</messageId></message></messages></mt-submission-response>';
    const { fetch, calls } = mockFetch(
      () => new Response(xml, { status: 200, headers: { "Content-Type": "text/xml" } })
    );
    const client = new SmsClient({ fetch, apiKey: "abcd1234", apiSecret: "abcdef0123456789" });
    const result = await client.sendSms(
      { from: "AcmeInc", to: "447700900000", text: "Xml please" },
      { format: "xml" }
    );
    expect(calls[0]?.url).toBe("https://rest.nexmo.com/sms/xml");
    expect(calls[0]?.headers.get("Accept")).toBe("text/xml");
    expect(result.format).toBe("xml");
    expect(result.messageCount).toBe(1);
    expect(result.xml).toBe(xml);
  });

  test("sendSms surfaces per-message errors without throwing", async () => {
    const { fetch } = mockFetch(() => json(errorPayload));
    const client = new SmsClient({ fetch, apiKey: "abcd1234", apiSecret: "abcdef0123456789" });
    const result = await client.sendSms({ from: "AcmeInc", to: "447700900000" });
    expect(result.messageCount).toBe(1);
    expect(result.messages).toHaveLength(0);
    expect(result.errors[0]?.status).toBe("2");
    expect(result.errors[0]?.["error-text"]).toBe("Missing to param");
  });

  test("sendSms validates the message before touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json(successPayload));
    const client = new SmsClient({ fetch, apiKey: "abcd1234", apiSecret: "abcdef0123456789" });
    await expect(client.sendSms({ from: "AcmeInc", to: "not-a-number" })).rejects.toThrow(
      "E.164 number"
    );
    await expect(client.sendSms({ from: "", to: "447700900000" })).rejects.toThrow("from is required");
    await expect(client.sendSms({ from: "AcmeInc", to: "447700900000", ttl: 10 })).rejects.toThrow(
      "ttl must be between"
    );
    await expect(
      client.sendSms({ from: "AcmeInc", to: "447700900000", callback: "ftp://example.com" })
    ).rejects.toThrow("Unsupported callback protocol");
    const noSecret = new SmsClient({ fetch, apiKey: "abcd1234" });
    await expect(noSecret.sendSms({ from: "AcmeInc", to: "447700900000" })).rejects.toThrow(
      "api_secret or sig is required"
    );
    const noKey = new SmsClient({ fetch });
    await expect(noKey.sendSms({ from: "AcmeInc", to: "447700900000" })).rejects.toThrow(
      "api_key is required"
    );
    expect(calls).toHaveLength(0);
  });

  test("buildUrl rejects unsupported protocols and trims the base path", () => {
    expect(() => new SmsClient({ baseUrl: "ftp://example.test" }).buildUrl("json")).toThrow(
      "Unsupported protocol"
    );
    const client = new SmsClient({ baseUrl: "https://example.test/sms/" });
    expect(client.buildUrl("json").toString()).toBe("https://example.test/sms/json");
    expect(client.buildUrl().toString()).toBe("https://example.test/sms/json");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ errors: [] }, 429, { "Retry-After": "0" }) : json(successPayload)
    );
    const client = new SmsClient({
      fetch,
      apiKey: "abcd1234",
      apiSecret: "abcdef0123456789",
      baseDelayMs: 1,
      maxRetries: 2,
    });
    const result = await client.sendSms({ from: "AcmeInc", to: "447700900000" });
    expect(result.messages[0]?.status).toBe("0");
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "down" }, 503));
    const client = new SmsClient({
      fetch,
      apiKey: "abcd1234",
      apiSecret: "abcdef0123456789",
      baseDelayMs: 1,
      maxRetries: 1,
    });
    const error = await client.sendSms({ from: "AcmeInc", to: "447700900000" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credential" }, 401));
    const client = new SmsClient({
      fetch,
      apiKey: "abcd1234",
      apiSecret: "abcdef0123456789",
      maxRetries: 3,
    });
    await expect(client.sendSms({ from: "AcmeInc", to: "447700900000" })).rejects.toThrow(
      "HTTP 401"
    );
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new SmsClient({
      fetch,
      apiKey: "abcd1234",
      apiSecret: "abcdef0123456789",
      maxRetries: 0,
    });
    await expect(client.sendSms({ from: "AcmeInc", to: "447700900000" })).rejects.toThrow(
      "Malformed JSON response"
    );
  });

  test("forwards custom headers and aborts via the caller signal", async () => {
    const controller = new AbortController();
    const seen: Headers[] = [];
    const fetchImpl: FetchLike = (_input, init) => {
      seen.push(new Headers(init?.headers));
      return new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    };
    const client = new SmsClient({
      fetch: fetchImpl,
      apiKey: "abcd1234",
      apiSecret: "abcdef0123456789",
      headers: { "X-Trace": "abc" },
      maxRetries: 0,
    });
    await expect(
      client.sendSms({ from: "AcmeInc", to: "447700900000" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
    expect(seen[0]?.get("X-Trace")).toBe("abc");
  });

  test("rejects CRLF header injection", async () => {
    const client = new SmsClient({
      fetch: mockFetch(() => json(successPayload)).fetch,
      apiKey: "abcd1234",
      apiSecret: "abcdef0123456789",
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.sendSms({ from: "AcmeInc", to: "447700900000" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(
      SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)
    );
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual(
      SDK_ENDPOINTS.map((entry) => entry.operationId)
    );
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("send_sms handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(successPayload));
    const tools = createMcpTools(
      new SmsClient({ fetch, apiKey: "abcd1234", apiSecret: "abcdef0123456789" })
    );
    const tool = tools.find((entry) => entry.name === "send_sms");
    if (!tool) {
      throw new Error("send_sms tool missing");
    }
    const result = await tool.handler({ from: "AcmeInc", to: "447700900000", text: "Hello" });
    expect(result.isError).toBeUndefined();
    const payload = JSON.parse(result.content[0]?.text ?? "{}");
    expect(payload.messageCount).toBe(1);
    expect(payload.messages[0]["message-id"]).toBe("0A0000000123ABCD1");
    expect(calls[0]?.form.get("text")).toBe("Hello");
  });

  test("send_sms validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "nope" }, 401));
    const server = createMcpServer(
      new SmsClient({ fetch, apiKey: "abcd1234", apiSecret: "abcdef0123456789", maxRetries: 0 })
    );
    const invalid = await server.callTool("send_sms", { from: "AcmeInc", to: "abc" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const failure = await server.callTool("send_sms", { from: "AcmeInc", to: "447700900000" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools covers all endpoints", async () => {
    const server = createMcpServer(new SmsClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(SDK_ENDPOINTS.length);
    expect(server.name).toBe("apisguru-apis-nexmo.com-sms-1.2.0-openapi");
    expect(server.version).toBe("1.2.0");
  });
});
