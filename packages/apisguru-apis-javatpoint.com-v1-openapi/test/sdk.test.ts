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

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /v1/{parent}/messages:send"]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("sendMessage posts JSON to the messages:send path and decodes the message", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/messages/123" }));
    const client = new OrchidClient({ fetch, accessToken: "token-abc" });
    const result = await client.sendMessage({
      parent: "projects/demo",
      body: { message: { topic: "weather", notification: { title: "Hi" } } },
    });

    expect(result).toEqual({ name: "projects/demo/messages/123" });
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.url).toBe("https://fcm.googleapis.com/v1/projects/demo/messages:send");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      message: { topic: "weather", notification: { title: "Hi" } },
    });
  });

  test("sendMessage forwards global query parameters and the client API key", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/messages/1" }));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.sendMessage({
      parent: "projects/demo",
      body: { validateOnly: true, message: { token: "device-token" } },
      dollarXgafv: "2",
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota-user",
      fields: "name",
    });

    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/v1/projects/demo/messages:send");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-user");
    expect(url.searchParams.get("fields")).toBe("name");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      validateOnly: true,
      message: { token: "device-token" },
    });
  });

  test("sendMessage honours a custom same-origin base URL", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.sendMessage({ parent: "projects/other" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/projects/other/messages:send");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: "slow down" }, 429, { "Retry-After": "0" }) : json({ name: "ok" })
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.sendMessage({ parent: "projects/demo" })).resolves.toEqual({ name: "ok" });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { status: "UNAVAILABLE" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.sendMessage({ parent: "projects/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { status: "UNAVAILABLE" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { status: "PERMISSION_DENIED" } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.sendMessage({ parent: "projects/demo" })).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.sendMessage({ parent: "projects/demo" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.sendMessage({ parent: "projects/demo" }, { signal: controller.signal })).rejects.toThrow(
      "aborted"
    );
  });

  test("rejects cross-origin base URLs and path-traversal parents", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    const client = new OrchidClient({ fetch: mockFetch(() => json({})).fetch });
    expect(() => client.buildUrl("//evil.test/v1/x")).toThrow("URL origin mismatch");
    expect(() => client.sendMessage({ parent: "projects/../secret" })).toThrow("path traversal");
  });

  test("rejects CRLF injection in configured headers", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "value\r\nInjected: 1" }, maxRetries: 0 });
    await expect(client.sendMessage({ parent: "projects/demo" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["POST /v1/{parent}/messages:send"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("send_message handler executes the SDK call with a validated payload", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "projects/demo/messages/9" }));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "send_message");
    if (!tool) {
      throw new Error("send_message tool missing");
    }
    const result = await tool.handler({
      parent: "projects/demo",
      message: { topic: "news", android: { priority: "HIGH", ttl: "60s" } },
      validateOnly: false,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"name\":\"projects/demo/messages/9\"}");
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      message: { topic: "news", android: { priority: "HIGH", ttl: "60s" } },
      validateOnly: false,
    });
  });

  test("send_message rejects invalid input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { status: "PERMISSION_DENIED" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch }));

    const missingParent = await server.callTool("send_message", {});
    expect(missingParent.isError).toBe(true);

    const badParent = await server.callTool("send_message", { parent: "not-a-project" });
    expect(badParent.isError).toBe(true);

    const failure = await server.callTool("send_message", { parent: "projects/demo" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.name).toBe("apisguru-apis-javatpoint.com-v1-openapi");
  });
});
