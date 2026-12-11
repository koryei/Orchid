import { describe, expect, test } from "bun:test";
import {
  ApiGatewayV2Client,
  ApiGatewayV2Error,
  type JsonObject,
} from "../src/client";
import { TokenManager } from "../src/auth";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  assertSafeHeaders,
  assertSafeToken,
  redactSecrets,
  sanitizeJson,
  safeErrorMessage,
} from "../src/security";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";

const BASE = "https://apigateway.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    const call: RecordedCall = {
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

/** Builds a deeply nested JSON document without any type suppression. */
function deepJson(depth: number): string {
  return `${'{"a":'.repeat(depth)}1${"}".repeat(depth)}`;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and userinfo paths are refused", () => {
    expect(() => resolveSameOrigin(BASE, "//attacker.example/v2/apis")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\attacker.example/v2/apis")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/v2/apis@attacker.example/x")).toThrow(/foreign origin/);
  });

  test("a non-http base URL cannot be used as an origin", () => {
    expect(() => resolveSameOrigin("file:///etc/passwd", "/v2/apis")).toThrow(/protocol/);
    expect(() => resolveSameOrigin("javascript:alert(1)", "/v2/apis")).toThrow();
  });

  test("a path parameter cannot move the request off the service origin", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayV2Client({ fetch });

    await client.getApi("//attacker.example/steal");

    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? BASE).origin).toBe(BASE);
    expect(() => client.buildUrl("//attacker.example/steal")).toThrow(/foreign origin/);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("dot segments, encoded dots and encoded slashes are rejected", () => {
    for (const attack of ["../admin", "..", ".", "%2e%2e/admin", "a%2Fb", "a%5Cb", "a%00b"]) {
      expect(() => encodePathParam("apiId", attack)).toThrow(/Unsafe/);
    }
  });

  test("control characters and backslashes are rejected", () => {
    expect(() => fillPath("/v2/apis/{apiId}", { apiId: "a\r\nb" })).toThrow(/Unsafe/);
    expect(() => fillPath("/v2/apis/{apiId}", { apiId: "a\\b" })).toThrow(/Unsafe/);
  });

  test("traversal is rejected before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayV2Client({ fetch });

    await expect(client.getStage("..", "%2e%2e/admin")).rejects.toThrow(/Unsafe/);
    expect(calls).toHaveLength(0);
  });

  test("only own properties can supply a path parameter", () => {
    const inherited = Object.create({ apiId: "polluted" }) as Record<string, string>;
    expect(() => fillPath("/v2/apis/{apiId}", inherited)).toThrow(/Missing required/);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are stripped from parsed JSON", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"x":1},"ok":1}');
    const clean = sanitizeJson(hostile) as JsonObject;

    expect(clean.ok).toBe(1);
    expect(Object.hasOwn(clean, "__proto__")).toBe(false);
    expect(Object.hasOwn(clean, "constructor")).toBe(false);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("polluting query keys never reach the URL", () => {
    const query = JSON.parse(
      '{"__proto__":"1","constructor":"2","prototype":"3","maxResults":"5"}'
    ) as Record<string, string>;

    expect(appendQuery("/v2/apis", query)).toBe("/v2/apis?maxResults=5");
  });

  test("a hostile response body cannot pollute Object.prototype", async () => {
    const { fetch } = mockFetch(() =>
      json(JSON.parse('{"__proto__":{"polluted":true},"ApiId":"a1"}'))
    );
    const client = new ApiGatewayV2Client({ fetch });

    const res = await client.getApi("a1");

    expect(res.ApiId).toBe("a1");
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("MCP rejects polluting input keys before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayV2Client({ fetch });
    const hostile = JSON.parse('{"apiId":"a1","body":{"__proto__":{"x":1}}}') as JsonObject;

    await expect(callTool("UpdateApi", hostile, client)).rejects.toThrow(/unsafe key/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused before the request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayV2Client({ fetch });

    await expect(
      client.getApi("a1", { headers: { "X-Trace": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(/unsafe header value/);
    expect(calls).toHaveLength(0);
  });

  test("CRLF in a client-level authorization header is refused at construction", () => {
    expect(
      () => new ApiGatewayV2Client({ headers: { Authorization: "Bearer tok\r\nX-Evil: 1" } })
    ).toThrow(/unsafe header value/);
  });

  test("header names that are not HTTP tokens are refused", () => {
    expect(() => assertSafeHeaders({ "X Bad: Name": "v" })).toThrow(/unsafe header name/);
    expect(() => assertSafeHeaders({ "X-Good": "v" })).not.toThrow();
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("a 100k-deep JSON document is truncated instead of overflowing the stack", () => {
    const parsed = JSON.parse(deepJson(100_000));
    const clean = sanitizeJson(parsed) as JsonObject;

    let depth = 0;
    let cursor: unknown = clean;
    while (cursor !== null && typeof cursor === "object" && Object.hasOwn(cursor, "a")) {
      depth += 1;
      cursor = (cursor as JsonObject).a;
    }
    expect(depth).toBe(32);
  });

  test("a 100k-deep response body is handled without crashing", async () => {
    const { fetch } = mockFetch(() => new Response(deepJson(100_000), { status: 200 }));
    const client = new ApiGatewayV2Client({ fetch });

    const res = await client.getApi("a1");

    expect(typeof res).toBe("object");
  });

  test("MCP rejects deeply nested input before dispatch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApiGatewayV2Client({ fetch });
    const hostile = JSON.parse(`{"apiId":"a1","body":${deepJson(64)}}`) as JsonObject;

    await expect(callTool("UpdateApi", hostile, client)).rejects.toThrow(/excessive nesting/);
    expect(calls).toHaveLength(0);
  });

  test("every MCP schema rejects an oversized identifier quickly", () => {
    const started = Date.now();
    let rejected = 0;
    for (const tool of MCP_TOOLS) {
      const parsed = tool.inputSchema.safeParse({ apiId: "x".repeat(10_000) });
      if (!parsed.success) {
        rejected += 1;
      }
    }
    expect(rejected).toBeGreaterThan(0);
    expect(findTool("GetApi")?.inputSchema.safeParse({ apiId: "x".repeat(10_000) }).success).toBe(
      false
    );
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never echo the bearer token", async () => {
    const secret = "supersecret-token-value";
    const { fetch } = mockFetch(
      () => new Response(`{"message":"denied for Bearer ${secret}"}`, { status: 400 })
    );
    const client = new ApiGatewayV2Client({
      fetch,
      headers: { Authorization: `Bearer ${secret}` },
      maxRetries: 0,
    });

    let caught: unknown;
    try {
      await client.getApi("a1");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(ApiGatewayV2Error);
    expect((caught as ApiGatewayV2Error).message).not.toContain(secret);
    expect((caught as ApiGatewayV2Error).message).toContain("[REDACTED]");
  });

  test("redactSecrets masks every credential scheme", () => {
    const text = "Bearer abc123456 Basic dXNlcjpwYXNz Token tok_9999";
    const clean = redactSecrets(text);

    expect(clean).not.toContain("abc123456");
    expect(clean).not.toContain("dXNlcjpwYXNz");
    expect(clean).not.toContain("tok_9999");
    expect(clean.match(/\[REDACTED]/g)).toHaveLength(3);
    expect(safeErrorMessage(new Error(`failed with Cookie ${"s".repeat(20)}`))).toContain(
      "[REDACTED]"
    );
  });

  test("a token containing CRLF is refused so it cannot inject headers", async () => {
    const manager = new TokenManager({
      fetchToken: async () => ({ accessToken: "tok\r\nX-Injected: 1" }),
    });

    await expect(manager.getToken()).rejects.toThrow(/unsafe access token/);
    expect(() => assertSafeToken("")).toThrow(/empty access token/);
  });

  test("describe() never exposes the raw token", async () => {
    const manager = new TokenManager({
      fetchToken: async () => ({ accessToken: "tok-abc-123", expiresInSeconds: 3600 }),
    });
    await manager.getToken();

    expect(manager.describe()).toBe("Bearer [REDACTED]");
    expect(manager.describe()).not.toContain("tok-abc-123");
  });

  test("a concurrent refresh race performs exactly one token fetch", async () => {
    let fetches = 0;
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const manager = new TokenManager({
      fetchToken: async () => {
        fetches += 1;
        await gate;
        return { accessToken: "tok-1", expiresInSeconds: 3600 };
      },
    });

    const racers = Array.from({ length: 32 }, () => manager.getToken());
    release();
    const tokens = await Promise.all(racers);

    expect(fetches).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["tok-1"]));
  });

  test("a replayed stale token cannot force a refresh storm", async () => {
    let fetches = 0;
    const manager = new TokenManager({
      fetchToken: async () => {
        fetches += 1;
        return { accessToken: `tok-${fetches}`, expiresInSeconds: 3600 };
      },
    });
    const live = await manager.getToken();
    for (let i = 0; i < 10; i += 1) {
      manager.invalidate("stale-token");
    }

    expect(await manager.getToken()).toBe(live);
    expect(fetches).toBe(1);
  });

  test("MCP tool schemas are strict enough to reject unknown fields", () => {
    const tool = findTool("GetApi");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ apiId: "a1" }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({}).success).toBe(false);
  });
});
