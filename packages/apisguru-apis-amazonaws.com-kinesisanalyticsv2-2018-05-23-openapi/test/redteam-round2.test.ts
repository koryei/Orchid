/**
 * Hostile red-team regression suite, round 1 additions.
 *
 * Every case feeds an exploit vector into the SDK transport, the URL builder,
 * the query serialiser, the MCP schema layer or the credential-refresh gate and
 * asserts that the attack is refused or neutralised.
 */
import { describe, expect, test } from "bun:test";
import {
  KinesisAnalyticsClient,
  type JsonObject,
} from "../src/client";
import { appendQuery, resolveSameOrigin } from "../src/url";
import {
  RefreshGate,
  UnsafeInputError,
  redact,
  sanitizeHeaders,
} from "../src/guard";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://kinesisanalytics.us-east-1.amazonaws.com";
const TOKEN = "eyJhbGciOiJIUzI1NiJ9.FLINKTOKENVALUE0123456789abcdefghij";

function noNetworkFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> => {
    throw new Error("network must not be reached");
  };
  return impl as unknown as typeof globalThis.fetch;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses a base URL carrying userinfo or a non-HTTP protocol", () => {
    expect(() => resolveSameOrigin("https://user:pass@evil.example.com", "/x")).toThrow();
    expect(() => resolveSameOrigin("file:///etc/passwd", "/x")).toThrow();
    const client = new KinesisAnalyticsClient({ baseUrl: "file:///tmp" });
    expect(() => client.buildUrl("/")).toThrow();
  });

  test("refuses Host, Content-Length and Transfer-Encoding header overrides", () => {
    for (const name of ["Host", "content-length", "Transfer-Encoding", "Connection"]) {
      expect(() => sanitizeHeaders({ [name]: "evil.example.com" })).toThrow(UnsafeInputError);
    }
    expect(() => sanitizeHeaders({ "X-Amz-Target": "ok" })).not.toThrow();
  });

  test("refuses a per-request Host override before any network call", async () => {
    const client = new KinesisAnalyticsClient({ fetch: noNetworkFetch() });
    await expect(
      client.describeApplication({ ApplicationName: "app" }, { headers: { Host: "evil.example.com" } })
    ).rejects.toThrow(UnsafeInputError);
  });

  test("refuses a constructor-level prototype-pollution header name", () => {
    const hostile = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => new KinesisAnalyticsClient({ headers: hostile })).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders(hostile)).toThrow(UnsafeInputError);
  });
});

describe("redteam: path traversal", () => {
  test("refuses control characters and mixed-case encoded traversal", () => {
    const client = new KinesisAnalyticsClient();
    for (const hostile of [
      "/a/\u0000b",
      "/a/%2E%2E/b",
      "/a/%2F%2E%2E/b",
      "/a/..%5c/b",
      "/a/%252E%252E/b",
      "//evil.example.com/x",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow();
    }
    expect(new URL(client.buildUrl("/apps/1/versions")).origin).toBe(BASE);
  });
});

describe("redteam: prototype pollution", () => {
  test("query serialiser refuses __proto__, constructor and prototype keys", () => {
    for (const key of ["__proto__", "constructor", "prototype"]) {
      expect(() => appendQuery("/p", JSON.parse(`{"${key}":"1"}`) as Record<string, string>))
        .toThrow(UnsafeInputError);
    }
    expect(appendQuery("/p", { ok: "1" })).toBe("/p?ok=1");
  });

  test("query serialiser refuses CRLF in keys and values", () => {
    expect(() => appendQuery("/p", { "a\r\nb": "1" })).toThrow(UnsafeInputError);
    expect(() => appendQuery("/p", { a: "1\r\nX-Evil: 1" })).toThrow(UnsafeInputError);
  });

  test("MCP handler refuses a polluted top-level input without polluting the prototype", async () => {
    const polluted = JSON.parse('{"__proto__":{"admin":true},"ApplicationName":"a"}') as JsonObject;
    await expect(
      callTool("DescribeApplication", polluted, new KinesisAnalyticsClient({ fetch: noNetworkFetch() }))
    ).rejects.toThrow();
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses DEL and other C0 control characters, not only CRLF", () => {
    expect(() => sanitizeHeaders({ "X-Test": "a\u007fb" })).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders({ "X-Test": "a\u000bb" })).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders({ "Bad Name": "v" })).toThrow(UnsafeInputError);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("MCP schema refuses an extremely deep payload quickly", () => {
    const deep = JSON.parse(`${"[".repeat(5000)}${"]".repeat(5000)}`) as unknown;
    const started = Date.now();
    const parsed = findTool("StartApplication")?.inputSchema.safeParse({
      ApplicationName: "app",
      RunConfiguration: deep,
    });
    expect(parsed?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("MCP schema rejects a hostile alternation string without catastrophic backtracking", () => {
    const hostile = `${"a".repeat(200_000)}!`;
    const started = Date.now();
    const parsed = findTool("DescribeApplication")?.inputSchema.safeParse({
      ApplicationName: hostile,
    });
    expect(parsed?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });
});

describe("redteam: credential leakage and refresh race", () => {
  test("MCP tool errors are redacted and never echo the credential", async () => {
    const leaking = (async (): Promise<Response> => {
      throw new Error(`x-amz-security-token=${TOKEN}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new KinesisAnalyticsClient({ fetch: leaking, maxRetries: 0 });

    let caught: unknown;
    try {
      await callTool("DescribeApplication", { ApplicationName: "app" }, client);
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    expect((caught as Error).message).not.toContain(TOKEN);
    expect(redact(`authorization: ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("a synchronously throwing refresh is shared once across concurrent callers", async () => {
    const gate = new RefreshGate<string>();
    let attempts = 0;
    const boom = (): Promise<string> => {
      attempts += 1;
      throw new Error("refresh exploded");
    };

    const results = await Promise.allSettled([gate.run(boom), gate.run(boom), gate.run(boom)]);
    expect(results.every((r) => r.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    await expect(gate.run(async () => "recovered")).resolves.toBe("recovered");
  });
});
