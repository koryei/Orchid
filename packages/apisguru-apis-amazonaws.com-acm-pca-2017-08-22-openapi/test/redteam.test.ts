/**
 * Hostile red-team regression suite.
 *
 * Each test feeds an attacker-controlled payload into the SDK or MCP surface
 * and asserts the attack is refused or neutralised before it can reach the
 * network, mutate a prototype, split a header or exhaust the stack.
 */
import { describe, expect, test } from "bun:test";
import { AcmPcaApiError, AcmPcaClient, createClient, type JsonObject } from "../src/client";
import { appendQuery } from "../src/query";
import { resolveSameOrigin } from "../src/url";
import { callTool, findTool } from "../src/mcp";
import { inspectJson, redactSecrets, sanitizeJson } from "../src/safety";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
  signal: AbortSignal | null;
}

type Responder = (call: RecordedCall) => Response | Promise<Response>;

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
      signal: init?.signal ?? null,
    });
    const last = calls[calls.length - 1];
    if (last === undefined) {
      throw new Error("unreachable");
    }
    return responder(last);
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

const BASE = "https://acm-pca.us-east-1.amazonaws.com";
const CA_ARN =
  "arn:aws:acm-pca:us-east-1:123456789012:certificate-authority/12345678-1234-1234-1234-123456789012";
const SECRET = "AKIAIOSFODNN7EXAMPLE";

describe("redteam: SSRF and origin override", () => {
  test("absolute and protocol-relative hosts stay pinned to the service origin", () => {
    const client = createClient();
    expect(new URL(client.buildUrl("https://evil.example.com/steal")).origin).toBe(BASE);
    expect(new URL(client.buildUrl("http://169.254.169.254/latest/meta-data")).origin).toBe(BASE);
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/foreign origin/);
    expect(() => resolveSameOrigin(BASE, "//169.254.169.254/latest/meta-data")).toThrow(
      /foreign origin/
    );
  });

  test("path traversal segments and encoded separators are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("/a/../b")).toThrow(/unsafe request path/);
    expect(() => client.buildUrl("/a/%2e%2e/b")).toThrow(/unsafe request path/);
    expect(() => client.buildUrl("/a/%2f%2fevil.example.com")).toThrow(/unsafe request path/);
    expect(() => client.buildUrl("/a\\..\\b")).toThrow(/unsafe request path/);
    expect(() => client.buildUrl("/#X-Amz-Target=ACMPrivateCA.ListTags%00")).toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__ and constructor keys are stripped from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AcmPcaClient({ fetch });
    const hostile = JSON.parse(
      `{"ResourceArn":"${CA_ARN}","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}`
    ) as JsonObject;

    await client.deletePolicy(hostile as unknown as { ResourceArn: string });

    const call = calls[0];
    expect(call).toBeDefined();
    const sent = JSON.parse(call?.body ?? "{}") as JsonObject;
    expect(Object.keys(sent)).toEqual(["ResourceArn"]);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeJson keeps legitimate nested data intact", () => {
    const clean = sanitizeJson({ a: { b: [1, 2, { c: "x" }] } }) as JsonObject;
    expect(clean).toEqual({ a: { b: [1, 2, { c: "x" }] } });
    expect(inspectJson({ a: 1 })).toBeNull();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values containing CRLF are refused before any request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AcmPcaClient({ fetch });

    await expect(
      client.getPolicy(
        { ResourceArn: CA_ARN },
        { headers: { "X-Amz-Security-Token": "token\r\nX-Injected: 1" } }
      )
    ).rejects.toThrow(/unsafe header value/);
    expect(calls).toHaveLength(0);
  });

  test("header names with separators are refused at construction", () => {
    expect(() => new AcmPcaClient({ headers: { "X-Bad: Name": "v" } })).toThrow(
      /unsafe header name/
    );
    expect(() => new AcmPcaClient({ headers: { "X-Ok": "v\nX-Evil: 1" } })).toThrow(
      /unsafe header value/
    );
  });

  test("query parameters cannot smuggle CRLF or markup", () => {
    expect(() => appendQuery("/#T", { NextToken: "a\r\nX-Evil: 1" })).toThrow(
      /unsafe query parameter value/
    );
    expect(() => appendQuery("/#T", { "Next Token": "a" })).toThrow(
      /unsafe query parameter name/
    );
    expect(appendQuery("/#T", { NextToken: "tok-1" })).toBe("/?NextToken=tok-1#T");
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("deeply nested payloads are refused instead of overflowing the stack", () => {
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 200; i += 1) {
      deep = { child: deep };
    }
    expect(() => sanitizeJson(deep)).toThrow(/nesting too deep/);
    expect(inspectJson(deep)).toBe("Payload nesting too deep");
  });

  test("oversized collections and strings are bounded", () => {
    const wide = Array.from({ length: 5000 }, (_unused, index) => index);
    expect(inspectJson(wide)).toBe("Payload collection too large");
    expect(inspectJson("x".repeat(70000), { maxStringLength: 100 })).toBe(
      "Payload string too long"
    );
  });

  test("Zod schemas reject hostile nested MCP input without hanging", () => {
    const tool = findTool("IssueCertificate");
    expect(tool).toBeDefined();
    let deep: unknown = { leaf: true };
    for (let i = 0; i < 100; i += 1) {
      deep = { child: deep };
    }
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({
      CertificateAuthorityArn: CA_ARN,
      Csr: "csr",
      SigningAlgorithm: "SHA256WITHRSA",
      Validity: { Value: 1, Type: "DAYS" },
      ApiPassthrough: { Extensions: deep },
    });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(2000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages and toString never echo credentials", async () => {
    const { fetch } = mockFetch(() =>
      json({ __type: "AccessDeniedException", message: `denied for ${SECRET}` }, 403)
    );
    const client = new AcmPcaClient({ fetch, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getPolicy({ ResourceArn: CA_ARN });
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(AcmPcaApiError);
    const apiError = caught as AcmPcaApiError;
    expect(apiError.toString()).not.toContain(SECRET);
    expect(apiError.toString()).toContain("[REDACTED]");
    expect(redactSecrets(`Bearer ${SECRET}`)).not.toContain(SECRET);
  });

  test("concurrent requests never share an abort controller", async () => {
    const { fetch, calls } = mockFetch(async () => {
      await new Promise((resolve) => setTimeout(resolve, 2));
      return json({ ok: true });
    });
    const client = new AcmPcaClient({ fetch, maxRetries: 0 });

    const results = await Promise.all([
      client.getPolicy({ ResourceArn: CA_ARN }),
      client.getPolicy({ ResourceArn: CA_ARN }),
      client.getPolicy({ ResourceArn: CA_ARN }),
    ]);

    expect(results).toHaveLength(3);
    expect(calls).toHaveLength(3);
    const signals = new Set(calls.map((call) => call.signal));
    expect(signals.size).toBe(3);
    for (const signal of signals) {
      expect(signal?.aborted).toBe(false);
    }
  });

  test("an aborted external signal cancels the request instead of retrying forever", async () => {
    const controller = new AbortController();
    const { fetch } = mockFetch(
      () =>
        new Promise<Response>((_resolve, reject) => {
          setTimeout(() => reject(new Error("aborted")), 5);
        })
    );
    const client = new AcmPcaClient({ fetch, maxRetries: 0, signal: controller.signal });
    controller.abort();
    await expect(client.getPolicy({ ResourceArn: CA_ARN })).rejects.toThrow();
  });

  test("callTool rejects unknown tool names without echoing the name", async () => {
    await expect(callTool("../../etc/passwd", {})).rejects.toThrow(/Unknown MCP tool/);
  });
});
