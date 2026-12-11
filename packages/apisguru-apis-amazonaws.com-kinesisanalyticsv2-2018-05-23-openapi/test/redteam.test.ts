/**
 * Hostile red-team regression suite.
 *
 * Each test feeds an exploit vector into the SDK or the MCP schema layer and
 * asserts that the attack is refused or neutralised: SSRF origin override,
 * path traversal, prototype pollution, CRLF header injection, ReDoS and
 * oversized/deep payloads, credential leakage in errors, and the concurrent
 * credential-refresh race.
 */
import { describe, expect, test } from "bun:test";
import {
  KinesisAnalyticsApiError,
  KinesisAnalyticsClient,
  SDK_ENDPOINTS,
  TARGET_PREFIX,
  createClient,
  type JsonObject,
} from "../src/client";
import {
  RefreshGate,
  UnsafeInputError,
  normalizePath,
  redact,
  safeStringify,
  sanitizeHeaders,
} from "../src/guard";
import { sanitizePath } from "../src/url";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = "https://kinesisanalytics.us-east-1.amazonaws.com";
const ARN = "arn:aws:kinesisanalytics:us-east-1:123456789012:application/sample-app";
const TOKEN = "eyJhbGciOiJIUzI1NiJ9.FLINKTOKENVALUE0123456789abcdefghij";

