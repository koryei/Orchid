import { describe, expect, test } from "bun:test";
import { EcrClient, type JsonObject } from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
import { createTokenProvider } from "../src/auth";
import {
  assertSafeHeader,
  assertSafeInput,
  redactSecrets,
  sanitizeHeaders,
  stripUnsafeKeys,
} from "../src/safety";
import { guardFetch } from "../src/transport";
import { createSecureClient } from "../src/secure";
import { callHardenedTool, findHardenedTool } from "../src/hardened";

const BASE = "https://api.ecr.us-east-1.amazonaws.com";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(payload: unknown = {}): {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "Content-Type": "application/x-amz-json-1.1" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

describe("redteam: origin override / SSRF", () => {
  test("protocol-relative, backslash and absolute paths cannot retarget the host", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.net/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.net/steal")).toThrow(/foreign origin/);
    expect(new URL(resolveSameOrigin(BASE, "/#X-Amz-Target=A.B")).origin).toBe(BASE);
    const absolute = resolveSameOrigin(BASE, "https://evil.example.net/steal");
    expect(new URL(absolute).origin).toBe(BASE);
    expect(new URL(absolute).pathname).toBe("/https://evil.example.net/steal");
  });

  test("guarded transport refuses a foreign origin and non-HTTP schemes", async () => {
    const { fetch } = recordingFetch();
    const guarded = guardFetch(fetch, BASE);
    await expect(guarded("https://evil.example.net/x")).rejects.toThrow(/foreign origin/);
    await expect(guarded("file:///etc/passwd")).rejects.toThrow(/non-HTTP protocol/);
    const ok = await guarded(`${BASE}/#X-Amz-Target=A.B`);
    expect(ok.status).toBe(200);
  });
});

describe("redteam: path traversal", () => {
  test("literal, encoded and doubled traversal segments are refused", () => {
    for (const hostile of [
      "/../admin",
      "/a/../../b",
      "/%2e%2e/admin",
      "/%2E%2E%2Fadmin",
      "/a%2fb",
      "/a%5cb",
    ]) {
      expect(() => resolveSameOrigin(BASE, hostile)).toThrow();
    }
  });

  test("control characters in a path are refused", () => {
    expect(() => resolveSameOrigin(BASE, "/a\rHost: evil.example.net")).toThrow(
      /control characters/
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("stripUnsafeKeys removes __proto__/constructor/prototype deeply", () => {
    const hostile = JSON.parse(
      '{"repositoryName":"ubuntu","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as JsonObject;
    const clean = stripUnsafeKeys(hostile);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(clean.repositoryName).toBe("ubuntu");
    const nested = clean.nested as Record<string, unknown>;
    expect(Object.keys(nested)).not.toContain("constructor");
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
  });

  test("query serialisation drops prototype keys", () => {
    const params = JSON.parse('{"__proto__":"x","nextToken":"tok"}') as Record<string, string>;
    expect(appendQuery("/#T", params)).toBe("/?nextToken=tok#T");
  });

  test("hardened MCP tool cannot be polluted through its input", async () => {
    const { fetch } = recordingFetch({ imageIds: [] });
    const client = new EcrClient({ fetch });
    const hostile = JSON.parse(
      '{"repositoryName":"ubuntu","__proto__":{"polluted":true}}'
    ) as JsonObject;
    await callHardenedTool("ListImages", hostile, client);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("header names and values with CRLF are refused", () => {
    expect(() => assertSafeHeader("X-Test", "ok\r\nX-Injected: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Bad\r\nHost", "v")).toThrow(/unsafe header name/);
    expect(() => assertSafeHeader("Host", BASE)).toThrow(/unsafe header name/);
    expect(sanitizeHeaders({ "X-Ok": "1" })).toEqual({ "X-Ok": "1" });
  });

  test("client construction rejects an injected auth header", () => {
    expect(() =>
      createSecureClient({
        fetch: recordingFetch().fetch,
        headers: { Authorization: "Bearer abc\r\nX-Evil: 1" },
      })
    ).toThrow(/control characters/);
  });

  test("guarded transport validates headers on the outgoing request", async () => {
    const guarded = guardFetch(recordingFetch().fetch, BASE);
    await expect(
      guarded(`${BASE}/`, { headers: { Host: "evil.example.net" } })
    ).rejects.toThrow(/unsafe header name/);
  });
});

describe("redteam: ReDoS / oversized payload", () => {
  test("deeply nested payloads exceed the depth budget", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeInput(deep)).toThrow(/nesting depth/);
    expect(() => stripUnsafeKeys(deep)).toThrow(/nesting depth/);
  });

  test("oversized arrays exceed the node budget", () => {
    expect(() => assertSafeInput(new Array(200_000).fill(0))).toThrow(/JSON nodes/);
  });

  test("MCP schema rejects a hostile deep payload quickly", () => {
    const tool = findHardenedTool("CreateRepository");
    expect(tool).toBeDefined();
    let deep: unknown = "leaf";
    for (let i = 0; i < 500; i += 1) {
      deep = { child: deep };
    }
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ repositoryName: "ubuntu", tags: deep });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("repository name schema refuses a catastrophic-backtracking style name", () => {
    const tool = findHardenedTool("CreateRepository");
    const hostile = `${"a-".repeat(4000)}!`;
    expect(tool?.inputSchema.safeParse({ repositoryName: hostile }).success).toBe(false);
  });
});

describe("redteam: auth leakage and refresh races", () => {
  test("redactSecrets masks bearer tokens and token fields", () => {
    const text = redactSecrets(
      'Authorization: Bearer SUPERSECRET authorizationToken: "abc123" token=xyz'
    );
    expect(text).not.toContain("SUPERSECRET");
    expect(text).not.toContain("abc123");
    expect(text).not.toContain("xyz");
    expect(text).toContain("[REDACTED]");
  });

  test("concurrent refreshes collapse into one attempt", async () => {
    let refreshes = 0;
    const provider = createTokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("a failed refresh never leaks the credential in its error", async () => {
    const provider = createTokenProvider(async () => {
      throw new Error("refresh failed for Bearer SUPERSECRET");
    });
    let caught: unknown;
    try {
      await provider.getToken();
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).not.toContain("SUPERSECRET");
    expect((caught as Error).message).toBe("Credential refresh failed");
  });

  test("invalidate drops a stale token so the next call refreshes", async () => {
    let refreshes = 0;
    const provider = createTokenProvider(async () => {
      refreshes += 1;
      return `token-${refreshes}`;
    });
    const first = await provider.getToken();
    expect(await provider.getToken()).toBe(first);
    provider.invalidate(first);
    expect(await provider.getToken()).not.toBe(first);
    expect(refreshes).toBe(2);
  });
});
