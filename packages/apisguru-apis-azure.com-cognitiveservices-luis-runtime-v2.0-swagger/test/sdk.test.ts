import { describe, expect, test } from "bun:test";
import {
  ApiError,
  AZURE_REGIONS,
  OrchidClient,
  SDK_ENDPOINTS,
  createClient,
  regionalBaseUrl,
  type FetchLike,
} from "../src/client";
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

const SAMPLE_RESULT = {
  query: "forward to frank 30 dollars through HSBC",
  topScoringIntent: { intent: "give", score: 0.3964121 },
  entities: [
    { entity: "30", type: "builtin.number", startIndex: 17, endIndex: 18, resolution: { value: "30" } },
  ],
};

describe("SDK endpoint manifest", () => {
  test("covers every OpenAPI operation of the LUIS runtime spec", () => {
    expect(SDK_ENDPOINTS.map((e) => `${e.method} ${e.path}`)).toEqual([
      "GET /{appId}",
      "POST /{appId}",
    ]);
    expect(SDK_ENDPOINTS.map((e) => e.operationId)).toEqual([
      "Prediction_Resolve2",
      "Prediction_Resolve",
    ]);
  });

  test("regionalBaseUrl builds the documented regional server URL", () => {
    expect(regionalBaseUrl()).toBe("https://westus.api.cognitive.microsoft.com/luis/v2.0/apps");
    expect(regionalBaseUrl("westeurope")).toBe(
      "https://westeurope.api.cognitive.microsoft.com/luis/v2.0/apps"
    );
    expect(AZURE_REGIONS).toContain("brazilsouth");
  });
});

describe("OrchidClient", () => {
  test("resolveViaGet sends the utterance, app id and query flags", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RESULT));
    const client = new OrchidClient({ fetch, subscriptionKey: "sub-key" });
    const result = await client.resolveViaGet({
      appId: "app-123",
      q: "forward to frank 30 dollars through HSBC",
      verbose: true,
      timezoneOffset: -120,
      spellCheck: false,
      log: true,
      bingSpellCheckSubscriptionKey: "bing-key",
    });
    expect(result.topScoringIntent?.intent).toBe("give");
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(calls[0]?.method).toBe("GET");
    expect(url.pathname).toBe("/luis/v2.0/apps/app-123");
    expect(url.searchParams.get("q")).toBe("forward to frank 30 dollars through HSBC");
    expect(url.searchParams.get("verbose")).toBe("true");
    expect(url.searchParams.get("timezoneOffset")).toBe("-120");
    expect(url.searchParams.get("spellCheck")).toBe("false");
    expect(url.searchParams.get("bing-spell-check-subscription-key")).toBe("bing-key");
    expect(calls[0]?.headers.get("Ocp-Apim-Subscription-Key")).toBe("sub-key");
    expect(calls[0]?.headers.get("Accept")).toBe("application/json");
  });

  test("resolve posts the utterance as a JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RESULT));
    const client = createClient({ fetch, baseUrl: "https://example.test/luis/v2.0/apps/" });
    const result = await client.resolve({ appId: "app 456", query: "book a flight", staging: true });
    expect(result.query).toBe(SAMPLE_RESULT.query);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://example.test");
    expect(url.pathname).toBe("/luis/v2.0/apps/app%20456");
    expect(url.searchParams.get("staging")).toBe("true");
    expect(url.searchParams.get("q")).toBeNull();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
    expect(calls[0]?.body).toBe(JSON.stringify("book a flight"));
  });

  test("rejects utterances longer than the 500 character maximum", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RESULT));
    const client = new OrchidClient({ fetch });
    await expect(client.resolve({ appId: "a", query: "x".repeat(501) })).rejects.toThrow(
      "500 character maximum"
    );
    expect(calls).toHaveLength(0);
  });

  test("retries 429 responses honouring Retry-After before succeeding", async () => {
    const { fetch, calls } = mockFetch((_url, _init, call) =>
      call === 1 ? json({ message: "slow down" }, 429, { "Retry-After": "0" }) : json(SAMPLE_RESULT)
    );
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await expect(client.resolveViaGet({ appId: "a", q: "hi" })).resolves.toEqual(SAMPLE_RESULT);
    expect(calls).toHaveLength(2);
  });

  test("retries 503 and then surfaces ApiError when exhausted", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "down" }, 503));
    const client = new OrchidClient({ fetch, baseDelayMs: 1, maxRetries: 1 });
    const error = await client.resolve({ appId: "a", query: "hi" }).catch((err: unknown) => err);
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
    await expect(client.resolveViaGet({ appId: "a", q: "hi" })).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("rejects malformed JSON on a successful response", async () => {
    const { fetch } = mockFetch(() => new Response("{not-json", { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.resolveViaGet({ appId: "a", q: "hi" })).rejects.toThrow(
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
      client.resolveViaGet({ appId: "a", q: "hi" }, { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });

  test("buildUrl rejects unsupported protocols and percent-encodes query values", () => {
    const ftpClient = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => ftpClient.buildUrl("/{appId}")).toThrow("Unsupported protocol");
    const client = new OrchidClient({
      baseUrl: "https://westus.api.cognitive.microsoft.com/luis/v2.0/apps",
    });
    const url = client.buildUrl("/abc", { q: "a&b=c d", verbose: false, skip: undefined });
    expect(url.origin).toBe("https://westus.api.cognitive.microsoft.com");
    expect(url.pathname).toBe("/luis/v2.0/apps/abc");
    expect(url.searchParams.get("q")).toBe("a&b=c d");
    expect(url.searchParams.get("verbose")).toBe("false");
    expect(url.searchParams.has("skip")).toBe(false);
  });

  test("rejects header values containing CRLF", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_RESULT));
    const client = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nInjected: 1" } });
    await expect(client.resolveViaGet({ appId: "a", q: "hi" })).rejects.toThrow("CRLF");
  });
});