describe("SSRF and origin override", () => {
  test("refuses protocol-relative, absolute, backslash and userinfo paths", () => {
    const client = createClient();
    for (const hostile of [
      "//evil.example.com/#X-Amz-Target=KinesisAnalytics_20180523.ListApplications",
      "https://evil.example.com/steal",
      "/\\evil.example.com/x",
      "http:/evil.example.com/x",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow();
    }
    expect(new URL(client.buildUrl(SDK_ENDPOINTS[0].path)).origin).toBe(BASE);
  });
});

describe("path traversal", () => {
  test("refuses dot-dot, encoded dot-dot, encoded separators and backslashes", () => {
    const client = createClient();
    for (const hostile of [
      "/../../etc/passwd",
      "/applications/%2e%2e/%2e%2e/admin",
      "/a/%2f..%2fb",
      "/a/%252e%252e/b",
      "/a\\..\\b",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow();
    }
  });

  test("canonicalises benign dotted segments instead of resolving above the root", () => {
    expect(sanitizePath("/a/./b")).toBe("/a/b");
    expect(normalizePath("/a/../../b")).toBe("/b");
  });
});

describe("prototype pollution", () => {
  test("refuses __proto__ and constructor.prototype keys in a request body", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KinesisAnalyticsClient({ fetch });
    const polluted = JSON.parse('{"ApplicationName":"a","__proto__":{"admin":true}}') as JsonObject;
    await expect(client.describeApplication(polluted)).rejects.toThrow(UnsafeInputError);
    const nested = JSON.parse('{"x":{"constructor":{"prototype":{"admin":true}}}}') as JsonObject;
    await expect(client.startApplication(nested)).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("MCP schemas reject a polluted nested configuration", async () => {
    const schema = findTool("CreateApplication")?.inputSchema;
    const creation = {
      ApplicationName: "sample-app",
      RuntimeEnvironment: "FLINK-1_15",
      ServiceExecutionRole: ARN,
    };
    const polluted = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    expect(schema?.safeParse({ ...creation, ApplicationConfiguration: polluted }).success).toBe(
      false
    );
    expect(schema?.safeParse({ ...creation, ApplicationConfiguration: { k: "v" } }).success).toBe(
      true
    );
    const { fetch, calls } = mockFetch();
    const client = new KinesisAnalyticsClient({ fetch });
    await expect(
      callTool("StartApplication", {
        ApplicationName: "sample-app",
        RunConfiguration: polluted,
      }, client)
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("refuses circular payloads", () => {
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => safeStringify(cyclic)).toThrow(UnsafeInputError);
  });
});

describe("CRLF and header injection", () => {
  test("refuses constructor headers carrying CRLF or NUL", () => {
    expect(
      () =>
        new KinesisAnalyticsClient({
          headers: { "X-Amz-Security-Token": `${TOKEN}\r\nX-Evil: 1` },
        })
    ).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders({ "X-Test": "a\u0000b" })).toThrow(UnsafeInputError);
  });

  test("refuses malformed header names", () => {
    expect(() => sanitizeHeaders({ "Bad Header": "v" })).toThrow(UnsafeInputError);
    expect(() => sanitizeHeaders({ "X-Ok": "v" })).not.toThrow();
  });

  test("per-request headers are validated before any network call", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KinesisAnalyticsClient({ fetch });
    await expect(
      client.describeApplication(
        { ApplicationName: "sample-app" },
        { headers: { "X-Json": '{"a":1}\r\nContent-Length: 0' } }
      )
    ).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("ReDoS, oversized payloads and deep nesting", () => {
  test("refuses deeply nested payloads without overflowing the stack", async () => {
    const { fetch } = mockFetch();
    const client = new KinesisAnalyticsClient({ fetch });
    const deep = JSON.parse(`${"[".repeat(400)}${"]".repeat(400)}`) as JsonObject;
    await expect(client.startApplication({ RunConfiguration: deep })).rejects.toThrow(
      UnsafeInputError
    );
    expect(findTool("StartApplication")?.inputSchema.safeParse({ RunConfiguration: deep }).success)
      .toBe(false);
  });

  test("refuses payloads above the size limit", async () => {
    const { fetch, calls } = mockFetch();
    const client = new KinesisAnalyticsClient({ fetch });
    await expect(
      client.describeApplication({ ApplicationName: "a".repeat(1_100_000) })
    ).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("rejects hostile long strings promptly (no catastrophic backtracking)", () => {
    const hostile = `${"a-".repeat(50_000)}!`;
    const started = Date.now();
    const parsed = findTool("DescribeApplication")?.inputSchema.safeParse({
      ApplicationName: hostile,
    });
    expect(parsed?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("bounds arrays and strings in the MCP schemas", () => {
    const longName = findTool("DescribeApplication")?.inputSchema.safeParse({
      ApplicationName: "a".repeat(5000),
    });
    expect(longName?.success).toBe(false);
    const manyTags = findTool("TagResource")?.inputSchema.safeParse({
      ResourceARN: ARN,
      Tags: Array.from({ length: 500 }, (_unused, index) => ({ Key: `k${index}` })),
    });
    expect(manyTags?.success).toBe(false);
    expect(MCP_TOOLS.every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(true);
  });
});

describe("credential leakage and refresh race", () => {
  test("transport errors never echo the credential", async () => {
    const failing = (async (): Promise<Response> => {
      throw new Error(`connection reset while sending x-amz-security-token=${TOKEN}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new KinesisAnalyticsClient({ fetch: failing, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.describeApplication({ ApplicationName: "sample-app" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(Error);
    const message = (caught as Error).message;
    expect(message).not.toContain(TOKEN);
    expect(message).toContain("[redacted]");
    expect(redact(`Authorization: Bearer ${TOKEN}`)).not.toContain(TOKEN);
  });

  test("API errors expose the status without the request credential", async () => {
    const rejecting = (async (): Promise<Response> =>
      new Response(JSON.stringify({ __type: "InvalidArgumentException" }), {
        status: 400,
      })) as unknown as typeof globalThis.fetch;
    const client = new KinesisAnalyticsClient({
      fetch: rejecting,
      maxRetries: 0,
      headers: { "X-Amz-Security-Token": TOKEN },
    });

    let caught: unknown;
    try {
      await client.describeApplication({ ApplicationName: "sample-app" });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(KinesisAnalyticsApiError);
    expect((caught as KinesisAnalyticsApiError).status).toBe(400);
    expect((caught as KinesisAnalyticsApiError).message).toBe(
      "HTTP 400 for DescribeApplication"
    );
    expect((caught as KinesisAnalyticsApiError).message).not.toContain(TOKEN);
    expect(TARGET_PREFIX).toBe("KinesisAnalytics_20180523");
  });

  test("concurrent refresh callers collapse into a single flight", async () => {
    const gate = new RefreshGate<string>();
    let calls = 0;
    const refresh = async (): Promise<string> => {
      calls += 1;
      await Promise.resolve();
      return `token-${calls}`;
    };

    const results = await Promise.all([
      gate.run(refresh),
      gate.run(refresh),
      gate.run(refresh),
      gate.run(refresh),
      gate.run(refresh),
      gate.run(refresh),
    ]);

    expect(calls).toBe(1);
    expect(new Set(results)).toEqual(new Set(["token-1"]));
    expect(await gate.run(refresh)).toBe("token-2");
    expect(calls).toBe(2);
  });

  test("a failed refresh is shared once and then retried, never cached", async () => {
    const gate = new RefreshGate<string>();
    let attempts = 0;
    const failing = async (): Promise<string> => {
      attempts += 1;
      throw new Error("refresh denied");
    };

    await expect(Promise.all([gate.run(failing), gate.run(failing)])).rejects.toThrow(
      "refresh denied"
    );
    expect(attempts).toBe(1);
    await expect(gate.run(async () => "recovered")).resolves.toBe("recovered");
  });
});
