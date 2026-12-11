import { describe, expect, test } from "bun:test";
import {
  ApplicationAutoScalingClient,
  JSON_CONTENT_TYPE,
  MAX_NESTING_DEPTH,
  assertHeaderName,
  assertSafePayload,
  assertSameOrigin,
  encodePath,
  encodeQueryValue,
  inspectValue,
  isUnsafeKey,
  redactSecrets,
  safeJsonParse,
  sanitizeHeaderValue,
  sanitizeValue,
  targetPath,
  type FetchLike,
  type JsonObject,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(handler: (url: URL) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return handler(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": JSON_CONTENT_TYPE, ...headers },
  });
}

const targetArn =
  "arn:aws:application-autoscaling:us-east-1:123456789012:scalable-target/1234abcd56ab78cd901ef1234567890ab123";

const sessionToken = "FQoGZXIvYXdzEJr//////////wEaDFakeSessionTokenValue1234567890";

/**
 * Builds a nested object literal without recursion or type escapes, so the
 * deep-nesting attack vector stays inside strict TypeScript.
 */
function deepObject(levels: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < levels; i += 1) {
    node = { child: node };
  }
  return node;
}

/** Builds a nested array literal of the requested depth. */
function deepArray(levels: number): unknown {
  let node: unknown = 1;
  for (let i = 0; i < levels; i += 1) {
    node = [node];
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("userinfo in baseUrl cannot redirect the request to another host", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationAutoScalingClient({
      fetch,
      baseUrl: "https://application-autoscaling.us-east-1.amazonaws.com@evil.example",
    });
    await expect(client.describeScalableTargets({ ServiceNamespace: "ecs" })).rejects.toThrow(
      "URL credentials are not allowed (SSRF blocked)"
    );
    expect(calls).toHaveLength(0);
  });

  test("non-http protocols and foreign origins are refused", () => {
    const httpsBase = new URL("https://application-autoscaling.us-east-1.amazonaws.com");
    expect(() => assertSameOrigin(httpsBase, new URL("file:///etc/passwd"))).toThrow(
      "Unsupported protocol"
    );
    expect(() =>
      assertSameOrigin(httpsBase, new URL("http://169.254.169.254/latest/meta-data"))
    ).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() =>
      assertSameOrigin(httpsBase, new URL("https://evil.example/#X-Amz-Target=x"))
    ).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() =>
      assertSameOrigin(
        httpsBase,
        new URL("https://user:pw@application-autoscaling.us-east-1.amazonaws.com/")
      )
    ).toThrow("URL credentials are not allowed (SSRF blocked)");
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded dot-dot, backslashes and encoded slashes are rejected", () => {
    for (const attack of [
      "/../../etc/passwd",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/..%2f..%2fetc/passwd",
      "/%252e%252e/admin",
      "/\\..\\..\\windows\\system32",
      "/#X-Amz-Target=AnyScaleFrontendService.TagResource\r\nHost: evil.example",
    ]) {
      expect(() => encodePath(attack)).toThrow();
    }
    expect(encodePath(targetPath("TagResource"))).toBe(
      "/#X-Amz-Target=AnyScaleFrontendService.TagResource"
    );
  });

  test("query parameters cannot smuggle traversal or CRLF", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationAutoScalingClient({ fetch });
    await expect(
      client.describeScalableTargets({
        ServiceNamespace: "ecs",
        NextToken: "../../admin",
      })
    ).rejects.toThrow("Path traversal sequence is not allowed in query parameter NextToken");
    await expect(
      client.describeScalableTargets({
        ServiceNamespace: "ecs",
        NextToken: "abc\r\nX-Injected: 1",
      })
    ).rejects.toThrow("Invalid CRLF sequence in query parameter NextToken");
    expect(calls).toHaveLength(0);
    expect(() => encodeQueryValue("NextToken", "%2e%2e/secret")).toThrow(
      "Path traversal sequence is not allowed in query parameter NextToken"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("safeJsonParse drops __proto__ and nested constructor.prototype payloads", () => {
    const parsed = safeJsonParse('{"__proto__":{"polluted":true},"ok":1}') as Record<string, unknown>;
    expect(Object.getPrototypeOf(parsed)).toBe(Object.prototype);
    expect(parsed.ok).toBe(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(JSON.stringify(parsed)).toBe('{"ok":1}');

    const nested = safeJsonParse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as JsonObject;
    expect(JSON.stringify(nested)).toBe('{"a":{}}');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeValue keeps primitive members but drops nested polluters", () => {
    const hostile: unknown = JSON.parse('{"constructor":"text","prototype":7,"keep":{"x":1}}');
    const clean = sanitizeValue(hostile) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["constructor", "prototype", "keep"]);
    expect(JSON.stringify(clean)).toBe('{"constructor":"text","prototype":7,"keep":{"x":1}}');
    expect(clean.keep).toEqual({ x: 1 });
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
    expect(isUnsafeKey("__proto__")).toBe(true);
    expect(isUnsafeKey("toString")).toBe(false);
  });
});

