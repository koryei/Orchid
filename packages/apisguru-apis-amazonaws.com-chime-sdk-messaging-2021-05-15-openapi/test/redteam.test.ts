import { describe, expect, test } from "bun:test";
import { AuthFetch, redactSecrets, type TokenProvider } from "../src/auth";
import {
  ChimeMessagingClient,
  buildRequestPath,
  createClient,
  type JsonObject,
  type QueryParams,
} from "../src/client";
import {
  MAX_INPUT_STRING,
  assertBoundedInput,
  assertSafeHeader,
  assertSafePathValue,
  sanitizeJson,
} from "../src/guard";
import { findTool } from "../src/mcp";
import { dispatchTool } from "../src/secure-mcp";
import { HardenedChimeMessagingClient, sanitizeCallOptions } from "../src/secure-client";
import { resolveSameOrigin } from "../src/url";

const BASE = "https://messaging-chime.us-east-1.amazonaws.com";
const CHANNEL_ARN = "arn:aws:chime:us-east-1:123456789012:app-instance/abc/channel/xyz";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function recordingFetch(calls: Recorded[]): typeof globalThis.fetch {
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return impl as typeof globalThis.fetch;
}

const okFetch = recordingFetch([]);

function deepValue(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { nested: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, backslash and absolute origin overrides", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/https://evil.example.com/steal")).toThrow(
      /foreign origin/
    );
    expect(resolveSameOrigin(BASE, "/channels/x")).toBe(`${BASE}/channels/x`);
  });

  test("refuses encoded origin overrides such as %2f%2f and %5c", () => {
    const client = createClient();
    expect(() => client.buildUrl("/%2f%2fevil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/%5cevil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\r\nHost: evil.example.com")).toThrow(/foreign origin/);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot segments smuggled through a path parameter", () => {
    const client = createClient();
    for (const hostile of ["../../admin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "/etc/passwd"]) {
      const path = buildRequestPath("/channels/{channelArn}", { channelArn: hostile });
      expect(() => client.buildUrl(path)).toThrow(/foreign origin/);
    }
  });

  test("assertSafePathValue rejects traversal and control characters but keeps real ARNs", () => {
    expect(() => assertSafePathValue("channelArn", "..%2f..%2fadmin")).toThrow(/Unsafe path/);
    expect(() => assertSafePathValue("channelArn", "a\\b")).toThrow(/Unsafe path/);
    expect(() => assertSafePathValue("channelArn", "a\r\nb")).toThrow(/Unsafe path/);
    expect(() => assertSafePathValue("channelArn", "%zz")).toThrow(/Unsafe path/);
    expect(assertSafePathValue("channelArn", CHANNEL_ARN)).toBe(CHANNEL_ARN);
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizeJson drops __proto__, constructor and prototype at every depth", () => {
    const hostile: unknown = JSON.parse(
      '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},"deep":{"__proto__":{"polluted":true},"keep":1}}'
    );
    const clean = sanitizeJson(hostile) as JsonObject;
    const keys = Object.keys(clean);
    expect(keys).toEqual(["deep"]);
    expect(Object.keys(clean.deep as JsonObject)).toEqual(["keep"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeCallOptions strips proto keys from query and body", () => {
    const query = JSON.parse('{"__proto__":"x","max-results":5}') as QueryParams;
    const body = JSON.parse('{"Name":"general","__proto__":{"polluted":true}}') as JsonObject;
    const options = sanitizeCallOptions({ query, body });
    expect(Object.prototype.hasOwnProperty.call(options.query, "__proto__")).toBe(false);
    expect(options.query?.["max-results"]).toBe(5);
    expect(Object.prototype.hasOwnProperty.call(options.body as JsonObject, "__proto__")).toBe(
      false
    );
  });

  test("hardened client never serializes a prototype polluting body", async () => {
    const calls: Recorded[] = [];
    const client = new HardenedChimeMessagingClient({ fetch: recordingFetch(calls) });
    const body = JSON.parse(
      '{"AppInstanceArn":"' + CHANNEL_ARN + '","Name":"general","__proto__":{"polluted":true}}'
    ) as JsonObject;
    await client.createChannel(body as never);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(Object.keys(sent).sort()).toEqual(["AppInstanceArn", "Name"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP schema strips proto keys from parsed input", () => {
    const tool = findTool("DescribeChannel");
    const parsed = tool?.inputSchema.safeParse(
      JSON.parse(`{"channelArn":"${CHANNEL_ARN}","__proto__":{"polluted":true}}`)
    );
    expect(parsed?.success).toBe(true);
    const data = (parsed as { data: JsonObject }).data;
    expect(Object.prototype.hasOwnProperty.call(data, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("assertSafeHeader refuses control characters and non-token names", () => {
    expect(() => assertSafeHeader("x-amz-chime-bearer", "arn\r\nX-Evil: 1")).toThrow(/header value/);
    expect(() => assertSafeHeader("X-Evil\r\nHost", "1")).toThrow(/header name/);
    expect(() => assertSafeHeader("X-Ok", "plain-value")).not.toThrow();
  });

  test("sanitizeCallOptions refuses injected custom headers and bearer values", () => {
    expect(() => sanitizeCallOptions({ headers: { "X-Test": "a\r\nSet-Cookie: x=y" } })).toThrow(
      /header value/
    );
    expect(() => sanitizeCallOptions({ chimeBearer: "arn\nHost: evil" })).toThrow(/header value/);
  });

  test("AuthFetch refuses a token that would split a header", async () => {
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        return "tok\r\nX-Injected: 1";
      },
    };
    const auth = new AuthFetch(provider, { fetch: okFetch });
    await expect(auth.fetch(`${BASE}/channels`)).rejects.toThrow(/header value/);
  });

  test("AuthFetch refuses an invalid header name at construction", () => {
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        return "t1";
      },
    };
    expect(() => new AuthFetch(provider, { header: "Bad Header" })).toThrow(/header name/);
  });
});

describe("redteam: ReDoS, oversized and deep payloads", () => {
  test("ARN schema rejects a 100k character hostile string quickly", () => {
    const tool = findTool("DescribeChannel");
    const started = performance.now();
    const result = tool?.inputSchema.safeParse({ channelArn: `arn:${"a".repeat(100_000)}` });
    const elapsed = performance.now() - started;
    expect(result?.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("MCP schemas bound numeric and array payloads", () => {
    expect(findTool("ListChannelBans")?.inputSchema.safeParse({ channelArn: CHANNEL_ARN, "max-results": Number.MAX_SAFE_INTEGER }).success).toBe(false);
    expect(
      findTool("TagResource")?.inputSchema.safeParse({
        ResourceARN: CHANNEL_ARN,
        Tags: Array.from({ length: 5000 }, () => ({ Key: "k", Value: "v" })),
      }).success
    ).toBe(false);
  });

  test("assertBoundedInput refuses deep, wide and oversized values", () => {
    expect(() => assertBoundedInput(deepValue(50))).toThrow(/nesting depth/);
    const wide: Record<string, number> = {};
    for (let i = 0; i < 6000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertBoundedInput(wide)).toThrow(/node count/);
    expect(() => assertBoundedInput({ blob: "a".repeat(MAX_INPUT_STRING + 1) })).toThrow(
      /string length/
    );
    expect(() => assertBoundedInput({ ok: "small" })).not.toThrow();
  });

  test("dispatchTool rejects a deeply nested payload before the handler runs", async () => {
    const calls: Recorded[] = [];
    const client = new ChimeMessagingClient({ fetch: recordingFetch(calls) });
    await expect(
      dispatchTool("DescribeChannel", deepValue(50) as JsonObject, client)
    ).rejects.toThrow(/nesting depth/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redactSecrets removes known secrets and bearer sequences", () => {
    expect(redactSecrets("token abcdef1234 leaked", ["abcdef1234"])).toBe("token [redacted] leaked");
    expect(redactSecrets("sent Bearer zzzz9999", [])).toBe("sent Bearer [redacted]");
  });

  test("a failed refresh never echoes the cached token in its error", async () => {
    let calls = 0;
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        calls += 1;
        if (calls === 1) {
          return "supersecret-token";
        }
        throw new Error("refresh failed for supersecret-token");
      },
    };
    const auth = new AuthFetch(provider, { fetch: okFetch });
    expect(await auth.token()).toBe("supersecret-token");
    auth.invalidate("supersecret-token");
    let message = "";
    try {
      await auth.token();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).not.toContain("supersecret-token");
    expect(message).toContain("[redacted]");
  });

  test("concurrent callers share one failing refresh and the next call retries once", async () => {
    let attempts = 0;
    const provider: TokenProvider = {
      async getToken(): Promise<string> {
        attempts += 1;
        await Bun.sleep(5);
        if (attempts === 1) {
          throw new Error("transient");
        }
        return "recovered";
      },
    };
    const auth = new AuthFetch(provider, { fetch: okFetch });
    const settled = await Promise.allSettled([auth.token(), auth.token(), auth.token()]);
    expect(settled.every((result) => result.status === "rejected")).toBe(true);
    expect(attempts).toBe(1);
    expect(auth.cachedToken).toBeNull();
    expect(await auth.token()).toBe("recovered");
    expect(attempts).toBe(2);
  });
});
