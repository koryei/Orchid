import { describe, expect, test } from "bun:test";
import { ConsumptionClient, ApiError, type Budget, type FetchLike, type QueryValue } from "../src/client";
import { REDACTED } from "../src/guard";
import { createMcpServer } from "../src/mcp";

interface Call {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mock(responder: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return responder(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const SCOPE = "/subscriptions/11111111-2222-3333-4444-555555555555";
const ORDER = "00000000-0000-0000-0000-000000000000";
const TOKEN = "super-secret-bearer-value";

function idleClient(): ConsumptionClient {
  return new ConsumptionClient({ fetch: mock(() => json({ value: [] })).fetch });
}

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative targets are refused", () => {
    const client = idleClient();
    expect(() => client.buildUrl("https://evil.test/providers")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.test/providers")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/\\evil.test/providers")).toThrow("SSRF blocked");
  });

  test("an @-segment cannot move the request to another origin", () => {
    const client = new ConsumptionClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/@evil.test/providers");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
  });

  test("control characters in the path are refused before URL parsing", () => {
    const client = idleClient();
    expect(() => client.buildUrl("/providers/\u0000hidden")).toThrow("Invalid control character in path");
  });

  test("query values cannot escape into the path", () => {
    const client = idleClient();
    const url = client.buildUrl("/providers/Microsoft.Consumption/operations", {
      $filter: "../../../admin?x=1#frag",
    });
    expect(url.pathname).toBe("/providers/Microsoft.Consumption/operations");
    expect(url.searchParams.get("$filter")).toBe("../../../admin?x=1#frag");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused in path params", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch });
    const hostile = ["..", "../", "%2e%2e", "..%2f..", "a/b", "a\\b", "%2e%2e%2fsecrets"];
    for (const value of hostile) {
      await expect(
        client.listReservationDetailsByReservationOrderAndReservation(ORDER, value, "f")
      ).rejects.toThrow("Path traversal segment rejected");
    }
    expect(m.calls).toHaveLength(0);
  });

  test("an encoded slash inside the scope is refused", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch });
    await expect(client.listBudgets("/subscriptions/1%2f2")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    expect(m.calls).toHaveLength(0);
  });

  test("a well-formed nested scope is still accepted and encoded", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch });
    await client.listBudgets("/providers/Microsoft.Billing/billingAccounts/123");
    expect(new URL(m.calls[0]?.url ?? "").pathname).toBe(
      "/providers/Microsoft.Billing/billingAccounts/123/providers/Microsoft.Consumption/budgets"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("unsafe query keys are refused and never pollute a prototype", () => {
    const client = idleClient();
    const hostileQuery = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/providers", hostileQuery)).toThrow("Unsafe object key rejected");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("unsafe keys in a JSON body are stripped before serialisation", async () => {
    const m = mock(() => json({ name: "b" }));
    const client = new ConsumptionClient({ fetch: m.fetch });
    const hostileBody = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"name":"b"}'
    ) as unknown as Budget;
    await client.createOrUpdateBudget(SCOPE, "b", hostileBody);
    const sent = m.calls[0]?.body ?? "";
    expect(sent).not.toContain("__proto__");
    expect(sent).not.toContain("polluted");
    expect(JSON.parse(sent)).toEqual({ name: "b" });
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("unsafe header names are refused at construction", () => {
    const hostileHeaders = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => new ConsumptionClient({ headers: hostileHeaders })).toThrow("Unsafe object key rejected");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused at construction", () => {
    expect(() => new ConsumptionClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow(
      "Invalid CRLF sequence in header value"
    );
  });

  test("NUL in a custom header value is refused at construction", () => {
    expect(() => new ConsumptionClient({ headers: { "X-Trace": "ok\u0000bad" } })).toThrow(
      "Invalid control character in header value"
    );
  });

  test("CRLF in the bearer token is refused before dispatch", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, token: "abc\r\nX-Injected: 1" });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(m.calls).toHaveLength(0);
  });

  test("a token provider returning a CRLF token is refused before dispatch", async () => {
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: () => "abc\r\nX-Injected: 1" });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(m.calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("an oversized scope is rejected by the schema without dispatch", async () => {
    const m = mock(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch }));
    const result = await server.callTool("tags_get", { scope: `/${"a".repeat(5000)}` });
    expect(result.isError).toBe(true);
    expect(m.calls).toHaveLength(0);
  });

  test("a deeply nested payload is rejected without overflowing the stack", async () => {
    const m = mock(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch }));
    let deep: unknown = { polluted: true };
    for (let index = 0; index < 400; index += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("budgets_create_or_update", {
      scope: SCOPE,
      budgetName: "b",
      body: deep,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting too deep");
    expect(m.calls).toHaveLength(0);
  });

  test("an oversized body is rejected before validation", async () => {
    const m = mock(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch }));
    const result = await server.callTool("budgets_create_or_update", {
      scope: SCOPE,
      budgetName: "b",
      body: {
        properties: {
          amount: 1,
          category: "Cost",
          timeGrain: "Monthly",
          timePeriod: { startDate: "2020-01-01" },
          blob: "x".repeat(1_100_000),
        },
      },
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("too large");
    expect(m.calls).toHaveLength(0);
  });

  test("a pathological filter string is rejected quickly", async () => {
    const m = mock(() => json({ value: [] }));
    const server = createMcpServer(new ConsumptionClient({ fetch: m.fetch }));
    const started = Date.now();
    const result = await server.callTool("forecasts_list", {
      subscriptionId: "11111111-2222-3333-4444-555555555555",
      filter: `${"a".repeat(100_000)}!`,
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(m.calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("a 401 body echoing the token is redacted in the surfaced error", async () => {
    const m = mock(() => json({ error: { message: `token ${TOKEN} expired` } }, 401));
    const client = new ConsumptionClient({ fetch: m.fetch, token: TOKEN, maxRetries: 0 });
    const error = await client.listOperations().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(TOKEN);
      const bodyText = JSON.stringify(error.body);
      expect(bodyText).not.toContain(TOKEN);
      expect(bodyText).toContain(REDACTED);
    }
  });

  test("concurrent 401s collapse into one refresh and never leak the token", async () => {
    let refreshes = 0;
    const provider = (): string => {
      refreshes += 1;
      return `token-${refreshes}`;
    };
    const m = mock((_url, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      return auth === "Bearer token-1" ? json({ message: "expired token-1" }, 401) : json({ value: [] });
    });
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider, maxRetries: 0 });
    const results = await Promise.allSettled([
      client.listBudgets(SCOPE),
      client.listOperations(),
      client.getTags(SCOPE),
    ]);
    expect(refreshes).toBe(2);
    for (const result of results) {
      const text = result.status === "rejected" ? String(result.reason) : JSON.stringify(result.value);
      expect(text).not.toContain("token-1");
      expect(text).not.toContain("token-2");
    }
  });

  test("a rejected refresh clears the in-flight promise and never leaks the token", async () => {
    let attempts = 0;
    const provider = (): Promise<string> => {
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error("refresh denied")) : Promise.resolve("token-ok");
    };
    const m = mock(() => json({ value: [] }));
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider, maxRetries: 0 });
    const error = await client.listBudgets(SCOPE).catch((err: unknown) => err);
    expect((error as Error).message).toBe("refresh denied");
    expect((error as Error).message).not.toContain("token-ok");
    await expect(client.listBudgets(SCOPE)).resolves.toEqual({ value: [] });
    expect(attempts).toBe(2);
  });

  test("a stale cached token is dropped after a 401 replay", async () => {
    let refreshes = 0;
    const provider = (): string => {
      refreshes += 1;
      return `fresh-${refreshes}`;
    };
    const m = mock((_url, init) =>
      new Headers(init?.headers).get("Authorization") === "Bearer fresh-1"
        ? json({ message: "expired" }, 401)
        : json({ value: [] })
    );
    const client = new ConsumptionClient({ fetch: m.fetch, tokenProvider: provider, maxRetries: 0 });
    await expect(client.listBudgets(SCOPE)).resolves.toEqual({ value: [] });
    expect(refreshes).toBe(2);
    expect(m.calls[1]?.headers.get("Authorization")).toBe("Bearer fresh-2");
  });
});
