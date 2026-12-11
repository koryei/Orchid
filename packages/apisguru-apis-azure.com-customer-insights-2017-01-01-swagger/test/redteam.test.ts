import { describe, expect, test } from "bun:test";
import { CustomerInsightsClient, UnsafeInputError, type FetchLike, type Hub } from "../src/client";
import { MCP_TOOLS, createMcpTools } from "../src/mcp";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "TestHubRG";
const HUB = "sdkTestHub";
const HUB_PARAMS = { resourceGroupName: RESOURCE_GROUP, hubName: HUB, subscriptionId: SUBSCRIPTION };
const TOKEN = "super-secret-token-value";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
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

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and absolute paths cannot escape the API origin", () => {
    const client = new CustomerInsightsClient({ token: TOKEN });
    expect(() => client.buildUrl("//evil.test/collect")).toThrow("Refusing to send a request to a foreign origin");
    expect(() => client.buildUrl("/\\evil.test/collect")).toThrow("Refusing to send a request to a foreign origin");
    expect(client.buildUrl("https://evil.test/collect").origin).toBe("https://management.azure.com");
    expect(client.buildUrl("/providers/Microsoft.CustomerInsights/operations").origin).toBe("https://management.azure.com");
  });

  test("credentialed, non-http and relative base URLs are refused at construction", () => {
    expect(() => new CustomerInsightsClient({ baseUrl: "https://user:pass@evil.test" })).toThrow(
      "Base URL must not embed credentials"
    );
    expect(() => new CustomerInsightsClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new CustomerInsightsClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });
});

describe("redteam: path traversal", () => {
  test("traversal, encoded separators and control characters are rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerInsightsClient({ fetch, token: TOKEN });
    const hostile = ["..", "../subscriptions", "a/b", "a\\b", "%2e%2e%2f", "a%2Fb", "hub\u0000name", "x".repeat(600)];
    for (const hubName of hostile) {
      await expect(client.getHub({ ...HUB_PARAMS, hubName })).rejects.toThrow("Path traversal segment rejected");
    }
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ / constructor / prototype keys are refused in bodies and queries", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerInsightsClient({ fetch, token: TOKEN });
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as unknown as Hub;
    await expect(client.createOrUpdateHub(HUB_PARAMS, polluted)).rejects.toThrow("Forbidden object key: __proto__");
    const constructorBody = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown as Hub;
    await expect(client.createOrUpdateHub(HUB_PARAMS, constructorBody)).rejects.toThrow("Forbidden object key: constructor");
    const pollutedQuery = JSON.parse('{"__proto__":"x"}') as unknown as Record<string, string>;
    expect(() => client.buildUrl("/providers/Microsoft.CustomerInsights/operations", pollutedQuery)).toThrow(
      "Forbidden query parameter: __proto__"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values, header names and bearer tokens cannot smuggle a second header", () => {
    const injectedHeaders = JSON.parse('{"x-test":"a\\r\\nX-Evil: 1"}') as unknown as Record<string, string>;
    expect(() => new CustomerInsightsClient({ headers: injectedHeaders })).toThrow(UnsafeInputError);
    const injectedName = JSON.parse('{"x-test\\r\\nX-Evil":"1"}') as unknown as Record<string, string>;
    expect(() => new CustomerInsightsClient({ headers: injectedName })).toThrow(UnsafeInputError);
    expect(() => new CustomerInsightsClient({ token: "abc\r\nX-Evil: 1" })).toThrow(UnsafeInputError);
  });

  test("a refresh-supplied token with CRLF is refused before it reaches the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerInsightsClient({
      fetch,
      getToken: async () => "abc\r\nX-Evil: 1",
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Unsafe header value");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: denial of service", () => {
  test("deeply nested and oversized payloads are refused by the transport", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CustomerInsightsClient({ fetch, token: TOKEN });
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.createOrUpdateHub(HUB_PARAMS, deep as unknown as Hub)).rejects.toThrow(
      "Input exceeds the maximum nesting depth"
    );
    const oversized = "a".repeat(1_000_001);
    await expect(client.createOrUpdateHub(HUB_PARAMS, { tags: { big: oversized } })).rejects.toThrow(
      "Input string exceeds the maximum length"
    );
    expect(calls).toHaveLength(0);
  });

  test("MCP Zod schemas refuse hostile input through safeParse instead of walking it", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "hubs_get");
    if (!tool) {
      throw new Error("hubs_get tool missing");
    }
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    expect(tool.inputSchema.safeParse({ ...HUB_PARAMS, extra: deep }).success).toBe(false);
    const polluted = JSON.parse('{"__proto__":{"x":1},"resourceGroupName":"rg","hubName":"h","subscriptionId":"s"}') as unknown;
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...HUB_PARAMS, hubName: "x".repeat(10_000) }).success).toBe(false);
    expect(tool.inputSchema.safeParse(HUB_PARAMS).success).toBe(true);
  });

  test("MCP handlers report hostile input as tool errors, never as exceptions", async () => {
    const { fetch } = mockFetch(() => json({}));
    const tools = createMcpTools(new CustomerInsightsClient({ fetch, token: TOKEN }));
    const tool = tools.find((entry) => entry.name === "hubs_get");
    if (!tool) {
      throw new Error("hubs_get tool missing");
    }
    let deep: unknown = "leaf";
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    const result = await tool.handler({ ...HUB_PARAMS, extra: deep });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("API error messages and bodies never echo the bearer token", async () => {
    const { fetch } = mockFetch(() =>
      json({ error: { message: `invalid token ${TOKEN}`, authorization: `Bearer ${TOKEN}` } }, 401)
    );
    const client = new CustomerInsightsClient({ fetch, token: TOKEN, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    if (!(error instanceof Error)) {
      throw new Error("expected an Error");
    }
    expect(error.message.includes(TOKEN)).toBe(false);
    expect(JSON.stringify((error as { body?: unknown }).body).includes(TOKEN)).toBe(false);
  });

  test("a failing refresh never echoes the token", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new CustomerInsightsClient({
      fetch,
      maxRetries: 0,
      getToken: async () => {
        throw new Error(`refresh rejected for ${TOKEN}`);
      },
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    if (!(error instanceof Error)) {
      throw new Error("expected an Error");
    }
    expect(error.message).toBe("Token refresh failed");
    expect(error.message.includes(TOKEN)).toBe(false);
  });

  test("concurrent requests share a single OAuth refresh (no last-writer-wins race)", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    let refreshes = 0;
    const client = new CustomerInsightsClient({
      fetch,
      getToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `${TOKEN}-${refreshes}`;
      },
    });
    await Promise.all([
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe(`Bearer ${TOKEN}-1`);
    }
  });
});
