import { describe, expect, test } from "bun:test";
import { MgnClient, buildRequestUrl, type JsonObject } from "../src/client";
import {
  DANGEROUS_KEYS,
  MAX_PATH_PARAM_LENGTH,
  assertBoundedInput,
  assertSafeBaseUrl,
  assertSafeHeader,
  redactSecrets,
  sanitizeHeaders,
} from "../src/security";
import { TokenManager, bearerHeader, bearerSigner, type TokenAuth } from "../src/auth";
import { callTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

/** Mock HTTP server that records every call and answers with a fixed response. */
function recordingFetch(status = 200, body = "{}"): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(body, { status });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

/** A token source whose refresh is counted, slow and optionally failing. */
function countingAuth(options: { failTimes?: number; delayMs?: number } = {}): TokenAuth & {
  refreshes: number;
} {
  const state = {
    refreshes: 0,
    failuresLeft: options.failTimes ?? 0,
    token: undefined as string | undefined,
  };
  return {
    get refreshes() {
      return state.refreshes;
    },
    token: () => state.token,
    refresh: async (): Promise<string> => {
      state.refreshes += 1;
      const issued = `token-${state.refreshes}`;
      await new Promise<void>((resolve) => {
        setTimeout(resolve, options.delayMs ?? 1);
      });
      if (state.failuresLeft > 0) {
        state.failuresLeft -= 1;
        throw new Error("refresh failed");
      }
      state.token = issued;
      return issued;
    },
  };
}

const BASE = "https://mgn.us-east-1.amazonaws.com";
const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const RESOURCE_ARN = "arn:aws:mgn:us-east-1:123456789012:source-server/s-1234567890abcdef0";

describe("red team: SSRF and origin override", () => {
  test("rejects a base URL with embedded credentials", () => {
    expect(() => assertSafeBaseUrl("https://user:pass@evil.example.com")).toThrow(/credentials/);
    expect(() => new MgnClient({ baseUrl: "https://user:pass@mgn.us-east-1.amazonaws.com" })).toThrow(
      /credentials/
    );
  });

  test("rejects non-HTTP base URL schemes that reach the filesystem", () => {
    expect(() => assertSafeBaseUrl("file:///etc/passwd")).toThrow(/Unsupported protocol/);
    expect(() => assertSafeBaseUrl("gopher://127.0.0.1:11211")).toThrow(/Unsupported protocol/);
    expect(() => new MgnClient({ baseUrl: "ftp://mgn.us-east-1.amazonaws.com" })).toThrow(
      /Unsupported protocol/
    );
  });

  test("keeps every hostile path parameter on the configured origin", () => {
    const hostile = [
      "//evil.example.com/steal",
      "https://evil.example.com",
      "http://169.254.169.254/latest/meta-data",
      "../../../../etc/passwd",
      "%2e%2e%2f%2e%2e%2fadmin",
      "..%5c..%5cwindows",
      "@evil.example.com",
      "//evil.example.com:8080/x?y=1",
    ];
    for (const value of hostile) {
      const url = new URL(buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: value }));
      expect(url.origin).toBe(BASE);
      expect(url.pathname.startsWith("/tags/")).toBe(true);
      expect(url.hostname).toBe("mgn.us-east-1.amazonaws.com");
    }
  });
});

describe("red team: path traversal", () => {
  test("percent-encodes traversal sequences so they stay inside one segment", () => {
    const url = new URL(
      buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "../../etc/passwd" })
    );
    expect(url.pathname).toBe("/tags/..%2F..%2Fetc%2Fpasswd");
    expect(url.pathname.split("/")).toHaveLength(3);
  });

  test("rejects backslash, control characters and oversized path parameters", () => {
    expect(() => buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "a\\b" })).toThrow(
      /backslash/
    );
    expect(() =>
      buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "a\r\nHost: evil" })
    ).toThrow(/control characters/);
    expect(() =>
      buildRequestUrl(BASE, "/tags/{resourceArn}", {
        resourceArn: "a".repeat(MAX_PATH_PARAM_LENGTH + 1),
      })
    ).toThrow(/exceeds/);
    expect(() => buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: "" })).toThrow(/Empty/);
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ keys in request bodies before the network", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MgnClient({ fetch });
    const hostile = JSON.parse('{"__proto__": {"polluted": true}}') as JsonObject;

    await expect(client.deleteApplication(hostile)).rejects.toThrow(/prototype-polluting/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects a nested constructor.prototype payload", () => {
    const hostile = JSON.parse('{"a": {"constructor": {"prototype": {"polluted": 1}}}}');

    expect(() => assertBoundedInput(hostile)).toThrow(/prototype-polluting/);
    expect(DANGEROUS_KEYS.has("__proto__")).toBe(true);
    expect(DANGEROUS_KEYS.has("constructor")).toBe(true);
  });

  test("rejects a polluting tag payload through the MCP tool", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MgnClient({ fetch });
    const hostile = JSON.parse('{"constructor": {"prototype": {"polluted": true}}}') as JsonObject;

    await expect(
      callTool("TagResource", { resourceArn: RESOURCE_ARN, tags: hostile }, client)
    ).rejects.toThrow(/prototype-polluting/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("red team: CRLF and header injection", () => {
  test("rejects CRLF in caller supplied headers", () => {
    expect(() => sanitizeHeaders({ "X-Evil": "a\r\nX-Injected: 1" })).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Evil", "a\nb")).toThrow(/control characters/);
    expect(() => new MgnClient({ headers: { "X-Evil": "a\r\nHost: evil.example.com" } })).toThrow(
      /control characters/
    );
  });

  test("rejects transport-owned headers and malformed names", () => {
    expect(() => sanitizeHeaders({ Host: "evil.example.com" })).toThrow(/transport-owned/);
    expect(() => sanitizeHeaders({ "Content-Length": "999" })).toThrow(/transport-owned/);
    expect(() => sanitizeHeaders({ "Bad Name": "v" })).toThrow(/Invalid header name/);
    expect(sanitizeHeaders({ "X-Ok": "v" })).toEqual({ "X-Ok": "v" });
  });

  test("rejects CRLF in a bearer token before building the header", () => {
    expect(() => bearerHeader("abc\r\nX-Injected: 1")).toThrow(/control characters/);
    expect(bearerHeader("abc")).toEqual({ Authorization: "Bearer abc" });
  });

  test("rejects a CRLF signing result instead of forwarding it", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MgnClient({
      fetch,
      maxRetries: 0,
      signer: () => ({ Authorization: "Bearer ok\r\nX-Injected: 1" }),
    });

    await expect(client.initializeService()).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });
});

describe("red team: ReDoS and payload denial of service", () => {
  test("rejects deeply nested input without recursing", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 5000; i += 1) {
      deep = { next: deep };
    }

    expect(() => assertBoundedInput(deep)).toThrow(/nesting depth/);
  });

  test("rejects oversized arrays by node count", () => {
    expect(() => assertBoundedInput(new Array(20_000).fill(1))).toThrow(/nodes/);
  });

  test("rejects an oversized string leaf", () => {
    expect(() => assertBoundedInput({ blob: "a".repeat(100_000) })).toThrow(/characters/);
  });

  test("accepts a realistic payload and rejects the hostile one in bounded time", () => {
    const startedAt = Date.now();
    expect(() => assertBoundedInput({ name: "app-1", tags: { env: "prod" } })).not.toThrow();
    expect(() => assertBoundedInput({ blob: "a".repeat(100_000) })).toThrow();
    expect(Date.now() - startedAt).toBeLessThan(2000);
  });

  test("MCP tool validation rejects deep nesting and huge strings before the network", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new MgnClient({ fetch });
    let deep: unknown = "x";
    for (let i = 0; i < 5000; i += 1) {
      deep = { next: deep };
    }

    await expect(callTool("CreateApplication", deep as JsonObject, client)).rejects.toThrow(
      /nesting depth/
    );
    await expect(
      callTool("CreateApplication", { name: "a".repeat(100_000) }, client)
    ).rejects.toThrow(/characters/);
    expect(calls).toHaveLength(0);
  });
});

