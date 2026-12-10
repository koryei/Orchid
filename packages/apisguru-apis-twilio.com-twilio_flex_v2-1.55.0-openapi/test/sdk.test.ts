import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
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
      body: typeof init?.body === "string" ? init.body : "",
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

const WEB_CHANNEL = { conversation_sid: `CH${"a".repeat(32)}`, identity: "customer-identity" };

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual(["POST /v2/WebChats"]);
    expect(SDK_ENDPOINTS[0]?.operationId).toBe("CreateWebChannel");
  });
});

describe("OrchidClient", () => {
  test("createWebChannel posts a form-encoded body and decodes the resource", async () => {
    const { fetch, calls } = mockFetch(() => json(WEB_CHANNEL, 201));
    const client = new OrchidClient({ fetch });
    const channel = await client.createWebChannel({ AddressSid: "IG123" });

    expect(channel).toEqual(WEB_CHANNEL);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe("https://flex-api.twilio.com/v2/WebChats");
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/x-www-form-urlencoded");
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("AddressSid")).toBe("IG123");
    expect(form.has("ChatFriendlyName")).toBe(false);
  });

  test("createWebChannel forwards every optional form field", async () => {
    const { fetch, calls } = mockFetch(() => json(WEB_CHANNEL, 201));
    const client = createClient({ fetch });
    await client.createWebChannel({
      AddressSid: "IG123",
      ChatFriendlyName: "chat",
      CustomerFriendlyName: "customer",
      PreEngagementData: "hello there",
    });
    const form = new URLSearchParams(calls[0]?.body ?? "");
    expect(form.get("ChatFriendlyName")).toBe("chat");
    expect(form.get("CustomerFriendlyName")).toBe("customer");
    expect(form.get("PreEngagementData")).toBe("hello there");
  });

  test("sends HTTP Basic authorization when credentials are configured", async () => {
    const { fetch, calls } = mockFetch(() => json(WEB_CHANNEL, 201));
    const client = new OrchidClient({ fetch, username: "AC123", password: "token" });
    await client.createWebChannel({ AddressSid: "IG123" });
    expect(calls[0]?.headers.get("Authorization")).toBe(`Basic ${btoa("AC123:token")}`);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(WEB_CHANNEL, 201)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.createWebChannel({ AddressSid: "IG123" })).resolves.toEqual(WEB_CHANNEL);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.createWebChannel({ AddressSid: "IG123" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 401 client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.createWebChannel({ AddressSid: "IG123" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 201 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.createWebChannel({ AddressSid: "IG123" })).rejects.toThrow(
      "Malformed JSON response"
    );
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
      client.createWebChannel({ AddressSid: "IG123" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects non-http base URLs", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/v2/WebChats")).toThrow("Unsupported protocol");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual(["POST /v2/WebChats"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("create_web_channel handler executes the SDK call", async () => {
    const { fetch } = mockFetch(() => json(WEB_CHANNEL, 201));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "create_web_channel");
    if (!tool) {
      throw new Error("create_web_channel tool missing");
    }
    const result = await tool.handler({ AddressSid: "IG123" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(WEB_CHANNEL);
  });

  test("create_web_channel validates input and reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad credentials" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("create_web_channel", { AddressSid: "" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("create_web_channel", { AddressSid: "IG123" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(
      new OrchidClient({ fetch: mockFetch(() => json(WEB_CHANNEL, 201)).fetch })
    );
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(1);
  });
});