describe("MCP server", () => {
  test("exposes one tool per OpenAPI operation with strict Zod schemas", () => {
    const keys = MCP_TOOLS.map((tool) => `${tool.method} ${tool.path}`);
    expect(keys).toEqual(["GET /{appId}", "POST /{appId}"]);
    expect(MCP_TOOLS.map((tool) => tool.operationId)).toEqual([
      "Prediction_Resolve2",
      "Prediction_Resolve",
    ]);
    for (const tool of MCP_TOOLS) {
      expect(typeof tool.inputSchema.safeParse).toBe("function");
      expect(typeof tool.handler).toBe("function");
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("prediction_resolve2 handler executes the SDK call", async () => {
    const { fetch, calls } = mockFetch(() => json(SAMPLE_RESULT));
    const tools = createMcpTools(new OrchidClient({ fetch }));
    const tool = tools.find((entry) => entry.name === "prediction_resolve2");
    if (!tool) {
      throw new Error("prediction_resolve2 tool missing");
    }
    const result = await tool.handler({ appId: "app-1", q: "hello" });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual(SAMPLE_RESULT);
    expect(calls[0]?.method).toBe("GET");
  });

  test("prediction_resolve handler validates input and reports HTTP failures as tool errors", async () => {
    const { fetch, calls } = mockFetch(() => json({ message: "bad key" }, 401));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const invalid = await server.callTool("prediction_resolve", { appId: "a" });
    expect(invalid.isError).toBe(true);
    expect(calls).toHaveLength(0);
    const tooLong = await server.callTool("prediction_resolve", {
      appId: "a",
      query: "x".repeat(501),
    });
    expect(tooLong.isError).toBe(true);
    const failure = await server.callTool("prediction_resolve", { appId: "a", query: "hello" });
    expect(failure.isError).toBe(true);
    expect(failure.content[0]?.text.startsWith("401:")).toBe(true);
    expect(calls).toHaveLength(1);
  });

  test("unknown tools return an error result", async () => {
    const { fetch } = mockFetch(() => json(SAMPLE_RESULT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("does_not_exist", {});
    expect(result.isError).toBe(true);
    expect(server.listTools()).toHaveLength(2);
  });
});
