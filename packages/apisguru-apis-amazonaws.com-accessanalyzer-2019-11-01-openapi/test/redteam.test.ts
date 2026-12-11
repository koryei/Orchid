import { describe, expect, test } from "bun:test";
import {
  AccessAnalyzerClient,
  DEFAULT_BASE_URL,
  type JsonObject,
} from "../src/client";
import { TokenProvider } from "../src/auth";
import { dropPollutionKeys, structuralProblem } from "../src/guard";
import { appendQuery, encodePathParam, fillPath, resolveSameOrigin } from "../src/url";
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

/** Parses hostile JSON text into a value without any unsafe type casts. */
function hostile(text: string): JsonObject {
  return JSON.parse(text) as JsonObject;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

const ANALYZER_ARN = "arn:aws:access-analyzer:us-east-1:123456789012:analyzer/a1";

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative paths cannot escape the service origin", () => {
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "//evil.example.com/steal")).toThrow(
      /foreign origin/
    );
    expect(resolveSameOrigin(DEFAULT_BASE_URL, "https://evil.example.com/steal")).toBe(
      `${DEFAULT_BASE_URL}/https://evil.example.com/steal`
    );
    expect(() => resolveSameOrigin(DEFAULT_BASE_URL, "/\\evil.example.com/steal")).toThrow(
      /foreign origin/
    );
    expect(() =>
      resolveSameOrigin("https://user:pass@access-analyzer.us-east-1.amazonaws.com", "/x")
    ).toThrow(/credentials/);
    expect(() => resolveSameOrigin("file:///etc/passwd", "/x")).toThrow(/http or https/);
  });

  test("a path parameter cannot smuggle a new origin into the request URL", () => {
    const path = fillPath("/tags/{resourceArn}", { resourceArn: "//evil.example.com/x" });
    const url = new URL(resolveSameOrigin(DEFAULT_BASE_URL, path));
    expect(url.origin).toBe(DEFAULT_BASE_URL);
    expect(url.pathname).toBe("/tags/%2F%2Fevil.example.com%2Fx");
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded traversal payloads are refused", () => {
    const payloads = [
      "../etc/passwd",
      "..%2f..%2fetc%2fpasswd",
      "%2e%2e%2f%2e%2e%2fetc",
      "%252e%252e%252fetc",
      "a/..",
      "..\\windows",
      "%2e%2e",
    ];
    for (const payload of payloads) {
      expect(() => encodePathParam(payload)).toThrow(/Unsafe path parameter/);
    }
    expect(encodePathParam("ok%20name")).toBe("ok%2520name");
  });

  test("encoded separators and control characters are refused without echoing the value", () => {
    expect(() => encodePathParam("a%2Fb")).toThrow(/Unsafe path parameter/);
    expect(() => encodePathParam("a%00b")).toThrow(/Unsafe path parameter/);
    const secret = "AKIA-SECRET-TOKEN";
    let message = "";
    try {
      encodePathParam(`../${secret}`);
    } catch (error) {
      message = errorMessage(error);
    }
    expect(message).toBe("Unsafe path parameter");
    expect(message.includes(secret)).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in a request body are refused before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccessAnalyzerClient({ fetch });
    const body = hostile('{"analyzerArn":"a","__proto__":{"polluted":true}}');

    await expect(
      client.applyArchiveRule(body as unknown as { analyzerArn: string; ruleName: string })
    ).rejects.toThrow(/forbidden object key/);
    expect(calls).toHaveLength(0);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });

  test("nested constructor.prototype payloads are refused and query names are guarded", () => {
    expect(structuralProblem(hostile('{"a":{"constructor":{"prototype":{"x":1}}}}'))).toBe(
      "Payload contains a forbidden object key"
    );
    expect(() =>
      appendQuery("/analyzer", hostile('{"__proto__":"x"}') as unknown as Record<string, string>)
    ).toThrow(/Forbidden query parameter name/);
    expect(appendQuery("/analyzer", { maxResults: 1 })).toBe("/analyzer?maxResults=1");
  });

  test("polluting keys returned by the server are stripped from the parsed response", async () => {
    const { fetch } = mockFetch(
      () =>
        new Response('{"analyzers":[],"__proto__":{"polluted":true}}', {
          status: 200,
          headers: { "Content-Type": "application/json" },
        })
    );
    const client = new AccessAnalyzerClient({ fetch });

    const res = await client.listAnalyzers();

    expect(({} as JsonObject).polluted).toBeUndefined();
    expect((res as JsonObject).polluted).toBeUndefined();
    const tree = hostile('{"keep":1,"constructor":{"prototype":{"x":1}}}');
    dropPollutionKeys(tree);
    expect(tree.keep).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(tree, "constructor")).toBe(false);
    expect(({} as JsonObject).x).toBeUndefined();
  });

  test("polluted MCP input is refused by callTool before schema parsing", async () => {
    const poisoned = hostile('{"__proto__":{"polluted":true}}');
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(poisoned).success && tool.name === "ListAnalyzers").toBe(
        tool.name === "ListAnalyzers"
      );
    }
    await expect(callTool("ListAnalyzers", poisoned)).rejects.toThrow(/forbidden object key/);
    expect(({} as JsonObject).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF or NUL are refused at construction and per call", async () => {
    expect(
      () => new AccessAnalyzerClient({ headers: { Authorization: "Bearer a\r\nX-Evil: 1" } })
    ).toThrow(/Invalid header value/);
    expect(() => new AccessAnalyzerClient({ headers: { "Bad Name": "v" } })).toThrow(
      /Invalid header name/
    );
    expect(() => new AccessAnalyzerClient({ headers: { "X-Nul": "a\u0000b" } })).toThrow(
      /Invalid header value/
    );

    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccessAnalyzerClient({ fetch });
    await expect(
      client.getAnalyzer({ analyzerName: "a1" }, { headers: { "X-Trace": "a\nInjected: 1" } })
    ).rejects.toThrow(/Invalid header value/);
    expect(calls).toHaveLength(0);
  });

  test("clean headers are forwarded verbatim", async () => {
    const { fetch, calls } = mockFetch(() => json({ analyzer: { name: "a1" } }));
    const client = new AccessAnalyzerClient({ fetch, headers: { "X-Amz-Date": "20240101T000000Z" } });

    await client.getAnalyzer({ analyzerName: "a1" }, { headers: { "X-Request-Id": "r-1" } });

    const call = calls[0];
    expect(call?.headers.get("X-Request-Id")).toBe("r-1");
    expect(call?.headers.get("X-Amz-Date")).toBe("20240101T000000Z");
    expect(call?.url).toBe(`${DEFAULT_BASE_URL}/analyzer/a1`);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested MCP inputs are rejected before schema parsing", async () => {
    const deep = JSON.parse(`${"[".repeat(14)}1${"]".repeat(14)}`) as unknown;
    const started = Date.now();
    await expect(
      callTool("StartPolicyGeneration", { cloudTrailDetails: { trails: deep } })
    ).rejects.toThrow(/nested too deeply/);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("oversized strings are rejected by the bounded schemas", () => {
    const tool = findTool("ValidatePolicy");
    const huge = "a".repeat(1_000_001);
    expect(
      tool?.inputSchema.safeParse({ policyDocument: huge, policyType: "IDENTITY_POLICY" }).success
    ).toBe(false);
    const untag = findTool("UntagResource");
    expect(
      untag?.inputSchema.safeParse({
        resourceArn: ANALYZER_ARN,
        tagKeys: Array.from({ length: 51 }, (_v, i) => `k${i}`),
      }).success
    ).toBe(false);
  });

  test("adversarial strings are validated in linear time", () => {
    const tool = findTool("GetAnalyzer");
    const payloads = ["a".repeat(200_000), `${"a1".repeat(50_000)}!`, `${"-".repeat(100_000)}1`];
    const started = Date.now();
    for (const analyzerName of payloads) {
      expect(tool?.inputSchema.safeParse({ analyzerName }).success).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(2000);
    expect(tool?.inputSchema.safeParse({ analyzerName: "a1" }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("concurrent callers share exactly one token refresh", async () => {
    let refreshes = 0;
    const provider = new TokenProvider(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });

    const tokens = await Promise.all(Array.from({ length: 8 }, () => provider.getToken()));

    expect(new Set(tokens).size).toBe(1);
    expect(refreshes).toBe(1);
    expect(provider.refreshCount).toBe(1);
    expect(provider.hasToken).toBe(true);
  });

  test("a failed refresh never leaks the credential and can be retried", async () => {
    const secret = "SECRET-REFRESH-VALUE";
    let attempts = 0;
    const provider = new TokenProvider(async (current: string | undefined) => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error(`refresh rejected for ${current ?? secret}`);
      }
      return secret;
    }, secret);

    provider.invalidate();
    let message = "";
    try {
      await provider.getToken();
    } catch (error) {
      message = errorMessage(error);
    }
    expect(message).toBe("Token refresh failed");
    expect(message.includes(secret)).toBe(false);
    expect(await provider.getToken()).toBe(secret);
    expect(provider.refreshCount).toBe(2);
  });

  test("the refreshed token is sent as a bearer header and never appears in errors", async () => {
    const token = "tok-abc-123";
    const provider = new TokenProvider(async () => token, token);
    const { fetch, calls } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new AccessAnalyzerClient({ fetch, authorization: provider, maxRetries: 0 });

    let message = "";
    try {
      await client.getAnalyzer({ analyzerName: "a1" });
    } catch (error) {
      message = errorMessage(error);
    }

    expect(message).toBe("HTTP 403 for GetAnalyzer");
    expect(message.includes(token)).toBe(false);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${token}`);
  });

  test("a token containing CRLF is refused instead of being sent", async () => {
    const poisonedToken = "bad\r\nX-Injected: 1";
    const provider = new TokenProvider(async () => poisonedToken, poisonedToken);
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AccessAnalyzerClient({ fetch, authorization: provider, maxRetries: 0 });

    await expect(client.getAnalyzer({ analyzerName: "a1" })).rejects.toThrow(
      /Invalid header value/
    );
    expect(calls).toHaveLength(0);
  });
});
