import { describe, expect, test } from "bun:test";
import { DrsApiError, DrsClient, buildRequestUrl, createClient, type JsonObject } from "../src/client";
import { SingleFlightTokenProvider, TokenError } from "../src/auth";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  MAX_JSON_NODES,
  MAX_STRING_LENGTH,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathParam,
  assertSafeRegion,
  redactSecrets,
} from "../src/guards";
import { redactUrl } from "../src/transport";

interface RecordedCall {
  url: string;
  method: string;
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
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = "https://drs.us-east-1.amazonaws.com";
const SOURCE_SERVER_ID = "s-1234567890abcdef0";
const RESOURCE_ARN = "arn:aws:drs:us-east-1:123456789012:source-server/s-1234567890abcdef0";

describe("redteam: SSRF and origin override", () => {
  test("hostile path parameters cannot rewrite the request origin", () => {
    const hostile = [
      "//evil.example.com",
      "https://evil.example.com",
      "@evil.example.com",
      "\\\\evil.example.com",
      "arn/../../evil",
    ];
    for (const value of hostile) {
      let url: URL;
      try {
        url = new URL(buildRequestUrl(BASE, "/tags/{resourceArn}", { resourceArn: value }));
      } catch (error) {
        expect((error as Error).message).toMatch(/foreign origin|unsafe path parameter/);
        continue;
      }
      expect(url.origin).toBe(BASE);
    }
  });

  test("non-http protocols, embedded credentials and foreign hosts are refused", () => {
    expect(() => buildRequestUrl("ftp://drs.us-east-1.amazonaws.com", "/ListStagingAccounts")).toThrow(
      /Unsupported protocol/
    );
    expect(() =>
      buildRequestUrl("https://user:pass@drs.us-east-1.amazonaws.com", "/ListStagingAccounts")
    ).toThrow(/credentials/);
    expect(() => buildRequestUrl(BASE, "//evil.example.com/x")).toThrow(/foreign origin/);
  });

  test("hostile region and base URL overrides are rejected before any request", () => {
    expect(() => new DrsClient({ region: "us-east-1.evil.example.com" })).toThrow(/unsafe region/);
    expect(() => new DrsClient({ region: "us-east-1@evil.example.com" })).toThrow(/unsafe region/);
    expect(assertSafeRegion("eu-west-1")).toBe("eu-west-1");
    expect(new DrsClient({ region: "eu-west-1" }).buildUrl("/")).toBe(
      "https://drs.eu-west-1.amazonaws.com/"
    );
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot and backslash traversal are rejected in path params", () => {
    for (const value of ["../../admin", "..\\..\\admin", "arn/../admin"]) {
      expect(() => assertSafePathParam("resourceArn", value)).toThrow(/unsafe path parameter/);
    }
  });

  test("percent-encoded traversal, encoded slashes and encoded NUL are rejected", () => {
    for (const value of ["%2e%2e%2fadmin", "..%2fadmin", "%2f%2e%2e", "s-1234%00"]) {
      expect(() => assertSafePathParam("resourceArn", value)).toThrow(/unsafe path parameter/);
    }
  });

  test("raw NUL and CRLF in path params are rejected", () => {
    expect(() => assertSafePathParam("resourceArn", "s-1234\u0000")).toThrow(/unsafe path parameter/);
    expect(() => assertSafePathParam("resourceArn", "s-1234\r\nHost: evil")).toThrow(
      /unsafe path parameter/
    );
  });

  test("legitimate ARNs still build a locked, encoded URL", () => {
    expect(assertSafePathParam("resourceArn", RESOURCE_ARN)).toBe(RESOURCE_ARN);
    const client = createClient();
    expect(() => client.buildUrl("/tags/{resourceArn}", { resourceArn: "../../admin" })).toThrow();
    expect(
      new URL(client.buildUrl("/tags/{resourceArn}", { resourceArn: RESOURCE_ARN })).pathname
    ).toBe(`/tags/${encodeURIComponent(RESOURCE_ARN)}`);
  });

  test("traversal in query values is blocked by control-character screening", () => {
    const client = createClient();
    expect(() =>
      client.buildUrl("/ListStagingAccounts", undefined, { nextToken: "a\r\nb" })
    ).toThrow();
    expect(() =>
      client.buildUrl("/ListStagingAccounts", undefined, { tagKeys: ["x\u0000y"] })
    ).toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in JSON bodies are rejected before the request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new DrsClient({ fetch });
    const polluted = JSON.parse(
      '{"sourceServerID":"s-1234567890abcdef0","__proto__":{"admin":true}}'
    ) as JsonObject;
    await expect(client.getLaunchConfiguration(polluted)).rejects.toThrow(/unsafe object key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("constructor.prototype payloads are rejected by the guard and by MCP records", async () => {
    const nested = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as JsonObject;
    expect(() => assertSafeJson(nested)).toThrow(/unsafe object key/);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        resourceArn: RESOURCE_ARN,
        tags: JSON.parse('{"__proto__":"x"}'),
      }).success
    ).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        resourceArn: RESOURCE_ARN,
        tags: { constructor: "x" },
      }).success
    ).toBe(false);
    await expect(
      callTool("TagResource", { resourceArn: RESOURCE_ARN, tags: nested })
    ).rejects.toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF are rejected", () => {
    expect(() => assertSafeHeader("X-Trace", "ok")).not.toThrow();
    expect(() => assertSafeHeader("X-Trace", "a\r\nSet-Cookie: stolen=1")).toThrow(/unsafe header/);
    expect(() => assertSafeHeader("Bad Name", "v")).toThrow(/unsafe header/);
    expect(() => assertSafeHeader("X-Trace", "a\u0000b")).toThrow(/unsafe header/);
    expect(
      () => new DrsClient({ headers: { Authorization: "Bearer x\r\nX-Injected: 1" } })
    ).toThrow(/unsafe header/);
  });

  test("per-call and signer headers are screened before fetch", async () => {
    const { fetch, calls } = mockFetch();
    const client = new DrsClient({ fetch });
    await expect(
      client.initializeService({ headers: { "X-Trace": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow(/unsafe header/);
    expect(calls).toHaveLength(0);

    const signing = new DrsClient({
      fetch,
      signer: () => ({ Authorization: "Bearer t\r\nX-Evil: 1" }),
    });
    await expect(signing.initializeService()).rejects.toThrow(/unsafe header/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("deeply nested payloads are rejected", () => {
    let deep: unknown = {};
    for (let i = 0; i < MAX_JSON_DEPTH + 5; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow(/deeply nested/);
  });

  test("oversized wide payloads and giant strings are rejected", () => {
    const wide: Record<string, number> = {};
    for (let i = 0; i < MAX_JSON_NODES; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertSafeJson(wide)).toThrow(/too many values/);
    expect(() => assertSafeJson({ a: "x".repeat(MAX_STRING_LENGTH + 1) })).toThrow(/string too long/);
    expect(() => assertSafeJson({ a: [1, "ok", true, null] })).not.toThrow();
  });

  test("pathological schema inputs are rejected quickly by strict bounded schemas", () => {
    const tool = findTool("ListTagsForResource");
    const started = performance.now();
    const huge = `arn:${"a".repeat(100_000)}`;
    expect(tool?.inputSchema.safeParse({ resourceArn: huge }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ resourceArn: `arn:${"\u0000".repeat(64)}` }).success).toBe(
      false
    );
    expect(performance.now() - started).toBeLessThan(500);
  });

  test("numeric and pagination fields are bounded", () => {
    const describeJobs = findTool("DescribeJobs");
    expect(describeJobs?.inputSchema.safeParse({ maxResults: 10 ** 9 }).success).toBe(false);
    expect(describeJobs?.inputSchema.safeParse({ maxResults: 1.5 }).success).toBe(false);
    expect(describeJobs?.inputSchema.safeParse({ nextToken: "t".repeat(4096) }).success).toBe(false);
  });
});

describe("redteam: auth leakage and refresh races", () => {
  test("error messages never echo the access token", async () => {
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => {
        throw new Error("token endpoint rejected access_token=super-secret-token");
      },
      now: () => 0,
    });
    let message = "";
    try {
      await provider.getToken();
    } catch (error) {
      message = (error as TokenError).message;
    }
    expect(message).toContain("Token refresh failed");
    expect(message).not.toContain("super-secret-token");
  });

  test("a token carrying CRLF is rejected instead of being sent as a header", async () => {
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => ({ accessToken: "tok\r\nX-Evil: 1", expiresInSeconds: 60 }),
      now: () => 0,
    });
    await expect(provider.getToken()).rejects.toThrow(/control characters/);
  });

  test("a refresh that resolves after invalidate cannot resurrect the stale token", async () => {
    let release: (value: { accessToken: string; expiresInSeconds: number }) => void = () => {};
    const gate = new Promise<{ accessToken: string; expiresInSeconds: number }>((resolve) => {
      release = resolve;
    });
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => {
        calls += 1;
        if (calls === 1) {
          return gate;
        }
        return { accessToken: "tok-new", expiresInSeconds: 3600 };
      },
      now: () => 0,
    });

    const stale = provider.getToken();
    provider.invalidate();
    release({ accessToken: "tok-stale", expiresInSeconds: 3600 });
    expect(await stale).toBe("tok-stale");
    expect(await provider.getToken()).toBe("tok-new");
    expect(provider.refreshes).toBe(1);
  });

  test("concurrent refreshes stay single-flight under a hostile burst", async () => {
    let calls = 0;
    const provider = new SingleFlightTokenProvider({
      fetchToken: async () => {
        calls += 1;
        await Promise.resolve();
        return { accessToken: `tok-${calls}`, expiresInSeconds: 3600 };
      },
      now: () => 0,
    });
    const tokens = await Promise.all(Array.from({ length: 50 }, () => provider.getToken()));
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
  });

  test("credential material is redacted from URLs and messages", () => {
    const redacted = redactUrl(`${BASE}/tags?token=abc123&X-Amz-Signature=sig`);
    expect(redacted).not.toContain("abc123");
    expect(redacted).not.toContain("sig");
    const message = redactSecrets(
      "failed Authorization: Bearer abc.def.ghi access_token=zzz AKIAABCDEFGHIJKLMNOP"
    );
    expect(message).not.toContain("abc.def.ghi");
    expect(message).not.toContain("zzz");
    expect(message).not.toContain("AKIAABCDEFGHIJKLMNOP");
  });

  test("API errors keep the status but never the token-bearing URL", async () => {
    const fetchImpl = (async (): Promise<Response> =>
      new Response(JSON.stringify({ message: "denied" }), {
        status: 403,
        headers: { "Content-Type": "application/json" },
      })) as unknown as typeof globalThis.fetch;
    const client = new DrsClient({ fetch: fetchImpl });
    let caught: unknown;
    try {
      await client.getLaunchConfiguration({ sourceServerID: SOURCE_SERVER_ID });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(DrsApiError);
    expect((caught as DrsApiError).message).toBe("HTTP 403 for GetLaunchConfiguration");
  });
});

describe("redteam: MCP surface integrity", () => {
  test("every tool screens its raw input before validating", async () => {
    for (const tool of MCP_TOOLS) {
      const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
      await expect(tool.handler(polluted)).rejects.toThrow(/unsafe object key/);
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("unknown tool names are redacted in the error", async () => {
    await expect(callTool("Nope access_token=leak", {})).rejects.toThrow(/Unknown MCP tool/);
    let message = "";
    try {
      await callTool("Nope access_token=leak", {});
    } catch (error) {
      message = (error as Error).message;
    }
    expect(message).not.toContain("leak");
  });
});
