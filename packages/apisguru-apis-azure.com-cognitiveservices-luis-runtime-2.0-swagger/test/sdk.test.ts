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

const APP_ID = "b0f3a0d0-1c2b-4d3e-8f9a-0b1c2d3e4f50";
const RESULT = {
  query: "forward to frank 30 dollars through HSBC",
  topScoringIntent: { intent: "give", score: 0.3964121 },
  entities: [
    { entity: "frank", type: "frank", startIndex: 11, endIndex: 15, score: 0.935219169 },
  ],
  sentimentAnalysis: { label: "positive", score: 0.9163064 },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /apps/{appId}",
      "POST /apps/{appId}",
    ]);
    expect(SDK_ENDPOINTS.every((e) => e.operationId.length > 0)).toBe(true);
  });
});

describe("OrchidClient", () => {
  test("resolveQueryGet sends q, query flags and the subscription key header", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = new OrchidClient({ fetch, subscriptionKey: "client-key" });
    const result = await client.resolveQueryGet({
      appId: APP_ID,
      q: "forward to frank 30 dollars through HSBC",
      timezoneOffset: -480,
      verbose: true,
      staging: false,
      spellCheck: true,
      bingSpellCheckSubscriptionKey: "bing-key",
      log: true,
    });
    expect(result).toEqual(RESULT);
    expect(calls).toHaveLength(1);
    const call = calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/luis/v2.0/apps/${APP_ID}`);
    expect(url.searchParams.get("q")).toBe("forward to frank 30 dollars through HSBC");
    expect(url.searchParams.get("timezoneOffset")).toBe("-480");
    expect(url.searchParams.get("verbose")).toBe("true");
    expect(url.searchParams.get("staging")).toBe("false");
    expect(url.searchParams.get("spellCheck")).toBe("true");
    expect(url.searchParams.get("bing-spell-check-subscription-key")).toBe("bing-key");
    expect(url.searchParams.get("log")).toBe("true");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("client-key");
    expect(call?.headers.get("Accept")).toBe("application/json");
  });

  test("resolveQueryPost sends the utterance as a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const client = createClient({ fetch, baseUrl: "https://westus.api.cognitive.microsoft.com/luis/v2.0" });
    const result = await client.resolveQueryPost({
      appId: APP_ID,
      query: "forward to frank 30 dollars through HSBC",
      subscriptionKey: "call-key",
    });
    expect(result).toEqual(RESULT);
    const call = calls[0];
    expect(call?.method).toBe("POST");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("call-key");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ query: "forward to frank 30 dollars through HSBC" });
    expect(new URL(call?.url ?? "").origin).toBe("https://westus.api.cognitive.microsoft.com");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.resolveQueryGet({ appId: APP_ID, q: "hello" })).resolves.toEqual(RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.resolveQueryGet({ appId: APP_ID, q: "hello" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ message: "down" });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const client = new OrchidClient({ fetch, maxRetries: 3 });
    await expect(client.resolveQueryPost({ appId: APP_ID, query: "hello" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.resolveQueryGet({ appId: APP_ID, q: "hello" })).rejects.toThrow("Malformed JSON response");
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
      client.resolveQueryGet({ appId: APP_ID, q: "hello" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and rejects CRLF header injection", async () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apps/x")).toThrow("Unsupported protocol");
    const injected = new OrchidClient({
      fetch: mockFetch(() => json(RESULT)).fetch,
      headers: { "X-Bad": "a\r\nInjected: b" },
      maxRetries: 0,
    });
    await expect(injected.resolveQueryGet({ appId: APP_ID, q: "hello" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("encodes path parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/apps/a b/c");
    expect(url.pathname).toBe("/luis/v2.0/apps/a%20b/c");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /apps/{appId}", "POST /apps/{appId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("resolve_query_get handler validates input and executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "resolve_query_get");
    if (!tool) {
      throw new Error("resolve_query_get tool missing");
    }
    const invalid = await tool.handler({ appId: APP_ID, q: "" });
    expect(invalid.isError).toBe(true);
    const result = await tool.handler({ appId: APP_ID, q: "forward to frank" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(RESULT);
    expect(calls).toHaveLength(1);
  });

  test("resolve_query_post handler reports HTTP failures as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const failure = await server.callTool("resolve_query_post", { appId: APP_ID, query: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(RESULT)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
