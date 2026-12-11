/**
 * Hostile red-team exploit regression suite.
 *
 * Covers SSRF / origin override, path traversal (raw, encoded and double
 * encoded), prototype pollution, CRLF / header injection, ReDoS / oversized /
 * deeply nested payloads and auth token leakage with concurrent refresh races.
 */
import { describe, expect, test } from "bun:test";
import {
  CodeGuruProfilerApiError,
  CodeGuruProfilerClient,
  redactSecrets,
} from "../src/client";
import {
  appendQuery,
  assertSafeHeader,
  encodePathParam,
  fillPath,
  normalizeBaseUrl,
  resolveSameOrigin,
  type QueryParams,
} from "../src/url";
import { MCP_TOOLS, callTool, exceedsDepth, findTool, reservedKeysOf } from "../src/mcp";

const BASE = "https://codeguru-profiler.us-east-1.amazonaws.com";
const GROUP = "my-profiling-group";
const CHANNEL_ID = "11111111-2222-3333-4444-555555555555";
const SECRET_TOKEN = "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20200601/us-east-1/x";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function recordingFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

/** Parses JSON so hostile keys stay real own properties (a literal would set the prototype). */
function hostile(json: string): unknown {
  return JSON.parse(json) as unknown;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects protocol-relative, backslash and credential-bearing targets", () => {
    const client = new CodeGuruProfilerClient();
    expect(() => client.buildUrl("//169.254.169.254/latest/meta-data")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("\\\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => new CodeGuruProfilerClient({ baseUrl: "file:///etc/passwd" })).toThrow(/scheme/);
    expect(() => new CodeGuruProfilerClient({ baseUrl: "https://user:pw@evil.example.com" })).toThrow(
      /credentials/
    );
    expect(new URL(client.buildUrl("http://metadata.google.internal")).origin).toBe(BASE);
    expect(client.buildUrl("/profilingGroups").startsWith(BASE)).toBe(true);
  });

  test("path parameters cannot escape the locked origin", async () => {
    const client = new CodeGuruProfilerClient();
    await expect(client.describeProfilingGroup("..%2F..%2Fadmin")).rejects.toThrow(/Unsafe path/);
    await expect(client.describeProfilingGroup("%252e%252e%252fadmin")).rejects.toThrow(
      /Unsafe path/
    );
    await expect(client.describeProfilingGroup("http://evil.example.com")).rejects.toThrow(
      /Unsafe path/
    );
  });

  test("every endpoint URL keeps the service origin even with hostile query values", () => {
    const client = new CodeGuruProfilerClient();
    for (const tool of MCP_TOOLS) {
      const params: Record<string, string> = {};
      for (const match of tool.path.matchAll(/\{([^}]+)\}/g)) {
        params[match[1] ?? ""] = "abc-123";
      }
      const url = new URL(
        client.buildUrl(tool.path, params, { nextToken: "https://evil.example.com/x" })
      );
      expect(url.origin).toBe(BASE);
      expect(url.hash).toBe("");
    }
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, percent-encoded and double-encoded traversal", () => {
    for (const payload of [
      "../../etc/passwd",
      "..%2f..%2fetc%2fpasswd",
      "..%5c..%5cwindows",
      "%2e%2e/%2e%2e/secret",
      "%252e%252e%252fsecret",
      "a/b",
      "a\\b",
    ]) {
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter/);
    }
    expect(() => fillPath("/tags/{resourceArn}", { resourceArn: "../key" })).toThrow(
      /Unsafe path parameter/
    );
    expect(encodePathParam("arn:aws:codeguru-profiler:us-east-1:1:profilingGroup:g")).toBe(
      encodeURIComponent("arn:aws:codeguru-profiler:us-east-1:1:profilingGroup:g")
    );
  });

  test("rejects control characters and empty path parameters", () => {
    expect(() => encodePathParam("")).toThrow(/Empty path parameter/);
    expect(() => encodePathParam("g\u0000roup")).toThrow(/control characters/);
    expect(() => encodePathParam("g\r\nX: 1")).toThrow(/CRLF/);
  });
});

