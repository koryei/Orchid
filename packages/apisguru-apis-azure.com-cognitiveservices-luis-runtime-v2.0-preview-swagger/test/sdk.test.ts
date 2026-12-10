import { describe, expect, test } from "bun:test";
import {
  DEFAULT_BASE_URL,
  LuisRuntimeApiError,
  LuisRuntimeClient,
  SDK_ENDPOINTS,
  baseUrlForRegion,
} from "../src/client.js";
import {
  LuisRuntimeMcpServer,
  MCP_TOOLS,
  resolve2InputSchema,
  resolveInputSchema,
} from "../src/mcp.js";

interface CapturedRequest {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function mockFetch(responses: Response[]): { fetch: typeof fetch; calls: CapturedRequest[] } {
  const calls: CapturedRequest[] = [];
  const queue = [...responses];
  const fetchFn = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    const next = queue.shift();
    if (!next) {
      throw new Error("no mocked response left");
    }
    return next;
  };
  return { fetch: fetchFn as typeof fetch, calls };
}

const luisResult = {
  query: "forward to frank 30 dollars through HSBC",
  entities: [
    {
      endIndex: 18,
      entity: "30",
      resolution: { value: "30" },
      startIndex: 17,
      type: "builtin.number",
    },
  ],
  sentimentAnalysis: { label: "positive", score: 0.9163064 },
  topScoringIntent: { intent: "give", score: 0.3964121 },
};

const appId = "11111111-2222-3333-4444-555555555555";

describe("SDK_ENDPOINTS", () => {
  test("declares every OpenAPI operation exactly once", () => {
    const keys = SDK_ENDPOINTS.map((endpoint) => `${endpoint.method} ${endpoint.path}`);
    expect(keys).toEqual(["GET /{appId}", "POST /{appId}"]);
    expect(new Set(keys).size).toBe(keys.length);
    expect(SDK_ENDPOINTS.map((endpoint) => endpoint.operationId)).toEqual([
      "Prediction_Resolve2",
      "Prediction_Resolve",
    ]);
  });

  test("derives the regional base URL from the Azure region", () => {
    expect(baseUrlForRegion("westeurope")).toBe(
      "https://westeurope.api.cognitive.microsoft.com/luis/v2.0/apps"
    );
    expect(DEFAULT_BASE_URL).toBe("https://westus.api.cognitive.microsoft.com/luis/v2.0/apps");
  });
});

