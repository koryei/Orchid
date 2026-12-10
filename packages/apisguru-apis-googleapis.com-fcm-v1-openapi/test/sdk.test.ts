import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, SDK_ENDPOINTS, createClient, type FetchLike } from "../src/client";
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
    const headers = new Headers(init?.headers);
    const body = typeof init?.body === "string" ? init.body : undefined;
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

const sampleMessage = { name: "projects/demo/messages/1234" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "POST /v1/{parent}/messages:send",
    ]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("fcm.projects.messages.send");
  });
});

describe("OrchidClient", () => {
  test("sendMessage posts the message body and hits the parent path", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMessage));
    const client = new OrchidClient({ fetch, accessToken: "ya29.token" });
    const sent = await client.sendMessage({
      parent: "projects/demo",
      body: { message: { token: "device-token", notification: { title: "Hello" } } },
    });
    expect(sent).toEqual(sampleMessage);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe("https://fcm.googleapis.com/v1/projects/demo/messages:send");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer ya29.token");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      message: { token: "device-token", notification: { title: "Hello" } },
    });
  });

  test("sendMessage forwards global query params and the API key", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMessage));
    const client = createClient({ fetch, apiKey: "client-key" });
    await client.sendMessage({
      parent: "projects/demo",
      body: { message: { topic: "weather" }, validateOnly: true },
      alt: "json",
      prettyPrint: true,
      quotaUser: "quota-1",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.searchParams.get("key")).toBe("client-key");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("quotaUser")).toBe("quota-1");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      message: { topic: "weather" },
      validateOnly: true,
    });
  });

  test("sendMessage encodes a numeric project parent", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMessage));
    const client = new OrchidClient({ fetch, baseUrl: "https://example.test/" });
    await client.sendMessage({ parent: "projects/123456789", body: { message: { token: "t" } } });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/v1/projects/123456789/messages:send");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(sampleMessage)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(
      client.sendMessage({ parent: "projects/demo", body: { message: { token: "t" } } })
    ).resolves.toEqual(sampleMessage);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { message: "down" } }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client
      .sendMessage({ parent: "projects/demo", body: { message: { token: "t" } } })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: 403 } }, 403));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(
      client.sendMessage({ parent: "projects/demo", body: { message: { token: "t" } } })
    ).rejects.toThrow("HTTP 403");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(
      client.sendMessage({ parent: "projects/demo", body: { message: { token: "t" } } })
    ).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.sendMessage(
        { parent: "projects/demo", body: { message: { token: "t" } } },
        { signal: controller.signal }
      )
    ).rejects.toThrow("aborted");
  });

  test("rejects cross-origin and non-http base URLs", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/v1/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient().sendMessage({ parent: "  ", body: { message: {} } })).toThrow(
      "parent is required"
    );
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "POST /v1/{parent}/messages:send",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.inputSchema.safeParse({ parent: "projects/demo", message: {} }).success).toBe(true);
    }
  });

  test("send tool handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleMessage));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "fcm_projects_messages_send");
    if (!tool) {
      throw new Error("fcm_projects_messages_send tool missing");
    }
    const result = await tool.handler({
      parent: "projects/demo",
      message: { token: "device-token", notification: { title: "Hi" } },
      validateOnly: true,
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe(JSON.stringify(sampleMessage));
    expect(calls).toHaveLength(1);
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      message: { token: "device-token", notification: { title: "Hi" } },
      validateOnly: true,
    });
  });

  test("send tool validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "forbidden" } }, 403));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const invalid = await server.callTool("fcm_projects_messages_send", { parent: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("fcm_projects_messages_send", {
      parent: "projects/demo",
      message: { token: "t" },
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("403:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(sampleMessage)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
    expect(server.listTools()[0]?.name).toBe("fcm_projects_messages_send");
  });
});
