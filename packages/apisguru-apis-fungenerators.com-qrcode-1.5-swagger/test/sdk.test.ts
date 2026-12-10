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

const generated = {
  success: { total: 1 },
  contents: [{ encoding: "base64", format: "png", content: "aW1hZ2U=" }],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "GET /qrcode/business_card",
      "POST /qrcode/decode",
      "GET /qrcode/email",
      "GET /qrcode/phone",
      "GET /qrcode/raw",
      "GET /qrcode/skype",
      "GET /qrcode/sms",
      "GET /qrcode/text",
      "GET /qrcode/url",
    ]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("qrcodeText sends text and format and decodes the JSON envelope", async () => {
    const { fetch, calls } = mockFetch(() => json(generated));
    const client = new OrchidClient({ fetch });
    const result = await client.qrcodeText({ text: "hello world", format: "svg" });
    expect(result).toEqual(generated);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://api.fungenerators.com");
    expect(url.pathname).toBe("/qrcode/text");
    expect(url.searchParams.get("text")).toBe("hello world");
    expect(url.searchParams.get("format")).toBe("svg");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("qrcodeUrl omits empty optional params and sends the API secret header", async () => {
    const { fetch, calls } = mockFetch(() => json(generated));
    const client = createClient({ fetch, apiKey: "secret-value" });
    await client.qrcodeUrl({ url: "https://example.test" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("url")).toBe("https://example.test");
    expect(url.searchParams.has("format")).toBe(false);
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-value");
  });

  test("qrcodeBusinessCard maps camelCase params to the OpenAPI query names", async () => {
    const { fetch, calls } = mockFetch(() => json(generated));
    const client = new OrchidClient({ fetch });
    await client.qrcodeBusinessCard({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.test",
      company: "Analytical",
      phoneWork: "123",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/qrcode/business_card");
    expect(url.searchParams.get("firstname")).toBe("Ada");
    expect(url.searchParams.get("lastname")).toBe("Lovelace");
    expect(url.searchParams.get("email")).toBe("ada@example.test");
    expect(url.searchParams.get("company")).toBe("Analytical");
    expect(url.searchParams.get("phone_work")).toBe("123");
    expect(url.searchParams.has("middlename")).toBe(false);
  });

  test("qrcodeDecode posts a urlencoded form body to /qrcode/decode", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ success: { total: 1 }, contents: { content_value: "http://fungenerators.com/qr-code/" } })
    );
    const client = new OrchidClient({ fetch });
    const result = await client.qrcodeDecode({ qrImage: "aW1hZ2U=" });
    expect(result.contents?.content_value).toBe("http://fungenerators.com/qr-code/");
    expect(calls[0]?.method).toBe("POST");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/qrcode/decode");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    expect(calls[0]?.body).toBe("qrimage=aW1hZ2U%3D");
  });

  test("qrcodeEmail, qrcodePhone, qrcodeRaw, qrcodeSkype and qrcodeSms hit their own paths", async () => {
    const { fetch, calls } = mockFetch(() => json(generated));
    const client = new OrchidClient({ fetch });
    await client.qrcodeEmail({ email: "a@b.test", subject: "s", body: "b" });
    await client.qrcodePhone({ number: "+1" });
    await client.qrcodeRaw({ rawText: "raw" });
    await client.qrcodeSkype({ username: "skypeuser" });
    await client.qrcodeSms({ number: "+2" });
    const paths = calls.map((call) => new URL(call.url).pathname);
    expect(paths).toEqual([
      "/qrcode/email",
      "/qrcode/phone",
      "/qrcode/raw",
      "/qrcode/skype",
      "/qrcode/sms",
    ]);
    expect(new URL(calls[0]?.url ?? "").searchParams.get("subject")).toBe("s");
    expect(new URL(calls[2]?.url ?? "").searchParams.get("rawtext")).toBe("raw");
    expect(new URL(calls[3]?.url ?? "").searchParams.get("username")).toBe("skypeuser");
    expect(new URL(calls[4]?.url ?? "").searchParams.get("number")).toBe("+2");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: 429 } }, 429, { "Retry-After": "0" }) : json(generated)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.qrcodeText({ text: "x" })).resolves.toEqual(generated);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 503 } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.qrcodeUrl({ url: "https://example.test" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: 503 } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 responses", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.qrcodePhone({ number: "1" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.qrcodeText({ text: "x" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.qrcodeSms({ number: "1" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/qrcode/text")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json(generated));
    const injected = new OrchidClient({ fetch, apiKey: "bad\r\nX-Evil: 1" });
    await expect(injected.qrcodeText({ text: "x" })).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("qrcode_text handler executes the SDK call and returns text content", async () => {
    const { fetch, calls } = mockFetch(() => json(generated));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "qrcode_text");
    if (!tool) {
      throw new Error("qrcode_text tool missing");
    }
    const result = await tool.handler({ text: "hello" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(generated));
    expect(new URL(calls[0]?.url ?? "").searchParams.get("text")).toBe("hello");
  });

  test("qrcode_decode handler forwards the form body", async () => {
    const { fetch, calls } = mockFetch(() => json({ success: { total: 1 }, contents: { content_value: "v" } }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("qrcode_decode", { qrImage: "aW1hZ2U=" });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("qrimage=aW1hZ2U%3D");
  });

  test("handlers validate input and report HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: 401, message: "Unauthorized" } }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("qrcode_url", {});
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("qrcode_url", { url: "https://example.test" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools mirrors MCP_TOOLS", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(generated)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(MCP_TOOLS.length);
    expect(server.name).toBe("apisguru-apis-fungenerators.com-qrcode-1.5-swagger");
  });
});
