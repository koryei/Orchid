import { describe, expect, test } from "bun:test";
import {
  GlobalAcceleratorApiError,
  GlobalAcceleratorClient,
  MalformedResponseError,
  createClient,
} from "../src/client";
import { SingleFlightTokenSource, createAuthenticatedFetch, type AccessToken } from "../src/auth";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  MAX_PAYLOAD_BYTES,
  SecurityError,
  assertNoPrototypePollution,
  assertPayloadSize,
  assertSafeHeader,
  assertSafePath,
  assertSafePathSegment,
  redactSecrets,
  sanitizeHeaders,
} from "../src/security";
import { resolveSameOrigin } from "../src/url";
import {
  ACCELERATOR_ARN,
  BASE,
  ENDPOINT_GROUP_ARN,
  LISTENER_ARN,
  callAt,
  json,
  mockFetch,
  raw,
} from "./helpers";

function nested(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and encoded-backslash paths never leave the origin", () => {
    const client = createClient();

    expect(() => client.buildUrl("//attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%5Cattacker.example.com/steal")).toThrow(SecurityError);
    expect(() => resolveSameOrigin(BASE, "//attacker.example.com")).toThrow(/foreign origin/);
    expect(new URL(client.buildUrl("https://attacker.example.com/steal")).origin).toBe(BASE);
  });

  test("a hostile baseUrl is still locked to its own origin for every request", () => {
    const client = new GlobalAcceleratorClient({
      baseUrl: "https://globalaccelerator.us-east-1.amazonaws.com/",
    });

    const url = new URL(client.buildUrl("/#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners"));

    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("globalaccelerator.us-east-1.amazonaws.com");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are rejected", () => {
    for (const hostile of [
      "/../etc/passwd",
      "/%2e%2e/etc/passwd",
      "/%252e%252e/etc/passwd",
      "/a/..%2f..%2fb",
      "/..\\windows",
    ]) {
      expect(() => assertSafePath(hostile)).toThrow(SecurityError);
    }
    expect(assertSafePath("/#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners")).toBe(
      "/#X-Amz-Target=GlobalAccelerator_V20180706.ListListeners"
    );
  });

  test("path parameters with separators or control characters are rejected", () => {
    expect(() => assertSafePathSegment("../../secrets")).toThrow(/traversal/);
    expect(() => assertSafePathSegment("%2e%2e%2fsecrets")).toThrow(/traversal/);
    expect(() => assertSafePathSegment("a%00b")).toThrow(/Control characters/);
    expect(assertSafePathSegment("accelerator%2D1234")).toBe("accelerator-1234");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are rejected at any depth", () => {
    const hostile = JSON.parse('{"Tags":[{"__proto__":{"polluted":true}}]}') as unknown;

    expect(() => assertNoPrototypePollution(hostile)).toThrow(/Unsafe JSON key/);
    expect(() => assertNoPrototypePollution({ a: { constructor: { prototype: {} } } })).toThrow(
      /Unsafe JSON key/
    );
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
    expect(assertNoPrototypePollution({ Tags: [{ Key: "k", Value: "v" }] })).toBeUndefined();
  });

  test("the SDK refuses a polluted body before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });
    const polluted = JSON.parse(
      '{"ResourceArn":"x","Tags":[],"__proto__":{"polluted":true}}'
    ) as { ResourceArn: string; Tags: Array<{ Key: string; Value: string }> };

    await expect(client.tagResource(polluted)).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("MCP tools refuse polluted input without calling the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });
    const polluted = JSON.parse('{"AcceleratorArn":"x","constructor":{"prototype":{}}}') as Record<
      string,
      unknown
    >;

    await expect(callTool("DescribeAccelerator", polluted, client)).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF or NUL are rejected", () => {
    expect(() => assertSafeHeader("X-Custom", "ok\r\nInjected: 1")).toThrow(/CRLF|Unsafe/);
    expect(() => assertSafeHeader("X-Custom", "ok\nInjected: 1")).toThrow(/CRLF|Unsafe/);
    expect(() => assertSafeHeader("X-Custom", "ok\u0000")).toThrow(/CRLF|Unsafe/);
    expect(() => assertSafeHeader("Bad Header", "value")).toThrow(/Unsafe header name/);
    expect(() => sanitizeHeaders({ "X-Ok": "fine" })).not.toThrow();
  });

  test("the client constructor rejects injected default headers", () => {
    expect(
      () => new GlobalAcceleratorClient({ headers: { Authorization: "Bearer a\r\nX-Evil: 1" } })
    ).toThrow(SecurityError);
    expect(() => new GlobalAcceleratorClient({ headers: { "X-Bad Name": "value" } })).toThrow(
      SecurityError
    );
  });

  test("per-request headers are validated before the request goes out", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });

    await expect(
      client.deleteListener(
        { ListenerArn: LISTENER_ARN },
        { headers: { "X-Trace": "a\r\nX-Amz-Target: Evil" } }
      )
    ).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("a token carrying CRLF can never become an Authorization header", async () => {
    const source = new SingleFlightTokenSource({
      fetchToken: async () => ({ value: "abc\r\nX-Evil: 1", expiresAt: Date.now() + 60_000 }),
    });
    const { fetch, calls } = mockFetch(() => json({}));
    const authed = createAuthenticatedFetch(source, fetch);

    await expect(authed("https://x/")).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
  });

  test("a CRLF payload stays in the body and never reaches a header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });

    await callTool("AdvertiseByoipCidr", { Cidr: "192.0.2.0/24\r\nX-Evil: 1" }, client);

    const call = callAt(calls, 0);
    expect(call.headers.get("X-Amz-Target")).toBe(
      "GlobalAccelerator_V20180706.AdvertiseByoipCidr"
    );
    call.headers.forEach((value, name) => {
      expect(name).not.toContain("\r");
      expect(value).not.toContain("\r");
      expect(value).not.toContain("\n");
    });
  });
});

