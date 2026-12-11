import { describe, expect, test } from "bun:test";
import {
  CloudFrontClient,
  appendQuery,
  assertSafeHeader,
  assertSafeJson,
  assertSafePathValue,
  checkSafeJson,
  expandPath,
  redactSecrets,
  resolveSameOrigin,
  type JsonObject,
  type TokenProvider,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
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

const BASE = "https://cloudfront.amazonaws.com";
const SAFE_ARN = "arn:aws:cloudfront::123456789012:distribution/EDFDVBD632BHDS5";
const POLLUTED_BODY = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;

describe("redteam: SSRF and origin override", () => {
  test("absolute, scheme-relative and backslash paths never escape the origin", () => {
    const client = new CloudFrontClient();
    expect(() => client.buildUrl("//attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("\\\\attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("https://attacker.example.com/steal")).toThrow(/foreign origin/);
    expect(client.buildUrl("/2019-03-26/distribution")).toBe(`${BASE}/2019-03-26/distribution`);
  });

  test("control characters in a path are rejected before URL construction", () => {
    expect(() => resolveSameOrigin(BASE, "/2019-03-26/distribution\r\nHost: evil")).toThrow(
      /control characters/
    );
    expect(() => resolveSameOrigin(BASE, "/2019-03-26/\u0000distribution")).toThrow(
      /control characters/
    );
  });

  test("a custom base URL still pins every request to its own origin", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new CloudFrontClient({ baseUrl: "https://proxy.internal:8443/", fetch });
    await client.getDistribution({ Id: "D1" });
    expect(calls[0]?.url).toBe("https://proxy.internal:8443/2019-03-26/distribution/D1");
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded traversal values are rejected", () => {
    const attacks = [
      "../",
      "..",
      ".",
      "a/../../b",
      "%2e%2e%2f",
      "%252e%252e%252f",
      "..%5c..",
      "\\..\\..",
      "%2Fetc%2Fpasswd",
      "a\u0000b",
    ];
    for (const attack of attacks) {
      expect(() => expandPath("/2019-03-26/distribution/{Id}", { Id: attack })).toThrow(
        /unsafe path parameter/
      );
    }
  });

  test("a traversal id never reaches the network through the SDK", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });
    expect(() => client.getDistribution({ Id: "../../admin" })).toThrow(/unsafe path parameter/);
    expect(calls).toHaveLength(0);
  });

  test("benign ids are still encoded and resolved normally", () => {
    expect(expandPath("/2019-03-26/distribution/{Id}", { Id: "EDFDVBD632BHDS5" })).toBe(
      "/2019-03-26/distribution/EDFDVBD632BHDS5"
    );
    expect(expandPath("/2019-03-26/distribution/{Id}", { Id: "a b" })).toBe(
      "/2019-03-26/distribution/a%20b"
    );
    expect(assertSafePathValue("Id", "E74FTE3AJFJ256A")).toBeUndefined();
  });
});

