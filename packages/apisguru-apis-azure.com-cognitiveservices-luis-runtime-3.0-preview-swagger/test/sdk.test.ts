import { describe, expect, test } from "bun:test";
import {
  ApiError,
  LuisRuntimeClient,
  SDK_ENDPOINTS,
  createClient,
  type FetchLike,
  type PredictionResponse,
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

const prediction: PredictionResponse = {
  query: "forward to frank 30 dollars through HSBC",
  prediction: {
    normalizedQuery: "forward to frank 30 dollars through hsbc",
    topIntent: "give",
    intents: { give: { score: 0.943442 } },
    entities: { money: [{ unit: "Dollar", value: 30 }] },
    sentiment: { label: "positive", score: 0.9163064 },
  },
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation", () => {
    expect(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`)).toEqual([
      "GET /apps/{appId}/slots/{slotName}/predict",
      "POST /apps/{appId}/slots/{slotName}/predict",
      "GET /apps/{appId}/versions/{versionId}/predict",
      "POST /apps/{appId}/versions/{versionId}/predict",
    ]);
    expect(SDK_ENDPOINTS.every((entry) => entry.operationId.length > 0)).toBe(true);
  });
});

describe("LuisRuntimeClient", () => {
  test("getSlotPrediction builds the path and forwards query flags", async () => {
    const { fetch, calls } = mockFetch(() => json(prediction));
    const client = new LuisRuntimeClient({ fetch, apiKey: "secret-key" });
    const result = await client.getSlotPrediction("app-id", "production", {
      query: "hello there",
      verbose: true,
      showAllIntents: false,
      log: true,
    });
    expect(result).toEqual(prediction);
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://azure.local");
    expect(url.pathname).toBe("/apps/app-id/slots/production/predict");
    expect(url.searchParams.get("query")).toBe("hello there");
    expect(url.searchParams.get("verbose")).toBe("true");
    expect(url.searchParams.get("show-all-intents")).toBe("false");
    expect(url.searchParams.get("log")).toBe("true");
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("secret-key");
  });

  test("postSlotPrediction sends the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(prediction));
    const client = createClient({ fetch });
    const body = { query: "book a flight", options: { overridePredictions: true } };
    await client.postSlotPrediction("app-id", "staging", body, { verbose: true });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual(body);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apps/app-id/slots/staging/predict");
    expect(url.searchParams.get("verbose")).toBe("true");
    expect(url.searchParams.get("query")).toBeNull();
  });

  test("version endpoints encode path segments and skip empty query values", async () => {
    const { fetch, calls } = mockFetch(() => json(prediction));
    const client = new LuisRuntimeClient({ fetch, baseUrl: "https://example.test/luis/v3.0-preview/" });
    await client.getVersionPrediction("app/id", "0.1", { query: "hi" });
    await client.postVersionPrediction("app/id", "0.1", { query: "hi" });
    const first = new URL(calls[0]?.url ?? "");
    expect(first.pathname).toBe("/luis/v3.0-preview/apps/app%2Fid/versions/0.1/predict");
    expect(first.searchParams.get("query")).toBe("hi");
    expect(first.searchParams.has("verbose")).toBe(false);
    expect(calls[1]?.method).toBe("POST");
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ error: { code: "429", message: "slow down" } }, 429, { "Retry-After": "0" }) : json(prediction)
    );
    const client = new LuisRuntimeClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.getSlotPrediction("a", "b", { query: "q" })).resolves.toEqual(prediction);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() =>
      json({ error: { code: "503", message: "down" } }, 503)
    );
    const client = new LuisRuntimeClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.getVersionPrediction("a", "v", { query: "q" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(503);
      expect(error.body).toEqual({ error: { code: "503", message: "down" } });
    }
    expect(calls).toHaveLength(2);
  });

  test("does not retry 4xx client errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: { code: "401", message: "bad key" } }, 401));
    const client = new LuisRuntimeClient({ fetch, maxRetries: 3 });
    await expect(client.postSlotPrediction("a", "b", { query: "q" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new LuisRuntimeClient({ fetch, maxRetries: 0 });
    await expect(client.getSlotPrediction("a", "b", { query: "q" })).rejects.toThrow("Malformed JSON response");
  });

  test("aborts via caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        controller.abort();
      });
    const client = new LuisRuntimeClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getSlotPrediction("a", "b", { query: "q" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("rejects unsupported protocols and CRLF header injection", async () => {
    const client = new LuisRuntimeClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/apps")).toThrow("Unsupported protocol");
    const injected = new LuisRuntimeClient({
      headers: { "X-Test": "value\r\nInjected: 1" },
      fetch: mockFetch(() => json(prediction)).fetch,
    });
    await expect(injected.getSlotPrediction("a", "b", { query: "q" })).rejects.toThrow("Invalid CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    expect(MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`)).toEqual([
      "GET /apps/{appId}/slots/{slotName}/predict",
      "POST /apps/{appId}/slots/{slotName}/predict",
      "GET /apps/{appId}/versions/{versionId}/predict",
      "POST /apps/{appId}/versions/{versionId}/predict",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("get_slot_prediction handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(prediction));
    const tools = createMcpTools(new LuisRuntimeClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "get_slot_prediction");
    if (!tool) {
      throw new Error("get_slot_prediction tool missing");
    }
    const result = await tool.handler({ appId: "app", slotName: "production", query: "hi" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(prediction);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe("/apps/app/slots/production/predict");
  });

  test("post_version_prediction handler sends a validated body", async () => {
    const { fetch, calls } = mockFetch(() => json(prediction));
    const server = createMcpServer(new LuisRuntimeClient({ fetch }));
    const result = await server.callTool("post_version_prediction", {
      appId: "app",
      versionId: "0.1",
      body: { query: "hello", options: { datetimeReference: "2024-01-01T00:00:00Z" } },
    });
    expect(result.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({
      query: "hello",
      options: { datetimeReference: "2024-01-01T00:00:00Z" },
    });
  });

  test("invalid input and HTTP failures are reported as tool errors", async () => {
    const { fetch } = mockFetch(() => json({ error: { code: "401", message: "bad key" } }, 401));
    const server = createMcpServer(new LuisRuntimeClient({ fetch }));
    const invalid = await server.callTool("get_version_prediction", { appId: "app", versionId: "0.1" });
    expect(invalid.isError).toBe(true);
    const failure = await server.callTool("get_version_prediction", {
      appId: "app",
      versionId: "0.1",
      query: "hi",
    });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
  });

  test("unknown tools return an error result and listTools stays in sync", async () => {
    const server = createMcpServer(new LuisRuntimeClient({ fetch: mockFetch(() => json(prediction)).fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(4);
    expect(server.tools).toHaveLength(4);
  });
});
