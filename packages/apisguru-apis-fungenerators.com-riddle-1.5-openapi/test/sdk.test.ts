import { describe, expect, test } from "bun:test";
import { RiddleApiError, RiddleClient, SDK_ENDPOINTS, buildUrl } from "../src/client";
import { MCP_TOOLS, MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: BodyInit | null | undefined;
}

type Responder = (call: RecordedCall, index: number) => Response | Promise<Response>;

/**
 * Stateful mock HTTP transport: records every call and replays a scripted
 * sequence of responses so retry/backoff behaviour can be asserted.
 */
function mockTransport(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const call: RecordedCall = {
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: init?.body,
    };
    calls.push(call);
    return responder(call, calls.length - 1);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

function jsonResponse(status: number, payload: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeClient(
  fetchImpl: typeof globalThis.fetch,
  extra: { maxRetries?: number; baseDelayMs?: number; apiSecret?: string } = {}
): RiddleClient {
  return new RiddleClient({
    baseUrl: "https://api.fungenerators.com",
    apiSecret: extra.apiSecret ?? "test-secret",
    fetch: fetchImpl,
    maxRetries: extra.maxRetries ?? 0,
    baseDelayMs: extra.baseDelayMs ?? 1,
  });
}

const sampleRiddle = {
  id: "1g58pgg30eUKunTSqJNLgAeF",
  riddle: "Why should you always carry a watch when crossing a desert?",
  answers: ["It has a spring in it"],
  category: "",
  category_name: "",
};

describe("RiddleClient", () => {
  test("getRiddle issues an authenticated GET with the id query parameter", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { success: { total: 1 }, contents: [sampleRiddle] })
    );
    const client = makeClient(fetch);
    const result = await client.getRiddle({ id: "abc" });
    expect(result.success?.total).toBe(1);
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle?id=abc");
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("test-secret");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("getRiddle omits the id parameter when it is not supplied", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 0 }, contents: [] }));
    const client = makeClient(fetch);
    await client.getRiddle();
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle");
  });

  test("createRiddle posts question, category and answer as query parameters", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { success: { total: 1 }, contents: { id: "62D6iKM9GSlJxK5nrMf9XwrE" } })
    );
    const client = makeClient(fetch);
    const result = await client.createRiddle({ question: "What is 1+1?", category: "math", answer: "2" });
    expect(result.contents).toEqual({ id: "62D6iKM9GSlJxK5nrMf9XwrE" });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://api.fungenerators.com/riddle?question=What+is+1%2B1%3F&category=math&answer=2"
    );
  });

  test("replaceRiddle uses PUT on the same path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 } }));
    const client = makeClient(fetch);
    await client.replaceRiddle({ question: "q", category: "c", answer: "a" });
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle?question=q&category=c&answer=a");
  });

  test("deleteRiddle sends DELETE with the id and returns the deletion message", async () => {
    const { fetch, calls } = mockTransport(() =>
      jsonResponse(200, { success: { total: 1 }, contents: { mesg: "Riddle abc is deleted" } })
    );
    const client = makeClient(fetch);
    const result = await client.deleteRiddle("abc");
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle?id=abc");
    expect((result.contents as { mesg?: string }).mesg).toBe("Riddle abc is deleted");
  });

  test("getRandomRiddle forwards the optional category filter", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 }, contents: [sampleRiddle] }));
    const client = makeClient(fetch);
    const result = await client.getRandomRiddle({ category: "animals" });
    expect(Array.isArray(result.contents)).toBe(true);
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle/random?category=animals");
  });

  test("searchRiddles sends both query and category", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 }, contents: [sampleRiddle] }));
    const client = makeClient(fetch);
    await client.searchRiddles({ query: "watch", category: "desert" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle/search?query=watch&category=desert");
  });

  test("honours a custom base URL without duplicating the path", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 0 } }));
    const client = new RiddleClient({ baseUrl: "https://api.fungenerators.com/v1/", fetch, maxRetries: 0 });
    await client.getRandomRiddle();
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/v1/riddle/random");
  });

  test("retries a 503 response and succeeds on the next attempt", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0 ? jsonResponse(503, { error: { code: 503 } }) : jsonResponse(200, { success: { total: 1 } })
    );
    const client = makeClient(fetch, { maxRetries: 2, baseDelayMs: 1 });
    const result = await client.getRandomRiddle();
    expect(result.success?.total).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("honours Retry-After on a 429 before retrying", async () => {
    const { fetch, calls } = mockTransport((_call, index) =>
      index === 0
        ? jsonResponse(429, { error: { code: 429 } }, { "Retry-After": "0" })
        : jsonResponse(200, { success: { total: 1 } })
    );
    const client = makeClient(fetch, { maxRetries: 1, baseDelayMs: 1 });
    const result = await client.searchRiddles({ query: "x" });
    expect(result.success?.total).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test("surfaces a RiddleApiError carrying the status and parsed body", async () => {
    const { fetch } = mockTransport(() => jsonResponse(401, { error: { code: 401, message: "Unauthorized" } }));
    const client = makeClient(fetch);
    const err = await client.getRiddle({ id: "abc" }).catch((caught: unknown) => caught);
    expect(err instanceof RiddleApiError).toBe(true);
    const apiError = err as RiddleApiError;
    expect(apiError.status).toBe(401);
    expect((apiError.body as { error: { message: string } }).error.message).toBe("Unauthorized");
  });

  test("does not retry a non-retryable 401", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(401, { error: { code: 401 } }));
    const client = makeClient(fetch, { maxRetries: 3, baseDelayMs: 1 });
    await expect(client.getRiddle()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("resolves the secret through getApiSecret for each request", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 0 } }));
    let counter = 0;
    const client = new RiddleClient({
      fetch,
      maxRetries: 0,
      getApiSecret: () => {
        counter += 1;
        return `secret-${counter}`;
      },
    });
    await client.getRandomRiddle();
    await client.getRandomRiddle();
    expect(calls[0]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-1");
    expect(calls[1]?.headers.get("X-Fungenerators-Api-Secret")).toBe("secret-2");
  });

  test("aborts a request that exceeds the configured timeout", async () => {
    const hangingFetch = ((_input: RequestInfo | URL, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as typeof globalThis.fetch;
    const client = new RiddleClient({ fetch: hangingFetch, maxRetries: 0, timeoutMs: 5 });
    await expect(client.getRandomRiddle()).rejects.toThrow("aborted");
  });
});