describe("redteam: prototype pollution", () => {
  test("JSON payloads with __proto__/constructor/prototype keys are rejected", () => {
    expect(checkSafeJson(POLLUTED_BODY)).toContain("__proto__");
    expect(() => assertSafeJson(POLLUTED_BODY)).toThrow(/forbidden key/);
    expect(checkSafeJson({ constructor: { prototype: { polluted: true } } })).toContain(
      "constructor"
    );
    expect(checkSafeJson({ a: [{ prototype: 1 }] })).toContain("prototype");
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("polluted bodies never reach fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });
    const payload = JSON.parse('{"DistributionConfig":{"__proto__":{"Enabled":true}}}') as JsonObject;
    await expect(client.createDistribution(payload)).rejects.toThrow(/forbidden key/);
    expect(calls).toHaveLength(0);
  });

  test("query parameter names cannot smuggle prototype keys", () => {
    expect(() => appendQuery("/a", { ["__proto__"]: "x" })).toThrow(/invalid query parameter/);
    expect(() => appendQuery("/a", { ["a b"]: "x" })).toThrow(/invalid query parameter/);
    expect(appendQuery("/a", { Marker: "m" })).toBe("/a?Marker=m");
  });

  test("MCP body schema rejects prototype-pollution payloads", () => {
    const tool = findTool("CreateDistribution2019_03_26");
    const nested = JSON.parse('{"body":{"a":{"constructor":{"prototype":{"x":1}}}}}') as JsonObject;
    expect(tool?.inputSchema.safeParse({ body: POLLUTED_BODY }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(nested).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ body: { Comment: "ok" } }).success).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CR/LF or NUL are rejected", () => {
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Evil: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X Bad", "v")).toThrow(/invalid header name/);
    expect(() => assertSafeHeader("Host", "evil.example.com")).toThrow(/may not be overridden/);
    expect(() => assertSafeHeader("Transfer-Encoding", "chunked")).toThrow(
      /may not be overridden/
    );
    expect(() => assertSafeHeader("X-Trace", "fine-value")).not.toThrow();
  });

  test("If-Match ETag injection is blocked before the request", () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new CloudFrontClient({ fetch });
    expect(() =>
      client.updateDistribution({ Id: "D1", "If-Match": 'x"\r\nX-Injected: 1' }, {})
    ).toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });

  test("constructor headers are validated eagerly", () => {
    expect(() => new CloudFrontClient({ headers: { "X-Ok": "fine" } })).not.toThrow();
    expect(() => new CloudFrontClient({ headers: { "X-Bad": "a\r\nb" } })).toThrow(
      /control characters/
    );
  });

  test("MCP If-Match schema rejects CRLF payloads", () => {
    const tool = findTool("DeleteDistribution2019_03_26");
    expect(tool?.inputSchema.safeParse({ Id: "D1", "If-Match": "x\r\nY: 1" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ Id: "D1", "If-Match": "E2QWRUHAPOMQZL" }).success).toBe(
      true
    );
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("deeply nested JSON is rejected in bounded time", () => {
    let nested: unknown = "leaf";
    for (let i = 0; i < 500; i += 1) nested = { child: nested };
    const started = Date.now();
    expect(checkSafeJson(nested)).toContain("nesting depth");
    expect(Date.now() - started).toBeLessThan(1000);
    expect(() => assertSafeJson(nested)).toThrow(/nesting depth/);
  });

  test("oversized string payloads are rejected", () => {
    expect(checkSafeJson({ blob: "x".repeat(5 * 1024 * 1024) })).toContain("oversized string");
  });

  test("cyclic payloads are rejected instead of hanging", () => {
    const cyclic: JsonObject = { name: "loop" };
    cyclic["self"] = cyclic;
    expect(checkSafeJson(cyclic)).toContain("repeated or cyclic reference");
  });

  test("MCP schemas reject deep nesting without catastrophic backtracking", () => {
    const tool = findTool("CreateDistribution2019_03_26");
    let deep: unknown = "leaf";
    for (let i = 0; i < 200; i += 1) deep = { nested: deep };
    const started = Date.now();
    expect(tool?.inputSchema.safeParse({ body: deep }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("oversized response bodies are refused by the transport cap", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response("x".repeat(64), {
          status: 200,
          headers: { "Content-Length": "64", "Content-Type": "application/json" },
        })
    );
    const client = new CloudFrontClient({ fetch, maxRetries: 0, maxBodyBytes: 16 });
    await expect(client.getDistribution({ Id: "D1" })).rejects.toThrow(/exceeds 16 bytes/);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redactSecrets masks bearer tokens, signatures and credential fields", () => {
    const text =
      "Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.secret.sig Signature=deadbeef " +
      'access_token="abc123" X-Amz-Security-Token: FwoGZXIvYXdz';
    const redacted = redactSecrets(text);
    expect(redacted).not.toContain("eyJhbGciOiJIUzI1NiJ9.secret.sig");
    expect(redacted).not.toContain("deadbeef");
    expect(redacted).not.toContain("abc123");
    expect(redacted).not.toContain("FwoGZXIvYXdz");
    expect(redacted).toContain("[REDACTED]");
  });

  test("transport errors never echo the token back to the caller", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error("boom with Bearer supersecrettoken");
    });
    const client = new CloudFrontClient({
      fetch,
      maxRetries: 0,
      tokenProvider: {
        getToken: () => "supersecrettoken",
        refresh: async () => "supersecrettoken",
      },
    });
    let message = "";
    try {
      await client.getDistribution({ Id: "D1" });
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("[REDACTED]");
    expect(message).not.toContain("supersecrettoken");
  });

  test("concurrent requests share exactly one token refresh", async () => {
    let refreshes = 0;
    let token: string | undefined;
    const provider: TokenProvider = {
      getToken: () => token,
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        token = `token-${refreshes}`;
        return token;
      },
    };
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new CloudFrontClient({ fetch, tokenProvider: provider });

    await Promise.all([
      client.getDistribution({ Id: "A" }),
      client.getDistribution({ Id: "B" }),
      client.getDistribution({ Id: "C" }),
      client.getDistribution({ Id: "D" }),
    ]);

    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(4);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  test("an empty refresh result fails closed instead of sending a blank header", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const client = new CloudFrontClient({
      fetch,
      maxRetries: 0,
      tokenProvider: { getToken: () => undefined, refresh: async () => "" },
    });
    await expect(client.getDistribution({ Id: "D1" })).rejects.toThrow(/empty token/);
    expect(calls).toHaveLength(0);
  });

  test("MCP handler errors are redacted", async () => {
    const { fetch } = mockFetch(() => {
      throw new Error("failed with Bearer leakytokenvalue");
    });
    const client = new CloudFrontClient({ fetch, maxRetries: 0 });
    let message = "";
    try {
      await callTool("GetDistribution2019_03_26", { Id: "D1" }, client);
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }
    expect(message).toContain("GetDistribution2019_03_26 failed");
    expect(message).not.toContain("leakytokenvalue");
  });
});

describe("redteam: MCP surface integrity", () => {
  const hostileInput = {
    Id: "../etc",
    DistributionId: "..%2f",
    WebACLId: "..",
    Resource: "arn:evil",
    "If-Match": "a\r\nb",
    Marker: "a\rb",
    MaxItems: "99999",
    body: POLLUTED_BODY,
  };

  const safeInput = {
    Id: "D1",
    DistributionId: "D1",
    WebACLId: "abc",
    Resource: SAFE_ARN,
    "If-Match": "E2QWRUHAPOMQZL",
    Marker: "m-1",
    MaxItems: "5",
    body: { Comment: "ok" },
  };

  test("every tool schema rejects hostile ids, markers, headers and bodies", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(hostileInput).success).toBe(false);
    }
  });

  test("every tool schema accepts the matching safe input", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(safeInput).success).toBe(true);
    }
  });
});