describe("LuisRuntimeClient", () => {
  test("resolve2 issues a GET with the utterance in the query string", async () => {
    const mock = mockFetch([jsonResponse(luisResult)]);
    const client = new LuisRuntimeClient({ subscriptionKey: "test-subscription-key", fetch: mock.fetch });
    const result = await client.resolve2({ appId, q: "forward to frank 30 dollars through HSBC", verbose: true });

    expect(result.topScoringIntent?.intent).toBe("give");
    expect(mock.calls).toHaveLength(1);
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    const url = new URL(call?.url ?? "");
    expect(url.origin).toBe("https://westus.api.cognitive.microsoft.com");
    expect(url.pathname).toBe(`/luis/v2.0/apps/${appId}`);
    expect(url.searchParams.get("q")).toBe("forward to frank 30 dollars through HSBC");
    expect(url.searchParams.get("verbose")).toBe("true");
    expect(url.searchParams.get("staging")).toBeNull();
    expect(call?.headers.get("Ocp-Apim-Subscription-Key")).toBe("test-subscription-key");
    expect(call?.headers.get("Accept")).toBe("application/json");
    expect(call?.body).toBeUndefined();
  });

  test("resolve posts the utterance as the JSON body", async () => {
    const mock = mockFetch([jsonResponse(luisResult)]);
    const client = new LuisRuntimeClient({
      baseUrl: "https://example.test/luis/v2.0/apps/",
      fetch: mock.fetch,
    });
    const result = await client.resolve({ appId, timezoneOffset: 60 }, "forward to frank 30 dollars through HSBC");

    expect(result.query).toBe("forward to frank 30 dollars through HSBC");
    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    const url = new URL(call?.url ?? "");
    expect(url.pathname).toBe(`/luis/v2.0/apps/${appId}`);
    expect(url.searchParams.get("timezoneOffset")).toBe("60");
    expect(call?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(call?.body ?? "null")).toBe("forward to frank 30 dollars through HSBC");
  });

  test("retries retryable 429 responses honoring Retry-After and then succeeds", async () => {
    const mock = mockFetch([
      jsonResponse({ message: "throttled", statusCode: "429" }, 429, { "Retry-After": "0" }),
      jsonResponse(luisResult),
    ]);
    const client = new LuisRuntimeClient({ fetch: mock.fetch, maxRetries: 1, baseDelayMs: 1 });
    const result = await client.resolve2({ appId, q: "hello" });

    expect(result.topScoringIntent?.intent).toBe("give");
    expect(mock.calls).toHaveLength(2);
  });

  test("throws LuisRuntimeApiError carrying the APIError body on 400", async () => {
    const errorBody = { message: "Bad argument", statusCode: "400" };
    const mock = mockFetch([jsonResponse(errorBody, 400)]);
    const client = new LuisRuntimeClient({ fetch: mock.fetch, maxRetries: 0 });

    const failure = client.resolve2({ appId, q: "hello" });
    await expect(failure).rejects.toBeInstanceOf(LuisRuntimeApiError);
    await expect(failure).rejects.toMatchObject({ status: 400, body: errorBody });
  });

  test("rejects subscription keys containing CRLF sequences", () => {
    expect(() => new LuisRuntimeClient({ subscriptionKey: "bad\r\nInjected: 1" })).toThrow();
  });

  test("aborts requests that exceed the configured timeout", async () => {
    const hangingFetch = ((_input: string | URL | Request, init?: RequestInit) => {
      return new Promise<Response>((_resolve, reject) => {
        const signal = init?.signal;
        signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    }) as typeof fetch;
    const client = new LuisRuntimeClient({ fetch: hangingFetch, timeoutMs: 5, maxRetries: 0 });

    const failure = client.resolve2({ appId, q: "hello" });
    await expect(failure).rejects.toThrow();
  });
});

describe("MCP_TOOLS", () => {
  test("exposes one tool per OpenAPI operation with strict schemas and handlers", () => {
    const pairs = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`).sort();
    expect(pairs).toEqual(["GET /{appId}", "POST /{appId}"]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(tool.description.length).toBeGreaterThan(10);
    }
  });

  test("resolve2 schema requires appId and q, enforces the 500 char limit and rejects unknown keys", () => {
    expect(resolve2InputSchema.safeParse({ appId }).success).toBe(false);
    expect(resolve2InputSchema.safeParse({ appId, q: "hello" }).success).toBe(true);
    expect(resolve2InputSchema.safeParse({ appId, q: "hello", unexpected: 1 }).success).toBe(false);
    expect(resolve2InputSchema.safeParse({ appId, q: "x".repeat(501) }).success).toBe(false);
    expect(resolve2InputSchema.safeParse({ appId: "", q: "hello" }).success).toBe(false);
    expect(resolve2InputSchema.safeParse({ appId, q: "hello", verbose: "yes" }).success).toBe(false);
  });

  test("resolve schema validates boolean flags and the Azure region enumeration", () => {
    expect(resolveInputSchema.safeParse({ appId, q: "hello" }).success).toBe(true);
    expect(resolveInputSchema.safeParse({ appId, q: "hello", spellCheck: true }).success).toBe(true);
    expect(resolveInputSchema.safeParse({ appId, q: "hello", azureRegion: "mars" }).success).toBe(false);
    expect(resolveInputSchema.safeParse({ appId, q: "hello", timezoneOffset: "60" }).success).toBe(false);
  });
});

describe("LuisRuntimeMcpServer", () => {
  test("callTool executes the GET handler through the SDK client", async () => {
    const mock = mockFetch([jsonResponse(luisResult)]);
    const server = new LuisRuntimeMcpServer({ subscriptionKey: "key", fetch: mock.fetch });
    const result = await server.callTool<typeof luisResult>("Prediction_Resolve2", {
      appId,
      q: "forward to frank 30 dollars through HSBC",
    });

    expect(result.content[0]?.json).toEqual(luisResult);
    const url = new URL(mock.calls[0]?.url ?? "");
    expect(url.pathname).toBe(`/luis/v2.0/apps/${appId}`);
  });

  test("callTool executes the POST handler and returns JSON content", async () => {
    const mock = mockFetch([jsonResponse(luisResult)]);
    const server = new LuisRuntimeMcpServer({ fetch: mock.fetch });
    const result = await server.callTool<typeof luisResult>("Prediction_Resolve", {
      appId,
      q: "forward to frank 30 dollars through HSBC",
      staging: true,
    });

    expect(result.content).toHaveLength(1);
    expect(result.content[0]?.json.sentimentAnalysis?.label).toBe("positive");
    expect(mock.calls[0]?.method).toBe("POST");
    expect(new URL(mock.calls[0]?.url ?? "").searchParams.get("staging")).toBe("true");
    expect(JSON.parse(mock.calls[0]?.body ?? "null")).toBe("forward to frank 30 dollars through HSBC");
  });

  test("callTool rejects invalid input before any HTTP call", async () => {
    const mock = mockFetch([]);
    const server = new LuisRuntimeMcpServer({ fetch: mock.fetch });
    await expect(server.callTool("Prediction_Resolve", { appId })).rejects.toThrow();
    expect(mock.calls).toHaveLength(0);
  });

  test("callTool rejects unknown tool names", async () => {
    const server = new LuisRuntimeMcpServer({ fetch: mockFetch([]).fetch });
    await expect(server.callTool("deleteEverything", {})).rejects.toThrow("Unknown MCP tool");
  });

  test("listTools reports every tool with its method and path", () => {
    const server = new LuisRuntimeMcpServer();
    const tools = server.listTools();
    expect(tools.map((tool) => tool.name)).toEqual(["Prediction_Resolve2", "Prediction_Resolve"]);
    expect(tools.map((tool) => tool.method)).toEqual(["GET", "POST"]);
    expect(tools.every((tool) => tool.path === "/{appId}")).toBe(true);
  });
});