describe("buildUrl", () => {
  test("appends query parameters and skips undefined values", () => {
    const url = buildUrl("https://api.fungenerators.com", "/riddle/search", { query: "a b", category: undefined });
    expect(url).toBe("https://api.fungenerators.com/riddle/search?query=a+b");
  });

  test("rejects non-http protocols", () => {
    expect(() => buildUrl("file:///etc/passwd", "/riddle")).toThrow();
  });

  test("rejects path traversal attempts", () => {
    expect(() => buildUrl("https://api.fungenerators.com", "/../admin")).toThrow();
  });

  test("does not let CR/LF leak into the resolved URL", () => {
    const url = buildUrl("https://api.fungenerators.com", "/riddle", { q: "a\r\nX-Injected: 1" });
    expect(url).not.toContain("\r");
    expect(url).not.toContain("\n");
  });
});

describe("MCP tools", () => {
  test("exposes one tool per SDK endpoint with schema, handler and description", () => {
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(0);
    }
    const sdkKeys = new Set(SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`));
    const mcpKeys = new Set(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`));
    expect([...sdkKeys].sort()).toEqual([...mcpKeys].sort());
  });

  test("get_riddle handler reaches the SDK client", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 }, contents: [sampleRiddle] }));
    const client = makeClient(fetch);
    const result = await callMcpTool("get_riddle", { id: "abc" }, client);
    expect((result as { success: { total: number } }).success.total).toBe(1);
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle?id=abc");
  });

  test("create_riddle handler validates and forwards the body", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 } }));
    const client = makeClient(fetch);
    const result = await callMcpTool(
      "create_riddle",
      { question: "What has keys but no locks?", category: "objects", answer: "A piano" },
      client
    );
    expect(result).toEqual({ success: { total: 1 } });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url).toBe(
      "https://api.fungenerators.com/riddle?question=What+has+keys+but+no+locks%3F&category=objects&answer=A+piano"
    );
  });

  test("replace_riddle handler uses PUT", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 } }));
    const client = makeClient(fetch);
    await callMcpTool("replace_riddle", { question: "q", category: "c", answer: "a" }, client);
    expect(calls[0]?.method).toBe("PUT");
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle?question=q&category=c&answer=a");
  });

  test("delete_riddle handler requires an id", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 } }));
    const client = makeClient(fetch);
    await callMcpTool("delete_riddle", { id: "abc" }, client);
    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle?id=abc");
  });

  test("search_riddles handler forwards query and category", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 }, contents: [sampleRiddle] }));
    const client = makeClient(fetch);
    await callMcpTool("search_riddles", { query: "watch", category: "desert" }, client);
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle/search?query=watch&category=desert");
  });

  test("get_random_riddle handler works with an empty argument object", async () => {
    const { fetch, calls } = mockTransport(() => jsonResponse(200, { success: { total: 1 }, contents: [sampleRiddle] }));
    const client = makeClient(fetch);
    await callMcpTool("get_random_riddle", {}, client);
    expect(calls[0]?.url).toBe("https://api.fungenerators.com/riddle/random");
  });

  test("rejects arguments that violate the strict input schema", () => {
    const tool = MCP_TOOLS_BY_NAME.get("delete_riddle");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "abc", extra: true }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ id: "abc" }).success).toBe(true);
  });

  test("rejects unknown tool names", async () => {
    const { fetch } = mockTransport(() => jsonResponse(200, {}));
    const client = makeClient(fetch);
    await expect(callMcpTool("does_not_exist", {}, client)).rejects.toThrow("Unknown MCP tool");
  });
});

describe("package wiring", () => {
  test("SDK_ENDPOINTS is deduplicated and fully formed", () => {
    const keys = SDK_ENDPOINTS.map((ep) => `${ep.method} ${ep.path}`);
    expect(new Set(keys).size).toBe(keys.length);
    for (const ep of SDK_ENDPOINTS) {
      expect(ep.operationId.length).toBeGreaterThan(0);
      expect(ep.path.startsWith("/")).toBe(true);
      expect(["GET", "POST", "PUT", "PATCH", "DELETE"]).toContain(ep.method);
    }
  });
});
