import { describe, expect, test } from "bun:test";
import { AnalyticsClient, ApiError, type FetchLike, type QueryValue } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";
import { TokenSource, redactSecrets } from "../src/security";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function countingFetch(): { fetch: FetchLike; calls: () => number } {
  let count = 0;
  const fetchImpl: FetchLike = async () => {
    count += 1;
    return jsonResponse({ items: [] });
  };
  return { fetch: fetchImpl, calls: () => count };
}

function deepObject(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let index = 0; index < depth; index += 1) {
    node = { child: node };
  }
  return node;
}

describe("red team: SSRF and origin override", () => {
  test("refuses credential-smuggling, encoded dot segments and non-HTTP base URLs", () => {
    expect(
      () => new AnalyticsClient({ baseUrl: "https://evil.test@analytics.googleapis.com/analytics/v3" })
    ).toThrow("must not contain credentials");
    expect(
      () => new AnalyticsClient({ baseUrl: "https://user:pass@analytics.googleapis.com/analytics/v3" })
    ).toThrow("must not contain credentials");
    expect(
      () => new AnalyticsClient({ baseUrl: "https://analytics.googleapis.com/analytics/%2e%2e/evil" })
    ).toThrow("Unsafe base URL path");
    expect(() => new AnalyticsClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new AnalyticsClient({ baseUrl: "gopher://analytics.googleapis.com" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("query values cannot inject a fragment, a second host or a header", () => {
    const client = new AnalyticsClient({ baseUrl: "https://analytics.googleapis.com/analytics/v3" });
    const url = client.buildUrl("/data/ga", {}, { ids: "ga:1&host=evil.test#frag" });
    expect(url.origin).toBe("https://analytics.googleapis.com");
    expect(url.hash).toBe("");
    expect(url.searchParams.get("host")).toBeNull();
    expect(url.searchParams.get("ids")).toBe("ga:1&host=evil.test#frag");
    expect(() => client.buildUrl("/data/ga", {}, { ids: "ga:1\r\nX-Evil: 1" })).toThrow(
      "Invalid control character"
    );
  });
});

describe("red team: path traversal", () => {
  test("refuses dot segments, encoded slashes and oversized identifiers before any fetch", async () => {
    const { fetch, calls } = countingFetch();
    const client = new AnalyticsClient({ fetch });
    const hostile = [
      "../secret",
      "..%2f..%2fadmin",
      "%2e%2e/admin",
      "a/b",
      "a\\b",
      "%2f",
      "..",
      "x".repeat(2000),
      "",
    ];
    for (const value of hostile) {
      await expect(client.profilesGet(value, "UA-1-1", "2")).rejects.toThrow();
    }
    expect(calls()).toBe(0);
    expect(() => client.buildUrl("/metadata/{reportType}/columns", { reportType: "a%2Fb" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("MCP path schema refuses traversal payloads without calling the API", async () => {
    const { fetch, calls } = countingFetch();
    const server = createMcpServer(new AnalyticsClient({ fetch }));
    for (const value of ["../../etc/passwd", "a%2fb", "%2e%2e", "a b"]) {
      const result = await server.callTool("analytics_management_profiles_get", {
        path: { accountId: "1", webPropertyId: "UA-1-1", profileId: value },
      });
      expect(result.isError).toBe(true);
    }
    expect(calls()).toBe(0);
  });
});

describe("red team: prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in bodies and query bags", async () => {
    const { fetch, calls } = countingFetch();
    const client = new AnalyticsClient({ fetch, maxRetries: 0 });
    const flat = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    await expect(client.filtersInsert("111", flat)).rejects.toThrow("Unsafe object key");
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as Record<
      string,
      unknown
    >;
    await expect(client.filtersInsert("111", nested)).rejects.toThrow("Unsafe object key");
    const queryBag = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/data/ga", {}, queryBag)).toThrow("Unsafe object key");
    expect(calls()).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("accepted bodies are copied onto a null-prototype object", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(typeof init?.body === "string" ? init.body : "");
      return jsonResponse({ id: "filter-1" });
    };
    const client = new AnalyticsClient({ fetch: fetchImpl, maxRetries: 0 });
    await client.filtersInsert("111", { name: "Exclude bots", nested: { active: true } });
    expect(seen).toHaveLength(1);
    const parsed = JSON.parse(seen[0] ?? "{}") as Record<string, unknown>;
    expect(parsed.name).toBe("Exclude bots");
    expect(parsed.nested).toEqual({ active: true });
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF and control characters in header values and token material", async () => {
    const client = new AnalyticsClient({
      fetch: countingFetch().fetch,
      headers: { "X-Bad": "a\r\nInjected: 1" },
      maxRetries: 0,
    });
    await expect(client.accountsList()).rejects.toThrow("Invalid CRLF sequence in header value");

    const control = new AnalyticsClient({
      fetch: countingFetch().fetch,
      headers: { "X-Bad": "a\u0000b" },
      maxRetries: 0,
    });
    await expect(control.accountsList()).rejects.toThrow("Invalid control character");

    const tokenCrlf = new AnalyticsClient({
      fetch: countingFetch().fetch,
      accessToken: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(tokenCrlf.accountsList()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("refuses header names that smuggle a second header", async () => {
    const client = new AnalyticsClient({
      fetch: countingFetch().fetch,
      headers: { "X-Ok\r\nInjected": "1" },
      maxRetries: 0,
    });
    await expect(client.accountsList()).rejects.toThrow("Invalid header name");
  });
});

describe("red team: ReDoS and oversized payloads", () => {
  test("bounds nesting depth, node count and string size in request bodies", async () => {
    const { fetch, calls } = countingFetch();
    const client = new AnalyticsClient({ fetch, maxRetries: 0 });
    await expect(client.filtersInsert("111", deepObject(200))).rejects.toThrow(
      "maximum nesting depth"
    );
    await expect(
      client.filtersInsert("111", { items: Array.from({ length: 5000 }, (_, index) => index) })
    ).rejects.toThrow("maximum node count");
    await expect(client.filtersInsert("111", { blob: "x".repeat(300_000) })).rejects.toThrow(
      "oversized string"
    );
    expect(calls()).toBe(0);
  });

  test("MCP body and path schemas reject hostile payloads without throwing", () => {
    const tool = MCP_TOOLS.find(
      (entry) => entry.operationId === "analytics.management.filters.insert"
    );
    if (!tool) throw new Error("filters insert tool missing");
    expect(tool.inputSchema.safeParse({ path: { accountId: "111" }, body: deepObject(200) }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ path: { accountId: "111" }, body: "x".repeat(300_000) }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ path: { accountId: "../../etc" } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ path: { accountId: "111" }, body: { name: "ok" } }).success).toBe(
      true
    );
  });
});

describe("red team: token leakage and OAuth refresh races", () => {
  test("error messages and tool results never leak the bearer token", async () => {
    const secret = "ya29.SECRET-TOKEN-VALUE";
    const fetchImpl: FetchLike = async () =>
      jsonResponse({ error: `invalid credential ${secret}` }, 401);
    const client = new AnalyticsClient({ fetch: fetchImpl, maxRetries: 0, accessToken: secret });
    const error = await client.accountsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("401");
      expect(error.message).not.toContain(secret);
    }
    const server = createMcpServer(
      new AnalyticsClient({ fetch: fetchImpl, maxRetries: 0, accessToken: secret })
    );
    const result = await server.callTool("analytics_management_accounts_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").toContain("401");
    expect(result.content[0]?.text ?? "").not.toContain(secret);
  });

  test("redaction strips bearer tokens, Google access tokens and key query params", () => {
    const text = redactSecrets(
      "Bearer abc.def123 https://x.test/?key=SECRET&alt=json ya29.GOOGLE-TOKEN"
    );
    expect(text).not.toContain("abc.def123");
    expect(text).not.toContain("SECRET");
    expect(text).not.toContain("ya29.GOOGLE-TOKEN");
    expect(text).toContain("alt=json");
  });

  test("a concurrent request burst triggers exactly one OAuth refresh", async () => {
    let refreshes = 0;
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      seen.push(new Headers(init?.headers).get("Authorization") ?? "");
      return jsonResponse({ items: [] });
    };
    const client = new AnalyticsClient({
      fetch: fetchImpl,
      accessToken: async () => {
        refreshes += 1;
        const current = refreshes;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${current}`;
      },
    });
    await Promise.all([1, 2, 3, 4, 5].map(() => client.accountsList()));
    expect(refreshes).toBe(1);
    expect(new Set(seen)).toEqual(new Set(["Bearer token-1"]));
  });

  test("a 401 invalidates the cached token and refreshes exactly once", async () => {
    let refreshes = 0;
    let calls = 0;
    const auth: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      calls += 1;
      auth.push(new Headers(init?.headers).get("Authorization") ?? "");
      if (calls === 1) return jsonResponse({ error: "invalid_token" }, 401);
      return jsonResponse({ items: [] });
    };
    const client = new AnalyticsClient({
      fetch: fetchImpl,
      maxRetries: 2,
      accessToken: async () => {
        refreshes += 1;
        return `rotated-${refreshes}`;
      },
    });
    await expect(client.accountsList()).resolves.toEqual({ items: [] });
    expect(refreshes).toBe(2);
    expect(auth).toEqual(["Bearer rotated-1", "Bearer rotated-2"]);
  });

  test("invalidate discards an in-flight refresh so a stale token cannot win", async () => {
    let calls = 0;
    const source = new TokenSource(async () => {
      calls += 1;
      const current = calls;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `t${current}`;
    });
    const stale = source.get();
    source.invalidate();
    const fresh = source.get();
    expect(await stale).toBe("t1");
    expect(await fresh).toBe("t2");
    expect(calls).toBe(2);
    expect(await source.get()).toBe("t2");
  });
});
