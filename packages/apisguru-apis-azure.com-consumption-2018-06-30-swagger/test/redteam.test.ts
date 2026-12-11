import { describe, expect, test } from "bun:test";
import { ConsumptionClient, type Budget, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MAX_INPUT_DEPTH, MAX_INPUT_LENGTH, redact } from "../src/security";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const BUDGET_NAME = "RedTeamBudget";
const SECRET = "sk-live-SUPERSECRET-0123456789";

interface Recorded {
  readonly url: string;
  readonly authorization: string | null;
}

function mockFetch(handler: (call: number, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const headers = new Headers(init?.headers);
    calls.push({ url: String(input), authorization: headers.get("Authorization") });
    return handler(calls.length, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let node = root;
  for (let index = 0; index < depth; index += 1) {
    const child: Record<string, unknown> = {};
    node["child"] = child;
    node = child;
  }
  return root;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and userinfo paths never escape the API origin", () => {
    const client = new ConsumptionClient();
    expect(() => client.buildUrl("https://evil.example.test/providers")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("//evil.example.test/providers")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("/providers@evil.example.test")).toThrow("URL origin mismatch");
    expect(() => client.buildUrl("/providers\\..\\evil")).toThrow("URL origin mismatch");
  });

  test("a path parameter carrying a scheme or authority is refused before any request", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({ fetch: mock.fetch });
    await expect(client.getBudget(SUBSCRIPTION, "https://evil.example.test")).rejects.toThrow(
      "URL origin mismatch"
    );
    await expect(client.getBudget(SUBSCRIPTION, "//evil.example.test")).rejects.toThrow(
      "URL origin mismatch"
    );
    expect(mock.calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded separators, NUL bytes and slashes are all refused", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({ fetch: mock.fetch });
    const payloads = ["../subscriptions", "..", ".", "%2e%2e%2fproviders", "a%2Fb", "a/b", "a\\b", "a%00b"];
    for (const payload of payloads) {
      await expect(client.getBudget(SUBSCRIPTION, payload)).rejects.toThrow("Path traversal segment rejected");
    }
    expect(mock.calls).toHaveLength(0);
  });

  test("a hostile traversal payload is rejected in linear time (no ReDoS)", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    const hostile = "a/".repeat(1_000);
    expect(hostile.length).toBeLessThanOrEqual(MAX_INPUT_LENGTH);
    const started = Date.now();
    await expect(client.getBudget(SUBSCRIPTION, hostile)).rejects.toThrow("Path traversal segment rejected");
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("ordinary Azure resource names still pass", async () => {
    const mock = mockFetch(() => json({ name: BUDGET_NAME }));
    const client = new ConsumptionClient({ fetch: mock.fetch });
    await expect(client.getBudget(SUBSCRIPTION, "Budget.A-B_1")).resolves.toEqual({ name: BUDGET_NAME });
    expect(mock.calls[0]?.url).toContain("/budgets/Budget.A-B_1");
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ in a JSON body is rejected and Object.prototype stays clean", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({ fetch: mock.fetch });
    const polluted = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}') as unknown as Budget;
    await expect(client.createOrUpdateBudget(SUBSCRIPTION, BUDGET_NAME, polluted)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(mock.calls).toHaveLength(0);
  });

  test("constructor.prototype chains are rejected too", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    const polluted = JSON.parse(
      '{"properties":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as unknown as Budget;
    await expect(client.createOrUpdateBudget(SUBSCRIPTION, BUDGET_NAME, polluted)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("the MCP tool refuses a polluting body instead of forwarding it", async () => {
    const mock = mockFetch(() => json({}));
    const server = createMcpServer(new ConsumptionClient({ fetch: mock.fetch }));
    const result = await server.callTool("budgets_create_or_update", {
      subscriptionId: SUBSCRIPTION,
      budgetName: BUDGET_NAME,
      body: JSON.parse('{"__proto__":{"polluted":true}}'),
    });
    expect(result.isError).toBe(true);
    expect(mock.calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused before fetch", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      headers: { "X-Trace": "value\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls).toHaveLength(0);
  });

  test("CRLF in the bearer token is refused before fetch", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({ fetch: mock.fetch, token: "abc\nX-Injected: 1", maxRetries: 0 });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(mock.calls).toHaveLength(0);
  });

  test("a header name that is not an RFC 7230 token is refused", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      headers: { "X-Evil\r\nInjected": "1" },
      maxRetries: 0,
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid header name");
    expect(mock.calls).toHaveLength(0);
  });

  test("a well formed custom header still reaches the request", async () => {
    const mock = mockFetch(() => json({}));
    const client = new ConsumptionClient({ fetch: mock.fetch, headers: { "X-Trace": "abc" } });
    await expect(client.listOperations()).resolves.toEqual({});
  });
});

describe("redteam: oversized payloads and deep nesting", () => {
  test("path parameters longer than the limit are refused", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.getBudget(SUBSCRIPTION, "a".repeat(MAX_INPUT_LENGTH + 1))).rejects.toThrow(
      "Path parameter too long"
    );
  });

  test("deeply nested bodies are refused without overflowing the stack", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    const deep = nested(MAX_INPUT_DEPTH * 4) as unknown as Budget;
    await expect(client.createOrUpdateBudget(SUBSCRIPTION, BUDGET_NAME, deep)).rejects.toThrow(
      "Input nesting too deep"
    );
  });

  test("oversized strings inside a body are refused", async () => {
    const client = new ConsumptionClient({ fetch: mockFetch(() => json({})).fetch });
    const huge = { name: "x".repeat(MAX_INPUT_LENGTH + 1) } as Budget;
    await expect(client.createOrUpdateBudget(SUBSCRIPTION, BUDGET_NAME, huge)).rejects.toThrow(
      "Input string too long"
    );
  });

  test("the MCP oversized input is neutralised by the SDK guard", async () => {
    const mock = mockFetch(() => json({}));
    const server = createMcpServer(new ConsumptionClient({ fetch: mock.fetch }));
    const result = await server.callTool("budgets_get", {
      subscriptionId: "a".repeat(MAX_INPUT_LENGTH + 1),
      budgetName: BUDGET_NAME,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Path parameter too long");
    expect(mock.calls).toHaveLength(0);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("a transport error carrying a bearer token is redacted", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${SECRET}`);
    };
    const client = new ConsumptionClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).toContain("[redacted]");
  });

  test("a failing refresh never echoes the token it was given", async () => {
    const mock = mockFetch(() => json({ message: "expired" }, 401));
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      oauth: {
        token: "stale-token-value",
        refresh: async () => {
          throw new Error(`refresh rejected for Bearer ${SECRET}`);
        },
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const error = await client.listOperations().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(SECRET);
    expect(message).not.toContain("stale-token-value");
  });

  test("concurrent 401s share exactly one refresh and leak no token in errors", async () => {
    let refreshes = 0;
    const mock = mockFetch(() => json({ message: "expired" }, 401));
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      oauth: {
        token: "stale-token-value",
        refresh: async () => {
          refreshes += 1;
          await Promise.resolve();
          return `fresh-${SECRET}`;
        },
      },
      maxRetries: 2,
      baseDelayMs: 1,
    });
    const results = await Promise.allSettled([
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
      client.listOperations(),
    ]);
    expect(refreshes).toBe(1);
    for (const result of results) {
      expect(result.status).toBe("rejected");
      const reason = result.status === "rejected" ? result.reason : undefined;
      const message = reason instanceof Error ? reason.message : "";
      expect(message).not.toContain(SECRET);
      expect(message).not.toContain("stale-token-value");
    }
  });

  test("redact() keeps identifiers but masks bearer credentials", () => {
    expect(redact(`Bearer ${SECRET}`)).toBe("Bearer [redacted]");
    expect(redact("HTTP 401 for GET /providers/Microsoft.Consumption/operations")).toBe(
      "HTTP 401 for GET /providers/Microsoft.Consumption/operations"
    );
  });
});