describe("redteam: prototype pollution in MCP and SDK payloads", () => {
  test("assertSafePayload rejects polluting keys before a request is sent", () => {
    const polluted: unknown = JSON.parse('{"Tags":{"__proto__":{"admin":true}}}');
    expect(() => assertSafePayload(polluted)).toThrow(
      "Payload must not contain prototype-polluting keys"
    );
    expect(inspectValue(polluted)).toEqual({ ok: false, reason: "polluted-key" });
    expect(inspectValue({ Tags: { team: "core" } })).toEqual({ ok: true });
  });

  test("MCP tool refuses a prototype-polluting input", async () => {
    const tools = createMcpTools(
      new ApplicationAutoScalingClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const tool = tools.find((entry) => entry.name === "register_scalable_target");
    if (!tool) {
      throw new Error("register_scalable_target tool missing");
    }
    const attack: unknown = JSON.parse(
      '{"ServiceNamespace":"ecs","ResourceId":"r","ScalableDimension":"d","__proto__":{"admin":true}}'
    );
    const result = await tool.handler(attack);
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CRLF, NUL or over-long content are refused", () => {
    expect(() => sanitizeHeaderValue("value\r\nX-Evil: 1")).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => sanitizeHeaderValue("value\nX-Evil: 1")).toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(() => sanitizeHeaderValue("value\u0000tail")).toThrow(
      "Invalid control character in header value"
    );
    expect(() => sanitizeHeaderValue("a".repeat(8193))).toThrow("Header value must be at most");
    expect(sanitizeHeaderValue("AWS4-HMAC-SHA256 Credential=abc")).toBe(
      "AWS4-HMAC-SHA256 Credential=abc"
    );
  });

  test("transport headers cannot be overridden by callers", async () => {
    expect(() => assertHeaderName("Host")).toThrow("managed by the SDK");
    expect(() => assertHeaderName("content-length")).toThrow("managed by the SDK");
    expect(() => assertHeaderName("X-Amz-Target\r\nHost")).toThrow("Invalid header name");
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ApplicationAutoScalingClient({
      fetch,
      headers: { "X-Amz-Security-Token": `${sessionToken}\r\nX-Injected: 1` },
    });
    await expect(
      client.deregisterScalableTarget({
        ServiceNamespace: "ecs",
        ResourceId: "service/default/web-app",
        ScalableDimension: "ecs:service:DesiredCount",
      })
    ).rejects.toThrow("Invalid CRLF sequence in header value");
    expect(calls).toHaveLength(0);
    expect(calls.some((call) => call.headers.has("X-Injected"))).toBe(false);
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("deeply nested payloads are refused without overflowing the stack", () => {
    expect(inspectValue(deepObject(MAX_NESTING_DEPTH - 1))).toEqual({ ok: true });
    expect(inspectValue(deepObject(MAX_NESTING_DEPTH))).toEqual({
      ok: false,
      reason: "too-deep",
    });
    expect(inspectValue(deepArray(MAX_NESTING_DEPTH + 5))).toEqual({
      ok: false,
      reason: "too-deep",
    });
    expect(() => assertSafePayload(deepObject(MAX_NESTING_DEPTH))).toThrow(
      `Payload nesting must be at most ${MAX_NESTING_DEPTH} levels`
    );
  });

  test("oversized payloads are refused by length and by node budget", () => {
    const wide: Record<string, number> = {};
    for (let i = 0; i < 20_100; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(inspectValue(wide)).toEqual({ ok: false, reason: "too-large" });
    expect(() => safeJsonParse(`"${"a".repeat(1_048_577)}"`)).toThrow(
      "JSON payload must be at most 1048576 characters"
    );
  });

  test("MCP Zod schemas reject oversized and over-nested inputs", async () => {
    const server = createMcpServer(
      new ApplicationAutoScalingClient({ fetch: mockFetch(() => json({})).fetch })
    );
    const huge = await server.callTool("describe_scalable_targets", {
      ServiceNamespace: "ecs",
      NextToken: "a".repeat(2_000_000),
    });
    expect(huge.isError).toBe(true);
    const nested = await server.callTool("register_scalable_target", {
      ServiceNamespace: "ecs",
      ResourceId: "r",
      ScalableDimension: "d",
      SuspendedState: deepObject(200),
    });
    expect(nested.isError).toBe(true);
  });
});

describe("redteam: auth token leakage and refresh races", () => {
  test("error messages never echo the credential that caused them", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: `The security token ${sessionToken} is expired` }, 403)
    );
    const client = new ApplicationAutoScalingClient({ fetch, maxRetries: 0 });
    const error = await client
      .listTagsForResource({ ResourceARN: targetArn })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(sessionToken);
    expect(message).toContain("[REDACTED]");
  });

  test("redactSecrets masks SigV4, bearer, JWT and key=value secrets", () => {
    const raw = [
      "Authorization: AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20240101/us-east-1/x, Signature=deadbeefcafe",
      "Authorization: Bearer abc.def.ghi",
      "X-Amz-Security-Token=FwoGZXIvYXdzExample",
      'token: "super-secret-value"',
      "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0In0.c2lnbmF0dXJl",
    ].join("\n");
    const redacted = redactSecrets(raw);
    for (const secret of [
      "deadbeefcafe",
      "abc.def.ghi",
      "FwoGZXIvYXdzExample",
      "super-secret-value",
      "c2lnbmF0dXJl",
    ]) {
      expect(redacted).not.toContain(secret);
    }
    expect(redacted).toContain("[REDACTED]");
  });

  test("concurrent calls sharing one abort signal do not leak a token or a request", async () => {
    const controller = new AbortController();
    const { fetch, calls } = mockFetch(() => json({ Tags: {} }));
    const client = new ApplicationAutoScalingClient({ fetch, maxRetries: 0 });
    const shared = { signal: controller.signal, headers: { "X-Amz-Security-Token": sessionToken } };
    const results = await Promise.all([
      client.listTagsForResource({ ResourceARN: targetArn, ...shared }),
      client.listTagsForResource({ ResourceARN: targetArn, ...shared }),
    ]);
    expect(results).toEqual([{ Tags: {} }, { Tags: {} }]);
    expect(calls).toHaveLength(2);
    expect(calls.every((call) => call.headers.get("X-Amz-Security-Token") === sessionToken)).toBe(
      true
    );
    expect(calls.some((call) => (call.body ?? "").includes(sessionToken))).toBe(false);

    controller.abort();
    await expect(
      client.listTagsForResource({ ResourceARN: targetArn, signal: controller.signal })
    ).rejects.toThrow();
  });

  test("a 429 retry does not resend the credential in the body", async () => {
    let call = 0;
    const { fetch, calls } = mockFetch(() => {
      call += 1;
      return call === 1
        ? json({ message: "slow down" }, 429, { "Retry-After": "0" })
        : json({ Tags: {} });
    });
    const client = new ApplicationAutoScalingClient({ fetch, baseDelayMs: 1, maxRetries: 2 });
    await client.listTagsForResource({
      ResourceARN: targetArn,
      headers: { "X-Amz-Security-Token": sessionToken },
    });
    expect(calls).toHaveLength(2);
    for (const recorded of calls) {
      expect(recorded.body ?? "").not.toContain(sessionToken);
      expect(recorded.url).not.toContain(sessionToken);
    }
  });
});
