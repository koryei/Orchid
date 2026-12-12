import { describe, expect, test } from "bun:test";
import { GroundStationClient, type JsonObject } from "../src/client";
import { TokenProvider } from "../src/auth";
import {
  MAX_BODY_BYTES,
  assertBodySize,
  assertSafeHeader,
  structuralProblem,
} from "../src/guard";
import { appendQuery, encodePathParam, resolveSameOrigin } from "../src/url";
import { callTool, findTool } from "../src/mcp";

const BASE = "https://groundstation.us-east-1.amazonaws.com";
const CONTACT_ID = "11111111-2222-3333-4444-555555555555";
const CONFIG_ARN = "arn:aws:groundstation:us-east-1:123456789012:config/tracking/1";
const TOKEN = "secret-token-value";

function recordingFetch(): { fetch: typeof globalThis.fetch; urls: string[] } {
  const urls: string[] = [];
  const impl = async (input: string | URL | Request): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    urls.push(url);
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as typeof globalThis.fetch, urls };
}

function nested(depth: number): JsonObject {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let level = 0; level < depth; level += 1) {
    const next: Record<string, unknown> = {};
    cursor.child = next;
    cursor = next;
  }
  return root as JsonObject;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and userinfo paths cannot leave the service origin", () => {
    expect(resolveSameOrigin(BASE, "/config")).toBe(`${BASE}/config`);
    expect(() => resolveSameOrigin(BASE, "//attacker.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "https://attacker.example.com/x")).toThrow(
      /foreign origin/
    );
    expect(() => resolveSameOrigin(BASE, "/\\attacker.example.com/x")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin("https://user:pw@groundstation.us-east-1.amazonaws.com", "/x"))
      .toThrow(/credentials/);
    expect(() => resolveSameOrigin("file:///etc/passwd", "/x")).toThrow(/http or https/);
  });

  test("hostile path parameters stay percent-encoded on the configured origin", () => {
    const client = new GroundStationClient();
    const encoded = encodePathParam("//attacker.example.com/steal");
    expect(encoded).toBe("%2F%2Fattacker.example.com%2Fsteal");
    const url = new URL(client.buildUrl(`/tags/${encoded}`));
    expect(url.origin).toBe(BASE);
    expect(url.pathname).toBe("/tags/%2F%2Fattacker.example.com%2Fsteal");
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("raw, encoded and double-encoded traversal payloads are refused", () => {
    for (const payload of ["..", "../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252f"]) {
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter/);
    }
    expect(() => encodePathParam("a%00b")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a\r\nb")).toThrow(/Unsafe path parameter/);
  });

  test("the client refuses a traversing path parameter before any request is sent", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new GroundStationClient({ fetch });
    await expect(
      client.getConfig({ configId: "../../admin", configType: "tracking" })
    ).rejects.toThrow(/Unsafe path parameter/);
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON bodies carrying __proto__ or constructor.prototype are rejected", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new GroundStationClient({ fetch });
    const direct = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;
    const nestedPayload = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}') as
      Record<string, unknown>;
    await expect(client.tagResource({ resourceArn: CONFIG_ARN, tags: direct })).rejects.toThrow(
      /forbidden object key/
    );
    await expect(
      client.call({ op: "TagResource", resourceArn: CONFIG_ARN, tags: nestedPayload })
    ).rejects.toThrow(/forbidden object key/);
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query parameter names cannot pollute Object.prototype", () => {
    const hostile = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => appendQuery("/config", hostile)).toThrow(/Forbidden query parameter name/);
    const constructor = JSON.parse('{"constructor":"x"}') as Record<string, string>;
    expect(() => appendQuery("/config", constructor)).toThrow(/Forbidden query parameter name/);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CRLF, NUL or control bytes are refused", () => {
    expect(() => assertSafeHeader("X-Trace", "ok-value")).not.toThrow();
    expect(() => assertSafeHeader("X-Trace", "a\r\nX-Evil: 1")).toThrow(/Invalid header value/);
    expect(() => assertSafeHeader("X-Trace", "a\nX-Evil: 1")).toThrow(/Invalid header value/);
    expect(() => assertSafeHeader("X-Trace", "a\u0000b")).toThrow(/Invalid header value/);
    expect(() => assertSafeHeader("Bad Header", "x")).toThrow(/Invalid header name/);
  });

  test("connection-level headers such as Host cannot be overridden", () => {
    expect(() => new GroundStationClient({ headers: { Host: "attacker.example.com" } })).toThrow(
      /Reserved header name/
    );
    const client = new GroundStationClient();
    expect(() =>
      assertSafeHeader("Transfer-Encoding", "chunked")
    ).toThrow(/Reserved header name/);
    expect(client.buildUrl("/config")).toBe(`${BASE}/config`);
  });

  test("a CRLF-bearing bearer token is refused and never sent", async () => {
    const { fetch, urls } = recordingFetch();
    const provider = new TokenProvider(async () => "abc\r\nX-Evil: 1");
    const client = new GroundStationClient({ fetch, authorization: provider });
    await expect(client.listConfigs()).rejects.toThrow(/Invalid header value/);
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested and oversized MCP inputs are rejected before schema work", async () => {
    await expect(callTool("TagResource", nested(200), undefined)).rejects.toThrow(
      /nested too deeply/
    );
    const manyValues = { resourceArn: CONFIG_ARN, tags: { k: new Array(6000).fill("v") } };
    await expect(
      callTool("TagResource", manyValues as unknown as JsonObject, undefined)
    ).rejects.toThrow(/too many values/);
    const huge = { resourceArn: CONFIG_ARN, tags: { k: "a".repeat(1_000_001) } };
    await expect(callTool("TagResource", huge, undefined)).rejects.toThrow(/oversized string/);
  });

  test("bounded schemas reject pathological strings quickly", () => {
    const started = Date.now();
    const tool = findTool("ListContacts");
    const result = tool?.inputSchema.safeParse({
      startTime: "a".repeat(64),
      endTime: "b".repeat(5000),
      statusList: [],
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
    expect(structuralProblem({ k: "x".repeat(1_000_001) })).toBe("Payload contains an oversized string");
  });

  test("oversized bodies and query values are refused", () => {
    expect(() => assertBodySize("x".repeat(MAX_BODY_BYTES + 1))).toThrow(/too large/);
    expect(() => appendQuery("/config", { nextToken: "x".repeat(9000) })).toThrow(/too long/);
    expect(() => appendQuery("/config", { nextToken: "a\r\nb" })).toThrow(/control characters/);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("refresh failures never echo the token or the upstream error", async () => {
    const provider = new TokenProvider(async () => {
      throw new Error(`refresh rejected for ${TOKEN}`);
    });
    let message = "";
    try {
      await provider.getToken();
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toBe("Token refresh failed");
    expect(message).not.toContain(TOKEN);
  });

  test("concurrent callers share one refresh instead of racing", async () => {
    let calls = 0;
    const provider = new TokenProvider(async () => {
      calls += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${calls}`;
    });
    const tokens = await Promise.all([
      provider.getToken(),
      provider.getToken(),
      provider.getToken(),
    ]);
    expect(calls).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    expect(provider.refreshCount).toBe(1);
  });

  test("an in-flight refresh invalidated mid-flight is never cached", async () => {
    let release: (token: string) => void = () => undefined;
    const provider = new TokenProvider(
      () =>
        new Promise<string>((resolve) => {
          release = resolve;
        })
    );
    const pending = provider.getToken();
    provider.invalidate();
    release(TOKEN);
    expect(await pending).toBe(TOKEN);
    expect(provider.hasToken).toBe(false);
    expect(provider.refreshCount).toBe(1);
  });
});

describe("redteam: client-level containment", () => {
  test("concurrent client calls share one token refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return TOKEN;
    });
    const { fetch, urls } = recordingFetch();
    const client = new GroundStationClient({ fetch, authorization: provider });
    await Promise.all([client.listConfigs(), client.listSatellites(), client.listGroundStations()]);
    expect(refreshes).toBe(1);
    expect(urls).toHaveLength(3);
  });

  test("an MCP input with a top-level pollution key never reaches the SDK", async () => {
    const { fetch, urls } = recordingFetch();
    const client = new GroundStationClient({ fetch });
    const hostile = JSON.parse(
      `{"resourceArn":"${CONFIG_ARN}","__proto__":{"polluted":true}}`
    ) as JsonObject;
    await expect(callTool("ListTagsForResource", hostile, client)).rejects.toThrow(
      /forbidden object key/
    );
    expect(urls).toHaveLength(0);
  });
});
