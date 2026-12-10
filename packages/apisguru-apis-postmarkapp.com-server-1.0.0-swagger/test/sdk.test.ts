import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type SendEmailRequest,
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
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation with a unique key", () => {
    expect(SDK_ENDPOINTS).toHaveLength(43);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(keys).toContain("GET /bounces");
    expect(keys).toContain("PUT /messages/inbound/{messageid}/retry");
    expect(keys).toContain("DELETE /triggers/inboundrules/{triggerid}");
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("getCurrentServerConfiguration sends the server token and hits /server", async () => {
    const { fetch, calls } = mockFetch(() => json({ ID: 7, Name: "orchid", Color: "blue" }));
    const client = new OrchidClient({ fetch, serverToken: "server-token" });
    const config = await client.getCurrentServerConfiguration();
    expect(config.Name).toBe("orchid");
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://api.postmarkapp.com/server");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("X-Postmark-Server-Token")).toBe("server-token");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getBounces forwards every query parameter", async () => {
    const { fetch, calls } = mockFetch(() => json({ TotalCount: 0, Bounces: [] }));
    const client = createClient({ fetch });
    await client.getBounces({ count: 50, offset: 100, type: "HardBounce", inactive: true, tag: "welcome" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bounces");
    expect(url.searchParams.get("count")).toBe("50");
    expect(url.searchParams.get("offset")).toBe("100");
    expect(url.searchParams.get("type")).toBe("HardBounce");
    expect(url.searchParams.get("inactive")).toBe("true");
    expect(url.searchParams.get("tag")).toBe("welcome");
    expect(url.searchParams.has("emailFilter")).toBe(false);
  });

  test("path parameters are encoded and the PUT verb is used", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "Bounce activated", Bounce: { ID: "1" } }));
    const client = new OrchidClient({ fetch });
    const result = await client.activateBounce(42);
    expect(result.Message).toBe("Bounce activated");
    expect(calls[0]?.method).toBe("PUT");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/bounces/42/activate");
  });

  test("template alias path segments are URL-encoded", async () => {
    const { fetch, calls } = mockFetch(() => json({ TemplateId: 3, Alias: "welcome email" }));
    const client = new OrchidClient({ fetch });
    await client.getSingleTemplate("welcome email");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/templates/welcome%20email");
  });

  test("sendEmail serialises the JSON body and content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ MessageID: "abc", To: "a@b.c", ErrorCode: 0 }));
    const client = new OrchidClient({ fetch, serverToken: "t" });
    const message: SendEmailRequest = { From: "a@b.c", To: "d@e.f", Subject: "Hi", TextBody: "Hello" };
    const response = await client.sendEmail(message);
    expect(response.MessageID).toBe("abc");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(message);
  });

  test("deleteInboundRule issues a DELETE with the numeric id", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorCode: 0, Message: "OK" }));
    const client = new OrchidClient({ fetch });
    await client.deleteInboundRule(9);
    expect(calls[0]?.method).toBe("DELETE");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/triggers/inboundrules/9");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ Message: "slow down" }, 429, { "Retry-After": "0" }) : json({ ID: 1 })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getCurrentServerConfiguration()).resolves.toEqual({ ID: 1 });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ Message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getDeliveryStats().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ Message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ ErrorCode: 401, Message: "bad token" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.getDeliveryStats()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.getDeliveryStats()).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.getDeliveryStats({ signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and encodes hostile path segments", async () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/server")).toThrow(
      "Unsupported protocol"
    );
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.getOutboundMessageDetails("../../server?x=1");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/messages/outbound/..%2F..%2Fserver%3Fx%3D1/details");
    expect(url.search).toBe("");
  });

  test("keeps the configured origin for scheme-relative paths", () => {
    const url = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("//evil.test/server");
    expect(url.origin).toBe("https://example.test");
    expect(url.hostname).toBe("example.test");
  });

  test("skips empty query values but keeps zero and false", () => {
    const url = new OrchidClient({ baseUrl: "https://example.test" }).buildUrl("/bounces", {
      count: 0,
      inactive: false,
      tag: "",
      missing: undefined,
    });
    expect(url.searchParams.get("count")).toBe("0");
    expect(url.searchParams.get("inactive")).toBe("false");
    expect(url.searchParams.has("tag")).toBe(false);
    expect(url.searchParams.has("missing")).toBe(false);
  });

  test("rejects CRLF header injection", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.getDeliveryStats()).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(43);
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(43);
    expect(keys).toEqual(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_delivery_stats handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ InactiveMails: 3, Bounces: [{ Name: "HardBounce", Count: 2 }] }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_delivery_stats");
    if (!tool) {
      throw new Error("get_delivery_stats tool missing");
    }
    const result = await tool.handler({});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({
      InactiveMails: 3,
      Bounces: [{ Name: "HardBounce", Count: 2 }],
    });
  });

  test("send_email handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ ErrorCode: 401, Message: "bad token" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("send_email", { body: { From: "a@b.c" } });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("send_email", { body: { From: "a@b.c", To: "d@e.f" } });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("list_templates requires count and offset", async () => {
    const { fetch } = mockFetch(() => json({ TotalCount: 1, Templates: [{ TemplateId: 1, Name: "welcome" }] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("list_templates", { count: 10 });
    expect(invalid.isError).toBe(true);
    const valid = await server.callTool("list_templates", { count: 10, offset: 0 });
    expect(valid.isError).toBeUndefined();
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(43);
  });
});
