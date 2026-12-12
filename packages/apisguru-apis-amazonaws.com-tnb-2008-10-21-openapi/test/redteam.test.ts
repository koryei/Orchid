/**
 * Red-team regression suite: every test tries an attack and proves the SDK or
 * the MCP layer refuses or neutralises it.
 *
 * Hostile values are built with `JSON.parse` or a cast through `unknown`, so
 * the suite never needs a type-suppression comment.
 */
import { describe, expect, test } from "bun:test";
import {
  TnbClient,
  appendQuery,
  createClient,
  fillPath,
  redactToken,
  resolveSameOrigin,
} from "../src/index";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { SECURE_TOOLS, callSecureTool } from "../src/mcp-head";
import { assertSafeHeader, assertSafeJson, redactSecrets } from "../src/safety";
import { MAX_MCP_INPUT_CHARS, assertSafeMcpInput } from "../src/limits";

const BASE = "https://tnb.us-east-1.amazonaws.com";
const FP = "fp-0123456789abcdef0";
const NP = "np-0123456789abcdef0";
const NO = "no-0123456789abcdef0";
const ARN = `arn:aws:tnb:us-east-1:123456789012:function-package/${FP}`;

interface Recorded {
  urls: string[];
  headers: Headers[];
}

/** Records every request the client makes and answers with an empty JSON body. */
function recorder(): Recorded & { fetch: typeof globalThis.fetch } {
  const urls: string[] = [];
  const headers: Headers[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    urls.push(
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url
    );
    headers.push(new Headers(init?.headers));
    return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, urls, headers };
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative, absolute and backslash paths", () => {
    expect(() => resolveSameOrigin(BASE, "//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "https://evil.example.com/steal")).toThrow(
      /foreign origin/
    );
    expect(() => resolveSameOrigin(BASE, "/sol/..\\..\\evil")).toThrow(/foreign origin/);
  });

  test("keeps a legitimate path on the configured origin", () => {
    expect(resolveSameOrigin(BASE, "/sol/nslcm/v1/ns_instances")).toBe(
      `${BASE}/sol/nslcm/v1/ns_instances`
    );
    expect(createClient().buildUrl("/tags/x?y=1")).toBe(`${BASE}/tags/x?y=1`);
  });
});

