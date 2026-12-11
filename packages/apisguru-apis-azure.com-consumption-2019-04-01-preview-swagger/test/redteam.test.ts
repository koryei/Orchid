import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ConsumptionClient,
  assertSafePayload,
  buildPath,
  createClient,
  parseJsonResponse,
  redact,
  sanitizeHeaders,
  sanitizePathParam,
} from "../src/client.js";
import { BudgetsCreateOrUpdateInput, MCP_TOOLS, UsageDetailsListInput, createTools, findTool } from "../src/mcp.js";

interface RecordedCall {
  url: string;
  method: string;
  body: string | undefined;
  headers: Record<string, string>;
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function makeFetch(responses: Response[]): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const queue = [...responses];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headerRecord: Record<string, string> = {};
    new Headers(init?.headers ?? {}).forEach((value, key) => {
      headerRecord[key] = value;
    });
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
      headers: headerRecord,
    });
    return queue.shift() ?? jsonResponse({ error: "unexpected call" }, 500);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("SSRF and origin override", () => {
  test("rejects a base URL whose host is overridden through the path", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com@evil.test" });
    await expect(client.listOperations()).rejects.toThrow("Invalid base URL host or credentials");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects non-http protocols and credential-bearing base URLs", async () => {
    const mock = makeFetch([jsonResponse({})]);
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "file:///etc/passwd" }).listOperations()
    ).rejects.toThrow("Unsupported protocol");
    await expect(
      createClient({ fetch: mock.fetch, baseUrl: "https://user:pw@management.azure.com" }).listOperations()
    ).rejects.toThrow("Invalid base URL host or credentials");
    await expect(createClient({ fetch: mock.fetch, baseUrl: "not a url" }).listOperations()).rejects.toThrow(
      "Invalid base URL"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("keeps the request origin fixed to the configured host", async () => {
    const mock = makeFetch([jsonResponse({ value: [] })]);
    const client = createClient({ fetch: mock.fetch, baseUrl: "https://management.azure.com" });
    await client.listBudgets({ scope: "subscriptions/sub-1" });
    expect(new URL(mock.calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
  });
});

describe("path traversal injection", () => {
  test("blocks dot-dot, encoded dots and encoded slashes in path parameters", () => {
    const payloads = ["../../etc/passwd", "..%2f..%2fetc", "a%2eb", "%2e%2e/secret", "sub%2Fid", "a%5cb"];
    for (const payload of payloads) {
      expect(() => sanitizePathParam(payload)).toThrow("Unsafe path parameter");
    }
  });

  test("blocks CRLF, NUL, backslash and oversized path parameters", () => {
    expect(() => sanitizePathParam("a\r\nHost: evil")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\u0000b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\\b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("x".repeat(2000))).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("%zz")).toThrow("Unsafe path parameter");
  });

  test("rejects traversal before any network call is made", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(client.listBudgets({ scope: "../../admin" })).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("rejects protocol-relative and empty path templates", () => {
    expect(() => buildPath("/{scope}/tags", { scope: "///evil.test" })).toThrow("Unsafe path parameter");
    expect(() => buildPath("{scope}/tags", { scope: "sub-1" })).toThrow("Unsafe path template");
  });
});

describe("prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in request bodies", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    const polluted = JSON.parse('{"properties":{"__proto__":{"polluted":true}}}');
    await expect(
      client.createOrUpdateBudget({ scope: "subscriptions/sub-1", budgetName: "b", body: polluted })
    ).rejects.toThrow("Payload contains forbidden key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(mock.calls.length).toBe(0);
  });

  test("assertSafePayload rejects deep nesting, oversized graphs and cycles", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 12; i++) {
      deep = { nested: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow("Payload exceeds maximum nesting depth");

    const wide: Record<string, number> = {};
    for (let i = 0; i < 5000; i++) wide[`k${i}`] = i;
    expect(() => assertSafePayload(wide)).toThrow("Payload exceeds maximum size");

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow("Payload contains a circular reference");
  });

  test("drops __proto__ keys from hostile response bodies", () => {
    const parsed = parseJsonResponse<Record<string, unknown>>(
      '{"value":[{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"name":"ok"}]}',
      200
    );
    expect(JSON.stringify(parsed)).not.toContain("__proto__");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(parsed.value).toBeDefined();
  });

  test("MCP budget schema rejects polluted nested objects", () => {
    const polluted = JSON.parse(
      '{"scope":"s","budgetName":"b","body":{"properties":{"__proto__":{"polluted":true},"amount":1,"category":"Cost","timeGrain":"Monthly","timePeriod":{"startDate":"2017-10-01"}}}}'
    );
    expect(BudgetsCreateOrUpdateInput.safeParse(polluted).success).toBe(false);
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF and NUL in custom header values", () => {
    expect(() => sanitizeHeaders({ "x-test": "a\r\nX-Injected: 1" })).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaders({ "x-test": "a\u0000b" })).toThrow("Invalid CRLF sequence");
  });

  test("rejects hop-by-hop and malformed header names", () => {
    expect(() => sanitizeHeaders({ Host: "evil.test" })).toThrow("Invalid header name");
    expect(() => sanitizeHeaders({ "Content-Length": "10" })).toThrow("Invalid header name");
    expect(() => sanitizeHeaders({ "bad header": "x" })).toThrow("Invalid header name");
  });

  test("rejects CRLF in query values and non-finite numbers", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch });
    await expect(
      client.listUsageDetails({ scope: "subscriptions/sub-1", filter: "a\r\nX: y" })
    ).rejects.toThrow("Invalid control character");
    await expect(client.getPriceSheet({ subscriptionId: "sub-1", top: Number.NaN })).rejects.toThrow(
      "Invalid numeric query value"
    );
    expect(mock.calls.length).toBe(0);
  });

  test("rejects an injected api-version", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const client = createClient({ fetch: mock.fetch, apiVersion: "2019-04-01\r\nX: y" });
    await expect(client.listOperations()).rejects.toThrow("Invalid api-version");
  });
});

