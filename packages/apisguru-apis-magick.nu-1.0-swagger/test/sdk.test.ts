import { describe, expect, test } from "bun:test";
import {
  ApiError,
  SDK_ENDPOINTS,
  TradeworksClient,
  createClient,
} from "../src/client.js";
import {
  MCP_TOOLS,
  UpdateTradingAccountPasswordInput,
  createGetStrategyTool,
  findTool,
} from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  authorization: string | null;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function rawResponse(body: string, status = 200): Response {
  return new Response(body, { status, headers: { "Content-Type": "application/json" } });
}

function makeFetch(responses: Response[]): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers = new Headers(init?.headers);
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("endpoint manifest", () => {
  test("SDK_ENDPOINTS and MCP_TOOLS agree on every operation", () => {
    expect(SDK_ENDPOINTS.length).toBe(8);
    expect(MCP_TOOLS.length).toBe(8);
    for (const endpoint of SDK_ENDPOINTS) {
      const tool = MCP_TOOLS.find(
        (entry) => entry.method === endpoint.method && entry.path === endpoint.path
      );
      expect(tool).toBeDefined();
      expect(tool?.operationId).toBe(endpoint.operationId);
      expect(typeof tool?.handler).toBe("function");
      expect(typeof tool?.inputSchema.safeParse).toBe("function");
    }
  });

  test("findTool resolves tools by name", () => {
    expect(findTool("get_strategy")?.path).toBe("/strategies/strategyId/{strategyId}");
    expect(findTool("check_username_available")?.method).toBe("GET");
    expect(findTool("missing_tool")).toBeUndefined();
  });
});

describe("TradeworksClient", () => {
  test("fetches a strategy by id with the path parameter encoded", async () => {
    const mock = makeFetch([jsonResponse({ id: "abc", name: "Momentum" })]);
    const client = createClient({ fetch: mock.fetch });
    const result = await client.getStrategy("abc");

    expect(result).toEqual({ id: "abc", name: "Momentum" });
    const call = mock.calls[0];
    expect(call?.method).toBe("GET");
    expect(call?.url).toBe("http://devui.magick.nu/rest/strategies/strategyId/abc");
  });

  test("lists template strategies", async () => {
    const mock = makeFetch([jsonResponse([{ id: "t1" }, { id: "t2" }])]);
    const client = new TradeworksClient({ fetch: mock.fetch, baseUrl: "https://example.test/api" });
    const result = await client.getTemplateStrategies();

    expect(Array.isArray(result)).toBe(true);
    expect(mock.calls[0]?.url).toBe("https://example.test/api/strategies/templates");
  });

  test("posts a trading account as JSON", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });
    await client.addTradingAccount({
      brokerServer: "broker.example:443",
      magickUsername: "trader",
      password: "p",
      username: "mt4-user",
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("POST");
    expect(JSON.parse(call?.body ?? "{}")).toEqual({
      brokerServer: "broker.example:443",
      magickUsername: "trader",
      password: "p",
      username: "mt4-user",
    });
  });

  test("updates the MT4 password across three path segments", async () => {
    const mock = makeFetch([jsonResponse({ ok: true })]);
    const client = createClient({ fetch: mock.fetch });
    await client.updateTradingAccountPassword({
      username: "trader",
      brokerserver: "broker.example",
      mt4username: "mt4-user",
      password: { oldPassword: "old", newPassword: "new" },
    });

    const call = mock.calls[0];
    expect(call?.method).toBe("PUT");
    expect(call?.url).toBe(
      "http://devui.magick.nu/rest/tradingAccounts/password/trader/broker.example/mt4-user"
    );
    expect(JSON.parse(call?.body ?? "{}")).toEqual({ oldPassword: "old", newPassword: "new" });
  });

  test("sends HTTP basic auth when credentials are supplied", async () => {
    const mock = makeFetch([jsonResponse({ available: true })]);
    const client = createClient({ fetch: mock.fetch, username: "trader", password: "secret" });
    await client.checkEmailAvailable("trader@example.com");

    const call = mock.calls[0];
    expect(call?.authorization).toBe(`Basic ${btoa("trader:secret")}`);
    expect(call?.url).toBe(
      "http://devui.magick.nu/rest/users/email/trader%40example.com"
    );
  });

  test("retries a 429 response and then succeeds", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "rate limited" }, 429, { "Retry-After": "0" }),
      jsonResponse({ available: false }),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });
    const result = await client.checkUsernameAvailable("trader");

    expect(result).toEqual({ available: false });
    expect(mock.calls.length).toBe(2);
  });

  test("throws ApiError on a 500 without further retries exhausted", async () => {
    const mock = makeFetch([
      jsonResponse({ error: "boom" }, 503),
      jsonResponse({ error: "boom" }, 503),
      jsonResponse({ error: "boom" }, 503),
    ]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1, maxRetries: 2 });

    await expect(client.checkUsernameAvailable("trader")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(3);
  });

  test("throws ApiError on a 404 without retrying", async () => {
    const mock = makeFetch([jsonResponse({ error: "not found" }, 404)]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getStrategy("nope")).rejects.toBeInstanceOf(ApiError);
    expect(mock.calls.length).toBe(1);
  });

  test("throws ApiError when a 200 response is malformed JSON", async () => {
    const mock = makeFetch([rawResponse("{not json")]);
    const client = createClient({ fetch: mock.fetch, baseDelayMs: 1 });

    await expect(client.getTemplateStrategies()).rejects.toBeInstanceOf(ApiError);
  });

  test("rejects a path parameter containing a slash before issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });

    await expect(client.getStrategy("../admin")).rejects.toThrow("forbidden characters");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects a CRLF header injection", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, headers: { "X-Test": "a\r\nb" } });

    await expect(client.getTemplateStrategies()).rejects.toThrow("CRLF");
    expect(mock.calls.length).toBe(0);
  });
});

describe("MCP tool handlers", () => {
  test("get_strategy handler validates input and calls the SDK", async () => {
    const mock = makeFetch([jsonResponse({ id: "s-1" })]);
    const tool = createGetStrategyTool({ fetch: mock.fetch });
    const parsed = tool.inputSchema.safeParse({ strategyId: "s-1" });
    expect(parsed.success).toBe(true);
    if (!parsed.success) return;

    const result = await tool.handler(parsed.data);
    expect(result).toEqual({ id: "s-1" });
    expect(mock.calls[0]?.url).toBe(
      "http://devui.magick.nu/rest/strategies/strategyId/s-1"
    );
  });

  test("each MCP tool exposes a strict schema rejecting unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
    }
  });

  test("update password schema rejects an empty username", () => {
    const parsed = UpdateTradingAccountPasswordInput.safeParse({
      username: "",
      brokerserver: "b",
      mt4username: "m",
      password: { newPassword: "n" },
    });
    expect(parsed.success).toBe(false);
  });
});
