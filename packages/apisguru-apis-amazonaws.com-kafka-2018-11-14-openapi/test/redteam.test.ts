import { describe, expect, test } from "bun:test";
import { KafkaApiError } from "../src/client";
import {
  REDACTED,
  UnsafeInputError,
  assertSafeHeader,
  assertSafePathValue,
  assertShallow,
  isForbiddenKey,
  redactSecrets,
  safeRecord,
} from "../src/hardening";
import { findTool } from "../src/mcp";
import { createSecureClient } from "../src/secure";
import { SecureOAuthTokenProvider, assertSafeToken } from "../src/token";

const CLUSTER = "arn:aws:kafka:us-east-1:123456789012:cluster/orders/abc";
const BASE = "https://kafka.us-east-1.amazonaws.com";
const CREATE_BODY = {
  clusterName: "orders",
  kafkaVersion: "2.8.1",
  numberOfBrokerNodes: 3,
  brokerNodeGroupInfo: { ClientSubnets: ["subnet-1"], InstanceType: "kafka.m5.large" },
};

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall) => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/** Builds hostile input without a suppression directive or an explicit cast. */
function hostile(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

describe("redteam: SSRF and origin override", () => {
  test("a hostile base URL is refused at construction", () => {
    expect(() => createSecureClient({ baseUrl: "https://evil.example.com/../@internal" })).toThrow(
      UnsafeInputError
    );
    expect(() => createSecureClient({ baseUrl: "file:///etc/passwd" })).toThrow(UnsafeInputError);
    expect(() => createSecureClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      UnsafeInputError
    );
  });

  test("a protocol-relative path never reaches another origin", () => {
    const client = createSecureClient();
    expect(() => client.buildUrl("//evil.example.com/v1/clusters")).toThrow(/Foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/v1/clusters")).toThrow();
    expect(client.buildUrl("/v1/clusters", {})).toBe(`${BASE}/v1/clusters`);
  });

  test("a query value cannot override the request origin", () => {
    const client = createSecureClient();
    const url = client.buildUrl("/v1/clusters", undefined, {
      clusterNameFilter: "@evil.example.com",
    });
    expect(new URL(url).origin).toBe(BASE);
    expect(new URL(url).searchParams.get("clusterNameFilter")).toBe("@evil.example.com");
  });
});

describe("redteam: path traversal", () => {
  test("every traversal encoding is refused", () => {
    for (const value of [
      "..",
      ".",
      "%2e%2e",
      "%2E%2E%2F",
      "..%2f..%2fadmin",
      "%252e%252e%252f",
      "a\\..\\b",
      "a/%00/b",
    ]) {
      expect(() => assertSafePathValue(value)).toThrow(UnsafeInputError);
    }
  });

  test("a legitimate ARN still passes", () => {
    expect(() => assertSafePathValue(CLUSTER)).not.toThrow();
    expect(() => assertSafePathValue("orders-cluster_1")).not.toThrow();
  });

  test("the client refuses a traversing path parameter before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createSecureClient({ fetch });

    await expect(client.describeCluster("%2e%2e%2fadmin")).rejects.toThrow(UnsafeInputError);
    await expect(client.describeCluster("..")).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("the MCP schema refuses a traversing ARN", () => {
    const tool = findTool("DescribeCluster");
    expect(tool).toBeDefined();
    expect(tool?.inputSchema.safeParse({ clusterArn: CLUSTER }).success).toBe(true);
    expect(tool?.inputSchema.safeParse({ clusterArn: "..%2f..%2fetc" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ clusterArn: "%2e%2e" }).success).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("hostile keys are recognised and dropped", () => {
    const polluted = hostile('{"__proto__":{"isAdmin":true},"constructor":{"prototype":{}},"ok":1}');
    expect(isForbiddenKey("__proto__")).toBe(true);
    expect(isForbiddenKey("constructor")).toBe(true);
    expect(isForbiddenKey("prototype")).toBe(true);
    expect(isForbiddenKey("clusterArn")).toBe(false);
    const clean = safeRecord(polluted);
    expect(Object.keys(clean)).toEqual(["ok"]);
    expect(({} as Record<string, unknown>)["isAdmin"]).toBeUndefined();
  });

  test("a polluting body is refused by the client", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createSecureClient({ fetch });
    const body = hostile(
      `{"clusterName":"orders","kafkaVersion":"2.8.1","numberOfBrokerNodes":3,` +
        `"brokerNodeGroupInfo":{"ClientSubnets":["s"],"InstanceType":"t"},` +
        `"__proto__":{"polluted":true}}`
    );

    await expect(client.createCluster(body as unknown as typeof CREATE_BODY)).rejects.toThrow(
      /Prototype-polluting key refused/
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("a polluting MCP body is refused by the Zod schema", () => {
    const tool = findTool("CreateConfiguration");
    expect(tool).toBeDefined();
    const body = hostile('{"name":"cfg","serverProperties":"a=1","__proto__":{"x":1}}');
    expect(tool?.inputSchema.safeParse({ body }).success).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ body: { name: "cfg", serverProperties: "a=1" } }).success
    ).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a header value or an invalid header name is refused", () => {
    expect(() => assertSafeHeader("Authorization", "Bearer t\r\nX-Evil: 1")).toThrow(
      UnsafeInputError
    );
    expect(() => assertSafeHeader("X-Bad\r\nInjected", "v")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Trace", "abc\u0000def")).toThrow(UnsafeInputError);
    expect(() => assertSafeHeader("X-Trace", "abc def")).not.toThrow();
  });

  test("the client refuses an injected header before the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = createSecureClient({ fetch });

    await expect(
      client.describeCluster(CLUSTER, { headers: { Authorization: "Bearer a\r\nX-Evil: 1" } })
    ).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("a token carrying CRLF is refused", () => {
    expect(() => assertSafeToken("tok\r\nX-Evil: 1")).toThrow(UnsafeInputError);
    expect(() => assertSafeToken("a".repeat(5000))).toThrow(UnsafeInputError);
    expect(assertSafeToken("tok-safe")).toBe("tok-safe");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested input is refused in linear time", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    const started = Date.now();
    expect(() => assertShallow(deep, 8)).toThrow(/nesting exceeds/);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(() => assertShallow({ a: { b: 1 } }, 8)).not.toThrow();
  });

  test("the MCP schema refuses deep nesting and oversized strings", () => {
    const tool = findTool("TagResource");
    expect(tool).toBeDefined();
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { child: deep };
    }
    expect(tool?.inputSchema.safeParse({ resourceArn: CLUSTER, body: { tags: deep } }).success).toBe(
      false
    );
    expect(
      tool?.inputSchema.safeParse({ resourceArn: CLUSTER, body: { tags: { k: "x".repeat(9000) } } })
        .success
    ).toBe(false);
    expect(
      tool?.inputSchema.safeParse({ resourceArn: CLUSTER, body: { tags: { team: "core" } } }).success
    ).toBe(true);
  });

  test("a pathological string does not blow up the path guard", () => {
    const started = Date.now();
    const evil = `${"%2e".repeat(5000)}${"/".repeat(5000)}`;
    expect(() => assertSafePathValue(evil)).toThrow(UnsafeInputError);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("a 200k-character ARN is refused by the MCP schema", () => {
    const tool = findTool("DescribeCluster");
    expect(tool?.inputSchema.safeParse({ clusterArn: "a".repeat(200_000) }).success).toBe(false);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages and bodies are redacted", async () => {
    const secret = "supersecret-token-value";
    const { fetch } = mockFetch(() =>
      json({ message: `request failed with Bearer ${secret}`, detail: "AKIAIOSFODNN7EXAMPLE" }, 403)
    );
    const client = createSecureClient({ fetch, secrets: [secret], maxRetries: 0 });

    const error = await client.describeCluster(CLUSTER).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(KafkaApiError);
    const apiError = error as KafkaApiError;
    const body = JSON.stringify(apiError.body);
    expect(apiError.message).not.toContain(secret);
    expect(body).not.toContain(secret);
    expect(body).toContain(REDACTED);
    expect(body).not.toContain("AKIAIOSFODNN7EXAMPLE");
  });

  test("redactSecrets strips bearer, AWS and JWT shapes", () => {
    const text =
      "Bearer abc.def.ghi AKIAIOSFODNN7EXAMPLE eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl";
    const out = redactSecrets(text);
    expect(out).not.toContain("AKIAIOSFODNN7EXAMPLE");
    expect(out).not.toContain("c2lnbmF0dXJl");
    expect(out).toContain(REDACTED);
  });

  test("a concurrent burst still performs exactly one refresh", async () => {
    let refreshes = 0;
    const provider = new SecureOAuthTokenProvider({
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return { accessToken: "tok-shared", expiresAt: Date.now() + 60_000 };
      },
    });

    const tokens = await Promise.all([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);

    expect(refreshes).toBe(1);
    expect(new Set(tokens)).toEqual(new Set(["tok-shared"]));
  });

  test("a hostile token lifetime is clamped", async () => {
    const now = 1_000;
    const provider = new SecureOAuthTokenProvider({
      now: () => now,
      skewMs: 0,
      maxTokenLifetimeMs: 60_000,
      refresh: async () => ({ accessToken: "tok", expiresAt: Number.MAX_SAFE_INTEGER }),
    });

    await provider.getToken();

    expect(provider.cached?.expiresAt).toBe(now + 60_000);
    expect(provider.maxLifetime).toBe(60_000);
  });

  test("a refresh failure never leaks its token into the error", async () => {
    const secret = "leaked-refresh-secret";
    const provider = new SecureOAuthTokenProvider({
      secrets: [secret],
      refresh: async () => {
        throw new Error(`refresh rejected for Bearer ${secret}`);
      },
    });

    const error = await provider.getToken().catch((e: unknown) => e);

    expect(error).toBeInstanceOf(Error);
    expect(String((error as Error).message)).not.toContain(secret);
    expect(provider.redact(`Bearer ${secret}`)).toBe(`Bearer ${REDACTED}`);
  });
});