describe("ReDoS and oversized payloads in Zod MCP schemas", () => {
  test("rejects oversized strings without catastrophic backtracking", () => {
    const started = Date.now();
    expect(UsageDetailsListInput.safeParse({ scope: "a".repeat(50_000) }).success).toBe(false);
    expect(UsageDetailsListInput.safeParse({ scope: "sub-1", filter: "(".repeat(5000) }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("rejects control characters and CRLF in MCP inputs", () => {
    expect(UsageDetailsListInput.safeParse({ scope: "sub-1\r\nX: y" }).success).toBe(false);
    expect(UsageDetailsListInput.safeParse({ scope: "sub\u0000-1" }).success).toBe(false);
  });

  test("rejects unbounded arrays and oversized records", () => {
    const tags: Record<string, string[]> = {};
    for (let i = 0; i < 500; i++) tags[`t${i}`] = ["v"];
    expect(
      BudgetsCreateOrUpdateInput.safeParse({
        scope: "s",
        budgetName: "b",
        body: {
          properties: {
            amount: 1,
            category: "Cost",
            timeGrain: "Monthly",
            timePeriod: { startDate: "2017-10-01" },
            filters: { tags },
          },
        },
      }).success
    ).toBe(false);
  });

  test("handler rejects invalid input without issuing a request", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const tools = createTools({ fetch: mock.fetch });
    const entry = findTool("consumption_usage_details_list") ?? tools[0];
    expect(entry).toBeDefined();
    if (!entry) return;
    await expect(entry.handler({ scope: "" })).rejects.toThrow("Invalid tool input");
    await expect(entry.handler({ scope: "s", unknown: 1 })).rejects.toThrow("Invalid tool input");
    expect(mock.calls.length).toBe(0);
  });

  test("every MCP tool schema has a bounded string input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ scope: "x".repeat(100_000) }).success).toBe(false);
    }
  });
});

describe("auth token leakage and refresh races", () => {
  test("redacts bearer tokens and secret JSON fields", () => {
    const text = redact('Authorization: Bearer abc.def.ghi {"refresh_token":"supersecret"}');
    expect(text).not.toContain("abc.def.ghi");
    expect(text).not.toContain("supersecret");
    expect(text).toContain("[REDACTED]");
  });

  test("ApiError bodies never expose tokens from error responses", async () => {
    const mock = makeFetch([
      jsonResponse({ error: { message: "denied", access_token: "leak-me", authorization: "Bearer leak-me" } }, 400),
    ]);
    const client = createClient({ fetch: mock.fetch });
    try {
      await client.listOperations();
      throw new Error("expected the request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      const serialized = JSON.stringify(error instanceof ApiError ? error.body : {});
      expect(serialized).not.toContain("leak-me");
    }
  });

  test("malformed JSON error text is redacted", async () => {
    const mock = makeFetch([new Response("Bearer leak-me-token", { status: 400 })]);
    const client = createClient({ fetch: mock.fetch });
    try {
      await client.listOperations();
      throw new Error("expected the request to fail");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError);
      expect(JSON.stringify(error instanceof ApiError ? error.body : "")).not.toContain("leak-me-token");
    }
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    const mock = makeFetch([jsonResponse({}), jsonResponse({}), jsonResponse({}), jsonResponse({})]);
    const client = new ConsumptionClient({
      fetch: mock.fetch,
      authToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([client.listOperations(), client.listOperations(), client.listOperations()]);
    expect(refreshes).toBe(1);
    for (const call of mock.calls) {
      expect(call.headers.authorization).toBe("token-1");
    }
  });

  test("rejects CRLF injection in auth tokens and does not cache failures", async () => {
    const mock = makeFetch([jsonResponse({})]);
    const injected = createClient({ fetch: mock.fetch, authToken: async () => "abc\r\nX-Injected: 1" });
    await expect(injected.listOperations()).rejects.toThrow("Invalid CRLF sequence in auth token");

    let attempts = 0;
    const flaky = createClient({
      fetch: mock.fetch,
      maxRetries: 0,
      authToken: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return "token-ok";
      },
    });
    await expect(flaky.listOperations()).rejects.toThrow("refresh failed");
    await flaky.listOperations();
    expect(attempts).toBe(2);
    expect(mock.calls[0]?.headers.authorization).toBe("token-ok");
  });
});
