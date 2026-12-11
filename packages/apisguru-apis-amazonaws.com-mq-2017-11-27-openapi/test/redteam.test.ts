import { describe, expect, test } from "bun:test";
import { MqApiError, MqClient, createClient } from "../src/client";
import { appendQuery, fillPath, resolveSameOrigin } from "../src/url";
import {
  MAX_PAYLOAD_BYTES,
  RefreshMutex,
  UNSAFE_INPUT,
  assertSafeHeader,
  assertSafeSegment,
  assertSafeStructure,
  redactSecrets,
  sanitizeHeaders,
} from "../src/security";
import { findTool } from "../src/mcp";

const BASE = "https://mq.us-east-1.amazonaws.com";
const BROKER_ID = "b-1234abcd-5678-90ef-1234-567890abcdef";
const BROKER_ARN = "arn:aws:mq:us-east-1:1:broker:x";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
}

function mockFetch(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({ url, method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return new Response(JSON.stringify({ BrokerId: BROKER_ID }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function forbiddenFetch(): typeof globalThis.fetch {
  const impl = async (): Promise<Response> =>
    new Response(JSON.stringify({ __type: "ForbiddenException", message: "denied" }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  return impl as unknown as typeof globalThis.fetch;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and backslash-smuggled targets never leave the service origin", () => {
    const client = createClient();
    for (const hostile of [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "\\\\evil.example.com/steal",
      "//169.254.169.254/latest/meta-data/",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(/foreign origin/);
    }
    for (const hostile of [
      "https://evil.example.com/x",
      "@evil.example.com/x",
      "/v1/brokers?next=https://evil.example.com",
      "/v1/brokers#//evil.example.com",
    ]) {
      expect(new URL(client.buildUrl(hostile)).origin).toBe(BASE);
    }
  });

  test("a hostile base URL cannot be smuggled through a region override", () => {
    expect(() => resolveSameOrigin("https://mq.us-east-1.amazonaws.com", "//evil.test")).toThrow();
    expect(resolveSameOrigin("https://mq.eu-west-1.amazonaws.com", "/v1/brokers")).toBe(
      "https://mq.eu-west-1.amazonaws.com/v1/brokers"
    );
  });
});

describe("redteam: path traversal", () => {
  test("literal, encoded and double-encoded traversal segments are refused", () => {
    for (const hostile of [
      "../../admin",
      "..",
      "%2e%2e%2fadmin",
      "..%2fadmin",
      "%252e%252e%252fadmin",
      "a/b",
      "a\\b",
      "a\0b",
      "a\r\nInjected: 1",
    ]) {
      expect(() => assertSafeSegment(hostile)).toThrow(UNSAFE_INPUT);
      expect(() => fillPath("/v1/brokers/{broker-id}", { "broker-id": hostile })).toThrow(
        UNSAFE_INPUT
      );
    }
    expect(fillPath("/v1/brokers/{broker-id}", { "broker-id": BROKER_ID })).toBe(
      `/v1/brokers/${BROKER_ID}`
    );
    expect(fillPath("/v1/tags/{resource-arn}", { "resource-arn": BROKER_ARN })).toBe(
      `/v1/tags/${encodeURIComponent(BROKER_ARN)}`
    );
  });

  test("the client refuses a traversal path parameter before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new MqClient({ fetch });

    await expect(
      client.request("GET /v1/brokers/{broker-id}", { p: { "broker-id": "../../v1/configurations" } })
    ).rejects.toThrow(UNSAFE_INPUT);
    await expect(
      client.request("DELETE /v1/brokers/{broker-id}/users/{username}", {
        p: { "broker-id": BROKER_ID, username: "%2e%2e%2fadmin" },
      })
    ).rejects.toThrow(UNSAFE_INPUT);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluted keys in query maps are refused instead of being serialised", () => {
    const polluted = JSON.parse('{"__proto__": "x", "b": "1"}') as Record<string, string>;
    expect(() => appendQuery("/v1/brokers", polluted)).toThrow(UNSAFE_INPUT);
    const viaConstructor = JSON.parse('{"constructor": "x"}') as Record<string, string>;
    expect(() => appendQuery("/v1/brokers", viaConstructor)).toThrow(UNSAFE_INPUT);
    expect(appendQuery("/v1/brokers", { maxResults: 5 })).toBe("/v1/brokers?maxResults=5");
  });

  test("nested __proto__ payloads are refused and never mutate Object.prototype", () => {
    const payload = JSON.parse('{"a": {"__proto__": {"polluted": true}}}');
    expect(() => assertSafeStructure(payload)).toThrow(UNSAFE_INPUT);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const parsed = findTool("ListTags")?.inputSchema.safeParse(
      JSON.parse(
        '{"resourceArn": "arn:aws:mq:us-east-1:1:broker:x", "nested": {"__proto__": {"polluted": true}}}'
      )
    );
    expect(parsed?.success).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(findTool("ListTags")?.inputSchema.safeParse({ resourceArn: BROKER_ARN }).success).toBe(
      true
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header names and values carrying CRLF, NUL or separators are refused", () => {
    expect(() => sanitizeHeaders({ "X-Amz-Security-Token": "abc\r\nX-Injected: 1" })).toThrow(
      UNSAFE_INPUT
    );
    expect(() => sanitizeHeaders({ "X-Evil\r\nX-Injected": "1" })).toThrow(UNSAFE_INPUT);
    expect(() => assertSafeHeader("X-Token", "abc\nSet-Cookie: session=1")).toThrow(UNSAFE_INPUT);
    expect(() => assertSafeHeader("X-Token", "abc\0def")).toThrow(UNSAFE_INPUT);
    expect(sanitizeHeaders({ Authorization: "Bearer abc.def" })).toEqual({
      Authorization: "Bearer abc.def",
    });
  });

  test("query values carrying CRLF are refused rather than percent-encoded into the URL", () => {
    expect(() => appendQuery("/v1/brokers", { nextToken: "t1\r\nX-Injected: 1" })).toThrow(
      UNSAFE_INPUT
    );
    expect(() => appendQuery("/v1/brokers", { tagKeys: ["ok", "bad\nvalue"] })).toThrow(
      UNSAFE_INPUT
    );
  });

  test("an injected default header is refused at construction time", () => {
    const { fetch } = mockFetch();
    expect(
      () => new MqClient({ fetch, headers: { "X-Amz-Security-Token": "abc\r\nX-Injected: 1" } })
    ).toThrow(UNSAFE_INPUT);
  });

  test("an injected per-call header is refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new MqClient({ fetch });

    await expect(
      client.request("GET /v1/brokers/{broker-id}", {
        p: { "broker-id": BROKER_ID },
        headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      })
    ).rejects.toThrow(UNSAFE_INPUT);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested payloads are refused without recursion", () => {
    let nested: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 500; i += 1) {
      nested = { child: nested };
    }
    expect(() => assertSafeStructure(nested)).toThrow(UNSAFE_INPUT);
    expect(assertSafeStructure({ brokerId: BROKER_ID })).toEqual({ brokerId: BROKER_ID });
  });

  test("oversized payloads are refused by the structure guard", () => {
    const huge = "x".repeat(MAX_PAYLOAD_BYTES + 16);
    expect(() => assertSafeStructure({ data: huge })).toThrow(UNSAFE_INPUT);
  });

  test("MCP schemas reject oversized and adversarial strings in bounded time", () => {
    const tool = findTool("DescribeBroker");
    const started = performance.now();
    const oversized = tool?.inputSchema.safeParse({ brokerId: "a".repeat(1_000_000) });
    const adversarial = tool?.inputSchema.safeParse({ brokerId: "a-".repeat(50_000) + "!" });
    const elapsed = performance.now() - started;

    expect(oversized?.success).toBe(false);
    expect(adversarial?.success).toBe(false);
    expect(elapsed).toBeLessThan(250);
    expect(tool?.inputSchema.safeParse({ brokerId: BROKER_ID }).success).toBe(true);
  });
});

describe("redteam: credential leakage and OAuth refresh races", () => {
  test("API errors never echo the session token or the request body", async () => {
    const token = "SECRET-SESSION-TOKEN-1234";

    let caught: unknown;
    try {
      await new MqClient({
        fetch: forbiddenFetch(),
        headers: { "X-Amz-Security-Token": token },
      }).request("DELETE /v1/brokers/{broker-id}", { p: { "broker-id": BROKER_ID } });
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(MqApiError);
    const apiError = caught as MqApiError;
    expect(apiError.message).not.toContain(token);
    expect(JSON.stringify(apiError.body)).not.toContain(token);
  });

  test("redactSecrets strips credentials from payloads before they reach a log", () => {
    const redacted = redactSecrets({
      password: "supersecret1234",
      Authorization: "Bearer abc.def.ghi",
      nested: { sessionToken: "SECRET-SESSION-TOKEN-1234" },
      note: 'failed with {"password":"supersecret1234"}',
    }) as Record<string, unknown>;

    const text = JSON.stringify(redacted);
    expect(text).not.toContain("supersecret1234");
    expect(text).not.toContain("SECRET-SESSION-TOKEN-1234");
    expect(text).not.toContain("abc.def.ghi");
  });

  test("concurrent refreshes share one in-flight token and never mint duplicates", async () => {
    const mutex = new RefreshMutex();
    let minted = 0;

    const refresh = async (): Promise<string> => {
      minted += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${minted}`;
    };

    const results = await Promise.all([
      mutex.run(refresh),
      mutex.run(refresh),
      mutex.run(refresh),
      mutex.run(refresh),
      mutex.run(refresh),
    ]);

    expect(minted).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(mutex.count).toBe(1);
  });
});