describe("redteam: prototype pollution", () => {
  test("record schemas reject __proto__, constructor and prototype keys", () => {
    const tagTool = findTool("TagResource");
    expect(
      tagTool?.inputSchema.safeParse(hostile('{"resourceArn":"arn","tags":{"__proto__":"x"}}'))
        .success
    ).toBe(false);
    expect(
      tagTool?.inputSchema.safeParse(hostile('{"resourceArn":"arn","tags":{"constructor":"x"}}'))
        .success
    ).toBe(false);
    expect(
      tagTool?.inputSchema.safeParse(hostile('{"resourceArn":"arn","tags":{"prototype":"x"}}'))
        .success
    ).toBe(false);
    expect(
      tagTool?.inputSchema.safeParse({ resourceArn: "arn", tags: { Stage: "prod" } }).success
    ).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("metadata records and helpers reject reserved keys", () => {
    const configure = findTool("ConfigureAgent");
    expect(
      configure?.inputSchema.safeParse(
        hostile(`{"profilingGroupName":"${GROUP}","metadata":{"__proto__":{"isAdmin":true}}}`)
      ).success
    ).toBe(false);
    expect(reservedKeysOf(hostile('{"__proto__":1,"safe":2}') as Record<string, unknown>)).toEqual([
      "__proto__",
    ]);
    expect(
      reservedKeysOf(hostile('{"prototype":1,"constructor":2}') as Record<string, unknown>)
    ).toEqual(["prototype", "constructor"]);
  });

  test("query serialisation refuses reserved parameter names", () => {
    expect(() =>
      appendQuery("/profilingGroups", hostile('{"__proto__":"x"}') as QueryParams)
    ).toThrow(/reserved/);
    expect(() => appendQuery("/profilingGroups", { nextToken: "a\nb" })).toThrow(/control/);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values reject CRLF and control bytes", () => {
    expect(() => assertSafeHeader("X-Test", "ok")).not.toThrow();
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(/control/);
    expect(() => assertSafeHeader("Bad Header", "x")).toThrow(/Invalid header name/);
    expect(() => new CodeGuruProfilerClient({ headers: { "X-A": "1\r\nX-B: 2" } })).toThrow(/CRLF/);
  });

  test("per-call headers and auth headers are validated before the request", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new CodeGuruProfilerClient({ fetch });
    await expect(
      client.listProfilingGroups({}, { headers: { "X-Evil": "v\r\nX-Injected: 1" } })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);

    const hostileAuth = new CodeGuruProfilerClient({
      fetch,
      getAuthHeader: () => "Bearer abc\r\nX-Injected: 1",
    });
    await expect(hostileAuth.listProfilingGroups()).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });

  test("Accept overrides with CRLF are refused", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new CodeGuruProfilerClient({ fetch });
    await expect(
      client.getProfile(GROUP, { accept: "application/json\r\nX-Injected: 1" })
    ).rejects.toThrow(/CRLF/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("huge strings are rejected quickly by bounded schemas", () => {
    const huge = "a".repeat(5_000_000);
    const started = Date.now();
    expect(
      findTool("DescribeProfilingGroup")?.inputSchema.safeParse({ profilingGroupName: huge }).success
    ).toBe(false);
    expect(
      findTool("PostAgentProfile")?.inputSchema.safeParse({
        profilingGroupName: GROUP,
        agentProfile: huge,
      }).success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("deeply nested payloads are rejected by strict object schemas", () => {
    let nested: Record<string, unknown> = { evil: true };
    for (let i = 0; i < 200; i += 1) {
      nested = { nested };
    }
    expect(
      findTool("DescribeProfilingGroup")?.inputSchema.safeParse({
        profilingGroupName: GROUP,
        extra: nested,
      }).success
    ).toBe(false);
    expect(exceedsDepth(nested, 8)).toBe(true);
    expect(exceedsDepth({ a: { b: 1 } }, 8)).toBe(false);
  });

  test("uuid and pagination regexes reject adversarial repetition linearly", () => {
    const started = Date.now();
    expect(
      findTool("RemoveNotificationChannel")?.inputSchema.safeParse({
        profilingGroupName: GROUP,
        channelId: `${"a".repeat(60)}-`,
      }).success
    ).toBe(false);
    expect(
      findTool("ListProfilingGroups")?.inputSchema.safeParse({ nextToken: `${"a".repeat(60)}!` })
        .success
    ).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("non-finite numbers are rejected", () => {
    expect(
      findTool("ListProfilingGroups")?.inputSchema.safeParse({ maxResults: Number.POSITIVE_INFINITY })
        .success
    ).toBe(false);
    expect(
      findTool("ListProfilingGroups")?.inputSchema.safeParse({ maxResults: Number.NaN }).success
    ).toBe(false);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("redactSecrets removes sigv4, bearer and header credentials", () => {
    const redacted = redactSecrets(
      "AWS4-HMAC-SHA256 Credential=AKIA/20200601/x Authorization: Bearer abc.def X-Amz-Security-Token: tok"
    );
    expect(redacted).not.toContain("AKIA");
    expect(redacted).not.toContain("abc.def");
    expect(redacted).not.toContain("tok");
    expect(redacted).toContain("[redacted]");
  });

  test("error bodies never expose the token echoed by the server", async () => {
    const echoingFetch = (async () =>
      new Response(`Authorization: ${SECRET_TOKEN}`, {
        status: 403,
      })) as unknown as typeof globalThis.fetch;
    const client = new CodeGuruProfilerClient({
      fetch: echoingFetch,
      maxRetries: 0,
      getAuthHeader: () => SECRET_TOKEN,
    });
    let caught: unknown;
    try {
      await client.getPolicy(GROUP);
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(CodeGuruProfilerApiError);
    const apiError = caught as CodeGuruProfilerApiError;
    expect(String(apiError.message)).not.toContain("AKIA");
    expect(String(apiError.body)).not.toContain("AKIA");
    expect(String(apiError.body)).toContain("[redacted]");
  });

  test("concurrent calls share a single auth refresh (no token race)", async () => {
    const { fetch, calls } = recordingFetch();
    let refreshes = 0;
    let token = "token-0";
    const client = new CodeGuruProfilerClient({
      fetch,
      getAuthHeader: async () => {
        refreshes += 1;
        const current = token;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = `token-${refreshes}`;
        return current;
      },
    });

    await Promise.all([
      client.listProfilingGroups(),
      client.listProfilingGroups(),
      client.listProfilingGroups(),
      client.listProfilingGroups(),
    ]);

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("token-0");
    }
  });

  test("a failed refresh does not poison later requests", async () => {
    const { fetch, calls } = recordingFetch();
    let attempt = 0;
    const client = new CodeGuruProfilerClient({
      fetch,
      maxRetries: 0,
      getAuthHeader: () => {
        attempt += 1;
        if (attempt === 1) {
          throw new Error("refresh failed");
        }
        return "token-ok";
      },
    });

    await expect(client.listProfilingGroups()).rejects.toThrow(/refresh failed/);
    await client.listProfilingGroups();
    expect(calls).toHaveLength(1);
    expect(calls[0]?.headers.get("Authorization")).toBe("token-ok");
  });

  test("tool handlers reject hostile input before any network call", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new CodeGuruProfilerClient({ fetch });
    await expect(
      callTool("RemoveNotificationChannel", { profilingGroupName: GROUP, channelId: "../etc" }, client)
    ).rejects.toThrow();
    await expect(
      callTool(
        "TagResource",
        hostile('{"resourceArn":"arn","tags":{"__proto__":"x"}}') as Record<string, never>,
        client
      )
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  test("normalizeBaseUrl keeps a clean origin and rejects control characters", () => {
    expect(normalizeBaseUrl(`${BASE}/`)).toBe(BASE);
    expect(() => resolveSameOrigin(BASE, "/profilingGroups\r\nX: 1")).toThrow(/control/);
  });

  test("channel ids stay intact on the wire", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new CodeGuruProfilerClient({ fetch });
    await client.removeNotificationChannel(GROUP, CHANNEL_ID);
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/profilingGroups/${GROUP}/notificationConfiguration/${CHANNEL_ID}`
    );
  });
});