describe("redteam: path traversal", () => {
  test("refuses plain, encoded and double-encoded dot segments", () => {
    expect(() => resolveSameOrigin(BASE, "/sol/../admin")).toThrow(/traversal/);
    expect(() => resolveSameOrigin(BASE, "/sol/%2e%2e/admin")).toThrow(/traversal/);
    expect(() => resolveSameOrigin(BASE, "/sol/%2e%2e%2f%2e%2e/admin")).toThrow(/traversal/);
  });

  test("refuses encoded slashes and encoded backslashes that smuggle a segment", () => {
    expect(() => resolveSameOrigin(BASE, "/sol/x/..%2F..%2Fadmin")).toThrow(/traversal/);
    expect(() => resolveSameOrigin(BASE, "/sol/x/%2e%2e%5cadmin")).toThrow();
  });

  test("fillPath encodes traversal values instead of emitting them", () => {
    expect(fillPath("/tags/{resourceArn}", { resourceArn: ARN })).toBe(
      `/tags/${encodeURIComponent(ARN)}`
    );
    expect(fillPath("/x/{id}", { id: "../../etc/passwd" })).toBe("/x/..%2F..%2Fetc%2Fpasswd");
    expect(() => fillPath("/x/{id}", { id: ".." })).toThrow(/traversal/);
    expect(() => fillPath("/x/{id}", { id: "/etc/passwd\n" })).toThrow(/control characters/);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__, constructor and prototype keys in JSON bodies", () => {
    const proto = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    expect(() => assertSafeJson(proto)).toThrow(/unsafe object key/);
    const ctor = JSON.parse('{"constructor":{"prototype":{"admin":true}}}') as Record<
      string,
      unknown
    >;
    expect(() => assertSafeJson(ctor)).toThrow(/unsafe object key/);
    const nested = JSON.parse('{"tags":{"a":{"__proto__":{"x":1}}}}') as Record<string, unknown>;
    expect(() => assertSafeJson(nested)).toThrow(/unsafe object key/);
  });

  test("refuses polluting keys in query parameters", () => {
    const params = JSON.parse('{"__proto__":"1"}') as Record<string, string>;
    expect(() => appendQuery("/p", params)).toThrow(/unsafe object key/);
    expect(Object.prototype.hasOwnProperty.call({}, "admin")).toBe(false);
    expect(appendQuery("/p", { a: "1" })).toBe("/p?a=1");
  });

  test("guarded MCP dispatch refuses a polluting tag map before the schema", async () => {
    const { fetch, urls } = recorder();
    const client = new TnbClient({ fetch });
    const input = JSON.parse(
      `{"resourceArn":"${ARN}","tags":{"__proto__":{"polluted":true}}}`
    ) as Record<string, unknown>;
    await expect(callSecureTool("TagResource", input, client)).rejects.toThrow(
      /unsafe object key/
    );
    expect(urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF, NUL and oversized header values", () => {
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Evil: 1")).toThrow(/unsafe header value/);
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow(/unsafe header value/);
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(/unsafe header value/);
    expect(() => assertSafeHeader("Bad Name", "ok")).toThrow(/unsafe header name/);
    expect(() => assertSafeHeader("X-Test", "a".repeat(9000))).toThrow(/oversized header value/);
    expect(() => assertSafeHeader("X-Test", "safe")).not.toThrow();
  });

  test("refuses a CRLF bearer token at construction time", () => {
    expect(() => new TnbClient({ accessToken: "abc\r\nX-Injected: 1" })).toThrow(
      /unsafe header value/
    );
  });

  test("refuses injected default headers", () => {
    expect(() => new TnbClient({ headers: { "X-Ok": "fine\r\nHost: evil" } })).toThrow(
      /unsafe header value/
    );
  });

  test("refuses an injected query value", () => {
    expect(() => appendQuery("/tags", { tagKeys: "a\r\nX-Evil: 1" })).toThrow(/control characters/);
  });

  test("never sends an injected header on the wire", async () => {
    const { fetch, headers, urls } = recorder();
    expect(() => new TnbClient({ fetch, headers: { "X-Test": "v\r\nX-Evil: 1" } })).toThrow(
      /unsafe header value/
    );
    const clean = new TnbClient({ fetch, headers: { "X-Trace": "ok" } });
    await clean.listTagsForResource({ resourceArn: ARN });
    expect(urls).toHaveLength(1);
    expect(headers[0]?.get("X-Trace")).toBe("ok");
    expect(headers[0]?.get("X-Evil")).toBeNull();
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("refuses deeply nested MCP input in linear time", () => {
    let deep = "1";
    for (let i = 0; i < 500; i += 1) {
      deep = `{"a":${deep}}`;
    }
    const parsed = JSON.parse(deep) as unknown;
    const started = Date.now();
    expect(() => assertSafeMcpInput(parsed)).toThrow(/exceeds depth/);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("refuses huge and non-serializable MCP input", () => {
    expect(() => assertSafeMcpInput({ blob: "x".repeat(MAX_MCP_INPUT_CHARS + 1) })).toThrow(
      /exceeds/
    );
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeMcpInput(cyclic)).toThrow(/not serializable/);
  });

  test("accepts a normal MCP input unchanged", () => {
    const input = { vnfPkgId: FP };
    expect(assertSafeMcpInput(input)).toBe(input);
  });

  test("a hostile id is rejected by the Zod schema without a network call", async () => {
    const { fetch, urls } = recorder();
    const client = new TnbClient({ fetch });
    const evil = "fp-0123456789abcdef0/../../admin";
    await expect(callTool("GetSolFunctionPackage", { vnfPkgId: evil }, client)).rejects.toThrow();
    expect(urls).toHaveLength(0);
    expect(findTool("GetSolFunctionPackage")?.inputSchema.safeParse({ vnfPkgId: evil }).success).toBe(
      false
    );
  });

  test("oversized request bodies are refused before the network", async () => {
    const { fetch, urls } = recorder();
    const client = new TnbClient({ fetch, maxPayloadBytes: 32 });
    await expect(
      client.putSolFunctionPackageContent({ vnfPkgId: FP, file: "A".repeat(200) })
    ).rejects.toThrow(/oversized request body/);
    expect(urls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer tokens, AWS key ids and long opaque tokens", () => {
    const secret = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.signaturepart";
    expect(redactToken(`Authorization: Bearer ${secret}`)).not.toContain(secret);
    expect(redactToken("key AKIAIOSFODNN7EXAMPLE leaked")).not.toContain("AKIAIOSFODNN7EXAMPLE");
    const opaque = "a".repeat(48);
    expect(redactToken(`token=${opaque}`)).not.toContain(opaque);
    expect(redactSecrets(`boom ${secret} boom`, [secret])).toBe("boom [redacted] boom");
  });

  test("a transport failure never puts the token in its message", async () => {
    const token = "supersecret-token-value-1234567890";
    const failing = (async (): Promise<Response> => {
      throw new Error(`connect failed with Authorization: Bearer ${token}`);
    }) as unknown as typeof globalThis.fetch;
    const client = new TnbClient({ fetch: failing, accessToken: token, maxRetries: 0 });
    let message = "";
    try {
      await client.getSolFunctionPackage({ vnfPkgId: FP });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain(token);
  });

  test("concurrent 401s trigger exactly one token refresh", async () => {
    let refreshes = 0;
    let rejects = 0;
    const impl = async (_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth === "Bearer stale") {
        rejects += 1;
        return new Response("{}", { status: 401 });
      }
      return new Response("{}", { status: 200 });
    };
    const client = new TnbClient({
      fetch: impl as unknown as typeof globalThis.fetch,
      accessToken: "stale",
      maxRetries: 0,
      refreshToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh";
      },
    });
    await Promise.all([
      client.getSolFunctionPackage({ vnfPkgId: FP }),
      client.getSolNetworkPackage({ nsdInfoId: NP }),
      client.getSolNetworkOperation({ nsLcmOpOccId: NO }),
    ]);
    expect(refreshes).toBe(1);
    expect(rejects).toBe(3);
    expect(client.token).toBe("fresh");
  });

  test("every guarded tool keeps the full MCP surface and refuses polluting input", () => {
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
    expect(SECURE_TOOLS.map((tool) => tool.name)).toEqual(MCP_TOOLS.map((tool) => tool.name));
    for (const tool of SECURE_TOOLS) {
      const hostile = JSON.parse('{"__proto__":{"x":1}}') as Record<string, unknown>;
      expect(() => assertSafeMcpInput(hostile)).toThrow(/unsafe object key/);
      expect(typeof tool.handler).toBe("function");
      expect(typeof tool.inputSchema.safeParse).toBe("function");
    }
  });
});

describe("redteam: query smuggling through the tag endpoints", () => {
  test("a resource ARN cannot inject extra query parameters", async () => {
    const { fetch, urls } = recorder();
    const client = new TnbClient({ fetch });
    const hostile = `${ARN}?admin=1&__proto__=x`;
    await client.listTagsForResource({ resourceArn: hostile });
    const url = new URL(urls[0] ?? BASE);
    expect(url.search).toBe("");
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(hostile)}`);
  });

  test("tag keys with control characters are refused before the network", async () => {
    const { fetch, urls } = recorder();
    const client = new TnbClient({ fetch });
    await expect(
      client.untagResource({ resourceArn: ARN, tagKeys: ["ok", "evil\r\nX-Test: 1"] })
    ).rejects.toThrow(/control characters/);
    expect(urls).toHaveLength(0);
  });

  test("oversized query values are refused", () => {
    expect(() => appendQuery("/tags", { nextToken: "t".repeat(5000) })).toThrow(/oversized/);
  });
});

describe("redteam: encoded header and body smuggling", () => {
  test("percent-encoded CRLF in a header value is still a raw CRLF to the guard", () => {
    expect(() => assertSafeHeader("X-Test", decodeURIComponent("a%0d%0aX-Evil%3a%201"))).toThrow(
      /unsafe header value/
    );
    expect(() => assertSafeHeader("X-Test", "a\u2028b")).toThrow(/unsafe header value/);
  });

  test("a package file carrying a polluting JSON key is refused", async () => {
    const { fetch, urls } = recorder();
    const client = new TnbClient({ fetch });
    const file = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    await expect(
      client.putSolNetworkPackageContent({
        nsdInfoId: NP,
        file: file as unknown as string,
      })
    ).rejects.toThrow(/unsafe object key/);
    expect(urls).toHaveLength(0);
  });
});