describe("redteam: schema denial of service", () => {
  test("oversized payloads are rejected by size before schema validation", async () => {
    const huge = "x".repeat(MAX_PAYLOAD_BYTES + 1);

    expect(() => assertPayloadSize(huge)).toThrow(/exceeds/);
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });

    await expect(callTool("AdvertiseByoipCidr", { Cidr: huge }, client)).rejects.toThrow(
      SecurityError
    );
    expect(calls).toHaveLength(0);
  });

  test("deeply nested input is rejected before it can exhaust the stack", () => {
    expect(() => assertNoPrototypePollution(nested(MAX_JSON_DEPTH + 5))).toThrow(/nesting deeper/);
    expect(() => assertNoPrototypePollution(nested(3))).not.toThrow();
  });

  test("every MCP tool rejects a deeply nested payload before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new GlobalAcceleratorClient({ fetch });
    const deeplyNested = nested(MAX_JSON_DEPTH + 5);
    const started = performance.now();

    for (const tool of MCP_TOOLS) {
      await expect(callTool(tool.name, deeplyNested, client)).rejects.toThrow(/nesting deeper/);
    }

    expect(performance.now() - started).toBeLessThan(250);
    expect(calls).toHaveLength(0);
  });

  test("a catastrophic health-check path is rejected in bounded time", () => {
    const tool = findTool("CreateEndpointGroup");
    expect(tool).toBeDefined();
    const started = performance.now();

    const result = tool?.inputSchema.safeParse({
      ListenerArn: ENDPOINT_GROUP_ARN,
      EndpointGroupRegion: "us-west-2",
      IdempotencyToken: "tok",
      HealthCheckPath: `/${"a/".repeat(50_000)}`,
    });

    expect(result?.success).toBe(false);
    expect(performance.now() - started).toBeLessThan(250);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("bearer tokens and AWS key ids are redacted from error bodies", async () => {
    const { fetch } = mockFetch(() =>
      json(
        {
          __type: "UnauthorizedException",
          message: "bad token: Bearer eyJhbGciOiJIUzI1NiJ9.payload.signature",
        },
        400
      )
    );
    const client = new GlobalAcceleratorClient({ fetch });

    let caught: unknown;
    try {
      await client.describeAccelerator({ AcceleratorArn: ACCELERATOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(GlobalAcceleratorApiError);
    const body = (caught as GlobalAcceleratorApiError).body as { message?: string };
    expect(body.message).not.toContain("eyJhbGciOiJIUzI1NiJ9");
    expect(body.message).toContain("[REDACTED]");
  });

  test("a malformed response body is redacted before it reaches the error", async () => {
    const { fetch } = mockFetch(() => raw('{"Authorization": "Bearer super-secret",'));
    const client = new GlobalAcceleratorClient({ fetch });

    let caught: unknown;
    try {
      await client.listListeners({ AcceleratorArn: ACCELERATOR_ARN });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(MalformedResponseError);
    expect((caught as MalformedResponseError).body).not.toContain("super-secret");
    expect(redactSecrets("Authorization: Bearer abc.def")).not.toContain("abc.def");
    expect(redactSecrets("Authorization: Bearer abc.def")).toContain("[REDACTED]");
    expect(redactSecrets("key AKIAIOSFODNN7EXAMPLE here")).toBe("key [REDACTED] here");
  });

  test("a concurrent 401 storm performs exactly one extra token exchange", async () => {
    let exchanges = 0;
    let now = 0;
    const source = new SingleFlightTokenSource(
      {
        fetchToken: async (): Promise<AccessToken> => {
          exchanges += 1;
          await new Promise((resolve) => setTimeout(resolve, 1));
          return { value: `token-${exchanges}`, expiresAt: now + 60_000 };
        },
      },
      { now: () => now, expirySkewMs: 0 }
    );
    const baseFetch = (async (_input: string | URL | Request, init?: RequestInit) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      if (auth === "Bearer token-1") {
        now += 60_000;
        return new Response(JSON.stringify({ __type: "ExpiredTokenException" }), { status: 401 });
      }
      return json({ ok: true });
    }) as typeof globalThis.fetch;
    const authed = createAuthenticatedFetch(source, baseFetch);

    const responses = await Promise.all(Array.from({ length: 8 }, () => authed("https://x/")));

    expect(responses.every((r) => r.status === 200)).toBe(true);
    expect(exchanges).toBe(2);
    expect(source.refreshCount).toBe(2);
  });

  test("a token exchange failure does not leak the token endpoint credentials", async () => {
    const source = new SingleFlightTokenSource({
      fetchToken: async () => {
        throw new Error("client_secret=hunter2 rejected by https://idp.example.com/token");
      },
    });

    await expect(source.getToken()).rejects.toThrow(/hunter2/);
    expect(redactSecrets("client_secret=hunter2 rejected")).toBe("client_secret=[REDACTED] rejected");
  });
});
