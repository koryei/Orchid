import { describe, expect, test } from "bun:test";
import { ApiError, MandrillClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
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

describe("SDK endpoint manifest", () => {
  test("covers all 90 OpenAPI operations with unique operation ids", () => {
    expect(SDK_ENDPOINTS).toHaveLength(90);
    expect(new Set(SDK_ENDPOINTS.map((e) => e.operationId)).size).toBe(90);
    expect(new Set(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).size).toBe(90);
    expect(SDK_ENDPOINTS.every((e) => e.method === "POST" && e.path.endsWith(".json"))).toBe(true);
    expect(SDK_ENDPOINTS[0]).toEqual({
      method: "POST",
      path: "/exports/activity.json",
      operationId: "exportsActivity",
    });
  });
});

describe("MandrillClient", () => {
  test("usersPing posts JSON to /users/ping.json and decodes the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ PING: "PONG!" }));
    const client = new MandrillClient({ fetch });
    const result = await client.usersPing({ key: "abc" });
    expect(result).toEqual({ PING: "PONG!" });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://mandrillapp.com/api/1.0/users/ping.json");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ key: "abc" });
  });

  test("messagesSendTemplate forwards the nested template payload", async () => {
    const { fetch, calls } = mockFetch(() => json([{ email: "a@b.c", status: "sent", _id: "1" }]));
    const client = createClient({ fetch });
    const payload = {
      key: "abc",
      template_name: "welcome",
      message: { subject: "Hi", to: [{ email: "a@b.c", type: "to" }] },
    };
    const result = await client.messagesSendTemplate(payload);
    expect(Array.isArray(result)).toBe(true);
    expect(calls[0]?.url).toBe("https://mandrillapp.com/api/1.0/messages/send-template.json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(payload);
  });

  test("call() dispatches by operationId and rejects unknown ids", async () => {
    const { fetch, calls } = mockFetch(() => json({ domain: "example.test", valid_mx: true }));
    const client = new MandrillClient({ fetch });
    const result = await client.call("inboundCheckDomain", { key: "abc", domain: "example.test" });
    expect(result).toEqual({ domain: "example.test", valid_mx: true });
    expect(calls[0]?.url).toBe("https://mandrillapp.com/api/1.0/inbound/check-domain.json");
    await expect(client.call("nope", {})).rejects.toThrow("Unknown operationId: nope");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ status: "error" }, 429, { "Retry-After": "0" }) : json({ public_id: "p1" })
    );
    const client = new MandrillClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.usersInfo({ key: "abc" })).resolves.toEqual({ public_id: "p1" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and surfaces ApiError once retries are exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "error", message: "down" }, 503));
    const client = new MandrillClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.tagsList({ key: "abc" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ status: "error", message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry a 500 when retries are disabled", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "error", name: "Invalid_Key" }, 500));
    const client = new MandrillClient({ fetch, maxRetries: 0 });
    await expect(client.webhooksList({ key: "bad" })).rejects.toThrow("HTTP 500");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new MandrillClient({ fetch, maxRetries: 0 });
    await expect(client.usersPing2({ key: "abc" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new MandrillClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.usersPing({ key: "abc" }, { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs and CRLF header injection", async () => {
    const client = new MandrillClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/users/ping.json")).toThrow("Unsupported protocol");
    const { fetch } = mockFetch(() => json({}));
    const injected = new MandrillClient({ fetch, headers: { "X-Test": "a\r\nb" }, maxRetries: 0 });
    await expect(injected.usersPing({})).rejects.toThrow("Invalid CRLF sequence in header value");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(90);
    expect(new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).size).toBe(90);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected_field: true }).success).toBe(false);
    }
  });

  test("users_ping handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json({ PING: "PONG!" }));
    const tools = createMcpTools(new MandrillClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "users_ping");
    if (!tool) {
      throw new Error("users_ping tool missing");
    }
    const result = await tool.handler({ key: "abc" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe('{"PING":"PONG!"}');
  });

  test("templates_render validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ status: "error", name: "Invalid_Key" }, 401));
    const server = createMcpServer(new MandrillClient({ fetch }));
    const invalid = await server.callTool("templates_render", { template_name: 42 });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("templates_render", { key: "abc", template_name: "welcome" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools matches the catalogue", async () => {
    const server = createMcpServer(new MandrillClient({ fetch: mockFetch(() => json([])).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(90);
  });
});
