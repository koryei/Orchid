import { describe, expect, test } from "bun:test";
import { SmsClient } from "../src/client";
import { findTool } from "../src/mcp";
import { createSingleFlight, redact, sanitizeJson } from "../src/security";
import { expandPath, resolveSameOrigin } from "../src/url";

interface RecordedCall {
  url: string;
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
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = "https://sms.us-east-1.amazonaws.com";
const SECRET = "AKIAIOSFODNN7EXAMPLE";

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative, encoded-slash and backslash paths", () => {
    expect(resolveSameOrigin(BASE, "/")).toBe(`${BASE}/`);
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/%2f%2fevil.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/%5C%5Cevil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\r\nHost: evil.example.com")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("file:///etc/passwd", "/")).toThrow(/foreign origin/);
  });

  test("buildUrl never leaves the configured origin", () => {
    const client = new SmsClient({ region: "eu-west-1" });
    expect(client.buildUrl("/")).toBe("https://sms.eu-west-1.amazonaws.com/");
    expect(() => client.buildUrl("//attacker.example.com")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%2e%2e%2f%2fattacker.example.com")).toThrow(/foreign origin/);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects literal, encoded and mixed traversal segments", () => {
    const template = "/apps/{appId}";
    expect(expandPath(template, { appId: "app-1" })).toBe("/apps/app-1");
    for (const attack of [
      "../etc/passwd",
      "..%2f..%2fetc%2fpasswd",
      "%2e%2e%2f%2e%2e%2f",
      "a/../../b",
      "a\\..\\b",
      "%2e%2e",
      "..",
      ".",
    ]) {
      expect(() => expandPath(template, { appId: attack })).toThrow(/Invalid path parameter/);
    }
  });

  test("rejects CRLF and control characters smuggled through a path parameter", () => {
    expect(() => expandPath("/apps/{appId}", { appId: "a\r\nX-Injected: 1" })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/apps/{appId}", { appId: "a%0d%0aX-Injected:%201" })).toThrow(
      /Invalid path parameter/
    );
    expect(() => expandPath("/apps/{appId}", { appId: "" })).toThrow(/Invalid path parameter/);
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__, constructor and prototype keys from the JSON body", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsClient({ fetch });
    const polluted = JSON.parse(
      '{"name":"demo","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted2":true}}}'
    ) as Record<string, unknown>;

    await client.createApp(polluted);

    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(Object.keys(sent)).toEqual(["name"]);
    expect(sent.polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect((Object.prototype as Record<string, unknown>).polluted2).toBeUndefined();
  });

  test("sanitizeJson keeps legitimate nested data and strips nested payloads", () => {
    const input = JSON.parse(
      '{"tags":[{"key":"env","__proto__":{"x":1},"value":"prod"}],"nested":{"constructor":{"prototype":{"y":2}}}}'
    ) as Record<string, unknown>;
    expect(sanitizeJson(input)).toEqual({ tags: [{ key: "env", value: "prod" }], nested: {} });
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in a per-request header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsClient({ fetch });

    await expect(
      client.getApp({}, { headers: { "X-Trace": "ok\r\nX-Evil: 1" } })
    ).rejects.toThrow(/Invalid value for header/);
    expect(calls).toHaveLength(0);
  });

  test("refuses Host, Content-Length and X-Amz-Target overrides", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new SmsClient({ fetch, headers: { Host: "evil.example.com" } });
    await expect(client.getApp()).rejects.toThrow(/Refusing to override/);

    const second = new SmsClient({ fetch });
    await expect(
      second.getApp({}, { headers: { "X-Amz-Target": "Other.Action" } })
    ).rejects.toThrow(/Refusing to override/);
    await expect(
      second.getApp({}, { headers: { "Content-Length": "999999" } })
    ).rejects.toThrow(/Refusing to override/);
    expect(calls).toHaveLength(0);
  });

  test("rejects CRLF smuggled through the configured auth header", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new SmsClient({ fetch, headers: { "X-Amz-Security-Token": "t\r\nX-Evil: 1" } });
    await expect(client.getApp()).rejects.toThrow(/Invalid value for header/);
  });
});

describe("redteam: ReDoS and oversized payloads in MCP schemas", () => {
  test("rejects deeply nested input before it reaches a handler", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    const tool = findTool("CreateApp");
    expect(tool?.inputSchema.safeParse({ name: "demo", serverGroups: deep }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ name: "demo" }).success).toBe(true);
  });

  test("rejects an oversized array payload", () => {
    const huge = Array.from({ length: 25_000 }, (_, index) => ({ key: `k${index}`, value: "v" }));
    const tool = findTool("CreateApp");
    expect(tool?.inputSchema.safeParse({ name: "demo", tags: huge }).success).toBe(false);
  });

  test("anchored validation stays fast on a pathological app id", () => {
    const tool = findTool("GetAppValidationOutput");
    const started = performance.now();
    const result = tool?.inputSchema.safeParse({ appId: `app-${"a".repeat(50_000)}` });
    const elapsed = performance.now() - started;
    expect(result?.success).toBe(false);
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never leaks a credential from a transport error message", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error(`upstream rejected ${SECRET} for Authorization: Bearer sk-live-abcdef123456`);
    });
    const client = new SmsClient({ fetch, maxRetries: 0 });

    let message = "";
    try {
      await client.getApp();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain(SECRET);
    expect(message).not.toContain("sk-live-abcdef123456");
    expect(message).toContain("[redacted]");
  });

  test("redact masks AWS keys, bearer tokens and session tokens", () => {
    const text = `key=${SECRET} auth=Bearer abcdefghijklmnop session_token=supersecretvalue`;
    const masked = redact(text);
    expect(masked).not.toContain(SECRET);
    expect(masked).not.toContain("abcdefghijklmnop");
    expect(masked).not.toContain("supersecretvalue");
  });

  test("concurrent refreshes share one in-flight token request", async () => {
    let refreshes = 0;
    const refresh = createSingleFlight(async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const results = await Promise.all(Array.from({ length: 10 }, () => refresh()));
    expect(refreshes).toBe(1);
    expect(new Set(results).size).toBe(1);

    await refresh();
    expect(refreshes).toBe(2);
  });

  test("a rejected refresh is not cached and the next call retries", async () => {
    let attempts = 0;
    const refresh = createSingleFlight(async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("temporary");
      }
      return "token";
    });

    await expect(refresh()).rejects.toThrow(/temporary/);
    await expect(refresh()).resolves.toBe("token");
    expect(attempts).toBe(2);
  });
});
