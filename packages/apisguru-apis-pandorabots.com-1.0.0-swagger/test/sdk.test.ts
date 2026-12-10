import { describe, expect, test } from "bun:test";
import {
  ApiError,
  PandorabotsClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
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
  test("covers every OpenAPI operation with a unique operationId", () => {
    expect(SDK_ENDPOINTS).toHaveLength(13);
    const keys = SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`);
    expect(keys).toEqual([
      "POST /atalk/{app_id}/{botname}",
      "GET /bot/{app_id}",
      "PUT /bot/{app_id}/{botname}",
      "GET /bot/{app_id}/{botname}",
      "DELETE /bot/{app_id}/{botname}",
      "GET /bot/{app_id}/{botname}/verify",
      "PUT /bot/{app_id}/{botname}/{file-kind}",
      "GET /bot/{app_id}/{botname}/{file-kind}",
      "DELETE /bot/{app_id}/{botname}/{file-kind}",
      "PUT /bot/{app_id}/{botname}/{file-kind}/{filename}",
      "GET /bot/{app_id}/{botname}/{file-kind}/{filename}",
      "DELETE /bot/{app_id}/{botname}/{file-kind}/{filename}",
      "POST /talk/{app_id}/{botname}",
    ]);
    expect(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)).size).toBe(13);
  });
});

describe("PandorabotsClient", () => {
  test("listBots expands the path parameter and sends the user key", async () => {
    const { fetch, calls } = mockFetch(() => json({ bots: [{ botname: "foobot" }] }));
    const client = new PandorabotsClient({ fetch, userKey: "key-123" });
    const result = await client.listBots("app1");
    expect(result).toEqual({ bots: [{ botname: "foobot" }] });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://aiaas.pandorabots.com");
    expect(url.pathname).toBe("/bot/app1");
    expect(url.searchParams.get("user_key")).toBe("key-123");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("atalkBot posts with talk query parameters", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ response: "Hello", sessionid: "123", client_name: "aiaas-app1-user-0000" })
    );
    const client = createClient({ fetch, userKey: "k" });
    const reply = await client.atalkBot("app1", "foobot", {
      input: "hi there",
      clientName: "aiaas-app1-user-0000",
      sessionid: "123",
    });
    expect(reply.response).toBe("Hello");
    expect(reply.client_name).toBe("aiaas-app1-user-0000");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/atalk/app1/foobot");
    expect(url.searchParams.get("input")).toBe("hi there");
    expect(url.searchParams.get("client_name")).toBe("aiaas-app1-user-0000");
    expect(url.searchParams.get("sessionid")).toBe("123");
    expect(calls[0]?.method).toBe("POST");
  });

  test("debugBot forwards every debug flag", async () => {
    const { fetch, calls } = mockFetch(() => json({ response: "ok", sessionid: "9" }));
    const client = new PandorabotsClient({ fetch });
    await client.debugBot("app1", "foobot", {
      input: "hello",
      that: "previous",
      topic: "weather",
      extra: "true",
      reset: "true",
      trace: "true",
      reload: "true",
    });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/talk/app1/foobot");
    expect(url.searchParams.get("that")).toBe("previous");
    expect(url.searchParams.get("topic")).toBe("weather");
    expect(url.searchParams.get("extra")).toBe("true");
    expect(url.searchParams.get("reset")).toBe("true");
    expect(url.searchParams.get("trace")).toBe("true");
    expect(url.searchParams.get("reload")).toBe("true");
    expect(url.searchParams.has("user_key")).toBe(false);
  });

  test("uploadFile1 sends the file body with an xml content type", async () => {
    const { fetch, calls } = mockFetch(() => json({ status: "ok" }));
    const client = new PandorabotsClient({ fetch, userKey: "k" });
    await client.uploadFile1("app1", "foobot", "file", "foobot.aiml", "<aiml></aiml>");
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/bot/app1/foobot/file/foobot.aiml");
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.body).toBe("<aiml></aiml>");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/xml");
  });

  test("uploadFile2 and file getters/deleters hit the right paths", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new PandorabotsClient({ fetch });
    await client.uploadFile2("app1", "foobot", "properties", "bot.name=foo");
    await client.getBotFile2("app1", "foobot", "properties");
    await client.deleteBotFile2("app1", "foobot", "pdefaults");
    await client.getBotFile1("app1", "foobot", "set", "colors");
    await client.deleteBotFile1("app1", "foobot", "map", "colors");
    const seen = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(seen).toEqual([
      "PUT /bot/app1/foobot/properties",
      "GET /bot/app1/foobot/properties",
      "DELETE /bot/app1/foobot/pdefaults",
      "GET /bot/app1/foobot/set/colors",
      "DELETE /bot/app1/foobot/map/colors",
    ]);
    expect(calls[0]?.body).toBe("bot.name=foo");
  });

  test("createBot, listBotFiles, deleteBot and compileBot are wired", async () => {
    const { fetch, calls } = mockFetch(() => json({ done: true }));
    const client = new PandorabotsClient({ fetch });
    await client.createBot("app1", "foobot");
    await client.listBotFiles("app1", "foobot", { returnFormat: "zip" });
    await client.deleteBot("app1", "foobot");
    await client.compileBot("app1", "foobot");
    const seen = calls.map((call) => `${call.method} ${new URL(call.url).pathname}`);
    expect(seen).toEqual([
      "PUT /bot/app1/foobot",
      "GET /bot/app1/foobot",
      "DELETE /bot/app1/foobot",
      "GET /bot/app1/foobot/verify",
    ]);
    expect(new URL(calls[1]?.url ?? "").searchParams.get("return")).toBe("zip");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ bots: [] })
    );
    const client = new PandorabotsClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.listBots("app1")).resolves.toEqual({ bots: [] });
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new PandorabotsClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.listBots("app1").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new PandorabotsClient({ fetch, maxRetries: 3 });
    await expect(client.compileBot("app1", "foobot")).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new PandorabotsClient({ fetch, maxRetries: 0 });
    await expect(client.listBots("app1")).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new PandorabotsClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(client.listBots("app1", { signal: controller.signal })).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols, missing path params and header injection", () => {
    expect(() => new PandorabotsClient({ baseUrl: "ftp://example.test" }).buildUrl("/bot/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new PandorabotsClient().buildUrl("/bot/{app_id}")).toThrow(
      "Missing path parameter: app_id"
    );
    const client = new PandorabotsClient({ headers: { "X-Bad": "a\r\nb" } });
    return expect(client.listBots("app1")).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS).toHaveLength(13);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      expect(tool.operationId.length).toBeGreaterThan(0);
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(new Set(keys).size).toBe(13);
  });

  test("list_bots handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json([{ botname: "foobot" }]));
    const tools = createMcpTools(new PandorabotsClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "list_bots");
    if (!tool) {
      throw new Error("list_bots tool missing");
    }
    const result = await tool.handler({ appId: "app1" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("[{\"botname\":\"foobot\"}]");
  });

  test("atalk_bot validates its input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new PandorabotsClient({ fetch }));
    const invalid = await server.callTool("atalk_bot", { appId: "app1", botname: "foobot" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("atalk_bot", {
      appId: "app1",
      botname: "foobot",
      input: "hi",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("upload_bot_file_1 handler posts the content and returns the response", async () => {
    const { fetch, calls } = mockFetch(() => json({ uploaded: true }));
    const server = createMcpServer(new PandorabotsClient({ fetch }));
    const result = await server.callTool("upload_bot_file_1", {
      appId: "app1",
      botname: "foobot",
      fileKind: "set",
      filename: "colors",
      content: "red\nblue",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("{\"uploaded\":true}");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/bot/app1/foobot/set/colors");
  });

  test("unknown tools return an error result and listTools mirrors the catalogue", async () => {
    const server = createMcpServer(
      new PandorabotsClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(13);
    expect(server.name).toBe("apisguru-apis-pandorabots.com-1.0.0-swagger");
  });
});
