import { describe, expect, test } from "bun:test";
import {
  ApiError,
  CrossbarClient,
  assertSafeKeys,
  assertSafeValue,
  redactSecrets,
  sanitizeHeader,
  type FetchLike,
  type QueryParams,
} from "../src/client";
import { createMcpServer, paramsSchema, unsafeText } from "../src/mcp";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function recordedFetch(): { fetch: FetchLike; calls: string[] } {
  const calls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push(String(input));
    return json({ pageMeta: {} });
  };
  return { fetch: fetchImpl, calls };
}

describe("red team: SSRF and origin override", () => {
  test("refuses absolute, scheme-relative and userinfo URLs", () => {
    const client = new CrossbarClient({ baseUrl: "https://www.ebi.ac.uk/Tools/crossbar" });
    expect(() => client.buildUrl("https://evil.example/targets")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("//evil.example/targets")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("https://www.ebi.ac.uk@evil.example/targets")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("file:///etc/passwd")).toThrow("SSRF blocked");
    expect(() => new CrossbarClient({ baseUrl: "gopher://evil.example" }).buildUrl("/targets")).toThrow(
      "Unsupported protocol"
    );
  });

  test("keeps every built URL on the configured origin", () => {
    const client = new CrossbarClient({ baseUrl: "https://api.example.test/base" });
    const url = client.buildUrl("/targets", { accession: ["P12345"] }, "getTargetsUsingGET");
    expect(url.origin).toBe("https://api.example.test");
    expect(url.pathname).toBe("/base/targets");
  });
});

describe("red team: path traversal in parameters", () => {
  test("blocks raw, encoded and double-encoded traversal before any request", async () => {
    const { fetch, calls } = recordedFetch();
    const client = new CrossbarClient({ fetch });
    for (const payload of ["../../etc/passwd", "..%2f..%2fetc", "%2e%2e%2f%2e%2e", "%252e%252e%252f"]) {
      const error = await client.getTargets({ accession: [payload] }).catch((err: unknown) => err);
      expect(error instanceof Error).toBe(true);
      if (error instanceof Error) {
        expect(error.message).toContain("path traversal");
      }
    }
    expect(calls).toHaveLength(0);
  });

  test("blocks encoded slashes and control characters in scalar parameters", () => {
    const client = new CrossbarClient({ fetch: recordedFetch().fetch });
    expect(() => client.buildUrl("/pubchem/bioassays/sids", { outcome: "active%2f.." }, "getBioassaysUsingGET_1")).toThrow(
      "path traversal"
    );
    expect(() => client.buildUrl("/pubchem/bioassays/sids", { outcome: "active\r\nX: 1" }, "getBioassaysUsingGET_1")).toThrow(
      "control character"
    );
    expect(assertSafeValue("accession", "P12345")).toBe("P12345");
  });
});

describe("red team: prototype pollution", () => {
  test("rejects __proto__ and constructor keys in query input", () => {
    const client = new CrossbarClient({ fetch: recordedFetch().fetch });
    const polluted: unknown = JSON.parse('{"__proto__":{"admin":true}}');
    expect(() => client.buildUrl("/targets", polluted as QueryParams, "getTargetsUsingGET")).toThrow(
      "Prototype pollution"
    );
    const constructed: unknown = JSON.parse('{"constructor":{"prototype":{"admin":true}}}');
    expect(() => assertSafeKeys(constructed)).toThrow("Prototype pollution");
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });

  test("rejects polluted response payloads", async () => {
    const fetchImpl: FetchLike = async () => new Response('{"__proto__":{"polluted":true}}', { status: 200 });
    const client = new CrossbarClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.getTargets().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toContain("Prototype pollution");
    }
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluted MCP tool input", async () => {
    const { fetch } = recordedFetch();
    const server = createMcpServer(new CrossbarClient({ fetch }));
    const input: unknown = JSON.parse('{"__proto__":{"limit":1}}');
    const result = await server.callTool("get_chembl_targets", input);
    expect(result.isError).toBe(true);
  });
});

describe("red team: CRLF and header injection", () => {
  test("refuses CRLF in custom headers and bearer credentials", async () => {
    const { fetch } = recordedFetch();
    const injected = new CrossbarClient({ fetch, headers: { "X-Evil": "a\r\nSet-Cookie: pwn=1" } });
    await expect(injected.getTargets()).rejects.toThrow("Invalid CRLF sequence");
    const badToken = new CrossbarClient({ fetch, token: "abc\r\nX-Injected: 1" });
    await expect(badToken.getTargets()).rejects.toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeader("X-Bad\r\nName", "v")).toThrow("Invalid header name");
    expect(() => sanitizeHeader("X-Test", "v\0x")).toThrow("Invalid CRLF");
  });
});

describe("red team: ReDoS, oversized payloads and deep nesting", () => {
  test("handles adversarial strings in linear time", () => {
    const payload = `${"a.".repeat(250)}..${"!".repeat(100)}`;
    const started = Date.now();
    for (let round = 0; round < 200; round += 1) {
      expect(unsafeText(payload)).not.toBeNull();
      expect(paramsSchema("getTargetsUsingGET").safeParse({ accession: [payload] }).success).toBe(false);
    }
    expect(Date.now() - started).toBeLessThan(4000);
  });

  test("rejects oversized values and deep nesting", () => {
    const client = new CrossbarClient({ fetch: recordedFetch().fetch });
    expect(() => client.buildUrl("/targets", { accession: ["a".repeat(5000)] }, "getTargetsUsingGET")).toThrow(
      "maximum length"
    );
    const tooMany = Array.from({ length: 501 }, (_item, index) => `P${index}`);
    expect(() => client.buildUrl("/targets", { accession: tooMany }, "getTargetsUsingGET")).toThrow("too many items");
    let deep: Record<string, unknown> = { leaf: "x" };
    for (let level = 0; level < 40; level += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeKeys(deep)).toThrow("nesting too deep");
    expect(paramsSchema("getTargetsUsingGET").safeParse({ accession: ["a".repeat(2000)] }).success).toBe(false);
  });
});

describe("red team: credential leakage and refresh races", () => {
  test("never leaks the bearer token through SDK or MCP error messages", async () => {
    const secret = "secret-bearer-value-9f8e7d";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${secret}`);
    };
    const client = new CrossbarClient({ fetch: fetchImpl, maxRetries: 0, token: secret });
    const error = await client.getTargets().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("[redacted]");
    }
    const server = createMcpServer(client);
    const result = await server.callTool("get_chembl_targets", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
    expect(redactSecrets(`Authorization: Bearer ${secret}`)).toBe("Authorization: Bearer [redacted]");
  });

  test("collapses concurrent refresh calls into a single exchange", async () => {
    const client = new CrossbarClient({ fetch: recordedFetch().fetch });
    let exchanges = 0;
    let release: (value: string) => void = () => {};
    const exchange = (): Promise<string> => {
      exchanges += 1;
      return new Promise<string>((resolve) => {
        release = resolve;
      });
    };
    const first = client.refreshToken(exchange);
    const second = client.refreshToken(exchange);
    expect(exchanges).toBe(1);
    release("fresh-credential-1");
    await expect(Promise.all([first, second])).resolves.toEqual(["fresh-credential-1", "fresh-credential-1"]);
    expect(exchanges).toBe(1);
    await expect(client.refreshToken(() => Promise.resolve(""))).rejects.toThrow("empty credential");
  });
});