describe("red team: auth leakage and refresh races", () => {
  test("redacts bearer credentials and AWS keys from text", () => {
    const text =
      "failed with Authorization: Bearer super-secret-token and AKIAIOSFODNN7EXAMPLE ?token=abc123&signature=deadbeef";
    const redacted = redactSecrets(text);
    expect(redacted).not.toContain("super-secret-token");
    expect(redacted).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(redacted).not.toContain("abc123");
    expect(redacted).not.toContain("deadbeef");
    expect(redacted).toContain("[REDACTED]");
  });

  test("transport errors never echo the bearer token that was attached", async () => {
    const failingFetch = (async (): Promise<Response> => {
      throw new Error("socket closed for Authorization: Bearer leaked-token-value");
    }) as unknown as typeof globalThis.fetch;
    const client = new MgnClient({
      fetch: failingFetch,
      maxRetries: 0,
      signer: () => ({ Authorization: "Bearer leaked-token-value" }),
    });

    let caught: unknown;
    try {
      await client.initializeService();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const message = (caught as Error).message;
    expect(message).not.toContain("leaked-token-value");
    expect(message).toContain("[REDACTED]");
  });

  test("a failed refresh is not cached and does not poison later callers", async () => {
    const auth = countingAuth({ failTimes: 1, delayMs: 1 });
    const manager = new TokenManager(auth);

    const burst = await Promise.allSettled([manager.getToken(), manager.getToken()]);
    expect(burst.every((result) => result.status === "rejected")).toBe(true);
    expect(auth.refreshes).toBe(1);
    expect(manager.pendingRefreshes).toBe(0);

    expect(await manager.getToken()).toBe("token-2");
    expect(auth.refreshes).toBe(2);
  });

  test("concurrent callers share exactly one refresh and one token", async () => {
    const auth = countingAuth({ delayMs: 5 });
    const manager = new TokenManager(auth);
    const signer = bearerSigner(manager);

    const headers = await Promise.all(
      Array.from({ length: 20 }, () =>
        signer({ method: "POST", url: `${BASE}/InitializeService`, headers: {}, body: undefined })
      )
    );

    expect(auth.refreshes).toBe(1);
    expect(new Set(headers.map((header) => header.Authorization)).size).toBe(1);
    expect(manager.pendingRefreshes).toBe(0);
  });

  test("invalidate during an in-flight refresh does not resurrect the old token", async () => {
    const auth = countingAuth({ delayMs: 5 });
    const manager = new TokenManager(auth);

    const pending = manager.getToken();
    manager.invalidate();
    const first = await pending;
    const second = await manager.getToken();

    expect(first).toBe("token-1");
    expect(second).toBe("token-2");
    expect(auth.refreshes).toBe(2);
  });

  test("the SDK signer keeps hostile tokens out of the outgoing headers", async () => {
    const { fetch, calls } = recordingFetch();
    const hostileAuth: TokenAuth = {
      token: () => "abc\r\nX-Injected: 1",
      refresh: async () => "abc\r\nX-Injected: 1",
    };
    const client = new MgnClient({ fetch, signer: bearerSigner(new TokenManager(hostileAuth)) });

    await expect(client.pauseReplication({ sourceServerID: SOURCE_SERVER_ID })).rejects.toThrow(
      /control characters/
    );
    expect(calls).toHaveLength(0);
  });
});
