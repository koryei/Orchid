import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createHardenedMcpServer, HardenedClient, inspectToolInput } from "../src/hardened";
import { createMcpServer } from "../src/mcp";
import { TokenManager } from "../src/oauth";
import {
  assertSafePathParam,
  findForbiddenKey,
  measureJson,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizeJson,
} from "../src/security";

interface Call {
  url: string;
  headers: Headers;
  body: string | null;
}

function recorder(status = 200, body: unknown = { value: [] }): { fetch: FetchLike; calls: Call[] } {
  const calls: Call[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify(body), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

describe("red-team: SSRF and origin override", () => {
  test("protocol-relative and absolute paths cannot change the request origin", () => {
    const client = new HardenedClient({ baseUrl: "https://management.azure.com" });
    for (const hostile of ["//evil.test/steal", "https://evil.test/steal"]) {
      const url = client.buildUrl(hostile);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.hostname).toBe("management.azure.com");
    }
  });

  test("non-HTTP(S) base URLs and dot segments are rejected before any fetch", () => {
    expect(() => new HardenedClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new HardenedClient().buildUrl("/providers/../../secrets")).toThrow(
      "Path traversal segment blocked"
    );
    expect(() => new HardenedClient().buildUrl("/providers/%2e%2e/secrets")).toThrow(
      "Path traversal segment blocked"
    );
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("raw, encoded and double-encoded traversal sequences are rejected", async () => {
    const { fetch, calls } = recorder();
    const client = new HardenedClient({ fetch });
    const hostile = ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2f%2e%2e", "%252e%252e%252f", "a\\b", "a/b"];
    for (const value of hostile) {
      await expect(client.budgetsGet(value, "b")).rejects.toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("control characters and oversized path parameters are rejected", () => {
    expect(() => assertSafePathParam("subscriptionId", "sub\r\nHost: evil")).toThrow(
      "Invalid control character"
    );
    expect(() => assertSafePathParam("subscriptionId", "x".repeat(513))).toThrow(
      "Path parameter too long"
    );
    expect(() => assertSafePathParam("subscriptionId", "sub-1")).not.toThrow();
  });
});

describe("red-team: prototype pollution", () => {
  test("__proto__ and constructor.prototype keys are stripped from bodies", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"ok":1}');
    const clean = sanitizeJson(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(findForbiddenKey(hostile)).toBe("__proto__");
  });

  test("polluting keys are dropped before the request is sent", async () => {
    const { fetch, calls } = recorder();
    const client = new HardenedClient({ fetch });
    const body = JSON.parse('{"properties":{"amount":1},"__proto__":{"amount":999}}');
    await client.budgetsCreateOrUpdate("sub-1", "b", body);
    expect(calls).toHaveLength(1);
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(Object.keys(sent)).toEqual(["properties"]);
    expect(sent.properties).toEqual({ amount: 1 });
  });
});

describe("red-team: CRLF and header injection", () => {
  test("header values and names with CRLF or control characters are rejected", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("Invalid control character");
    expect(() => sanitizeHeaderName("X-Evil:\r\n")).toThrow("Invalid header name");
    expect(sanitizeHeaderValue("plain")).toBe("plain");
  });

  test("a bearer token containing CRLF never reaches fetch", async () => {
    expect(() => new HardenedClient({ accessToken: "tok\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
    const { fetch, calls } = recorder();
    const client = new HardenedClient({ fetch, headers: { "X-Trace": "ok" } });
    await expect(client.operationsList()).resolves.toEqual({ value: [] });
    expect(calls[0]?.headers.get("X-Trace")).toBe("ok");
  });
});

describe("red-team: ReDoS and payload denial of service", () => {
  test("deeply nested payloads are bounded without exhausting the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 5000; i += 1) {
      deep = { next: deep };
    }
    const shape = measureJson(deep, 512);
    expect(shape.depth).toBe(Number.MAX_SAFE_INTEGER);
    expect(inspectToolInput(deep)).toBe("input exceeds 512 nodes");
  });

  test("oversized strings and wide arrays are rejected by the MCP guard", async () => {
    const server = createHardenedMcpServer(new HardenedClient({ fetch: recorder().fetch }));
    const longString = await server.callTool("budgets_get", {
      subscriptionId: "x".repeat(2048),
      budgetName: "b",
    });
    expect(longString.isError).toBe(true);
    const wide = await server.callTool("budgets_get", {
      subscriptionId: "sub-1",
      budgetName: "b",
      extra: Array.from({ length: 600 }, () => 1),
    });
    expect(wide.isError).toBe(true);
  });

  test("strict schemas still reject unknown fields and a pathological filter is not evaluated", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recorder().fetch }));
    const unknownField = await server.callTool("budgets_get", {
      subscriptionId: "sub-1",
      budgetName: "b",
      injected: true,
    });
    expect(unknownField.isError).toBe(true);
    const redos = "a".repeat(20000) + "!";
    const started = performance.now();
    const result = await server.callTool("usage_details_list", {
      subscriptionId: "sub-1",
      $filter: redos,
    });
    expect(performance.now() - started).toBeLessThan(1000);
    expect(result.isError).toBeUndefined();
  });
});

describe("red-team: token leakage and concurrent refresh", () => {
  test("bearer tokens and signed query values are redacted from messages", () => {
    const message = "HTTP 401 for GET /x Authorization: Bearer super-secret-token?token=abc&sig=zzz";
    const redacted = redactSecrets(message);
    expect(redacted).not.toContain("super-secret-token");
    expect(redacted).not.toContain("abc");
    expect(redacted).toContain("[REDACTED]");
  });

  test("API errors surfaced by the hardened client never contain the token", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response(JSON.stringify({ message: "denied" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    const client = new HardenedClient({ fetch: fetchImpl, accessToken: "tok-123456", maxRetries: 0 });
    const error = await client.operationsList().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("tok-123456");
    }
  });

  test("concurrent callers collapse into exactly one refresh", async () => {
    let refreshes = 0;
    const manager = new TokenManager({ now: () => 0 });
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    };
    const tokens = await Promise.all(Array.from({ length: 20 }, () => manager.getToken(refresh)));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["token-1"]));
    expect(manager.refreshes).toBe(1);
  });

  test("a stale token is never replayed after rotation on 401", async () => {
    const manager = new TokenManager({ accessToken: "old", expiresAt: Number.MAX_SAFE_INTEGER });
    const seen: string[] = [];
    const result = await manager.withToken(
      async (token) => {
        seen.push(token);
        if (token === "old") {
          throw new ApiError("HTTP 401", 401, undefined);
        }
        return "ok";
      },
      async () => "new"
    );
    expect(result).toBe("ok");
    expect(seen).toEqual(["old", "new"]);
  });

  test("a failed refresh does not poison later callers", async () => {
    const manager = new TokenManager({ now: () => 0 });
    let attempts = 0;
    const flaky = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "token-ok";
    };
    await expect(manager.getToken(flaky)).rejects.toThrow("refresh failed");
    await expect(manager.getToken(flaky)).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("HardenedClient serialises concurrent refreshes", async () => {
    const client = new HardenedClient({ fetch: recorder().fetch, accessToken: "initial" });
    let refreshes = 0;
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `rotated-${refreshes}`;
    };
    const tokens = await Promise.all(Array.from({ length: 10 }, () => client.refreshToken(refresh)));
    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["rotated-1"]));
    expect(client.tokenRefreshes).toBe(1);
  });
});
