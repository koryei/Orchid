import { describe, expect, test } from "bun:test";
import {
  CloudFrontApiError,
  CloudFrontClient,
  DEFAULT_BASE_URL,
  appendQuery,
  createClient,
  fillPath,
  resolveSameOrigin,
} from "../src/client";
import {
  SingleFlight,
  assertSafeDocument,
  assertSafeHeader,
  encodePathValue,
  isBoundedDocument,
  redactSecrets,
} from "../src/guard";
import { findTool } from "../src/mcp";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(status = 200, body = "<Ok/>"): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(body, { status });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

const BASE = DEFAULT_BASE_URL;

describe("redteam: SSRF and origin override", () => {
  test("protocol-relative, backslash and control-character paths never leave the origin", () => {
    const client = createClient();
    expect(new URL(client.buildUrl("https://evil.example.net/x")).origin).toBe(BASE);
    expect(() => client.buildUrl("//evil.example.net/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.net/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/2017-10-30/\u0000distribution")).toThrow(/control characters/);
    expect(resolveSameOrigin(BASE, "/2017-10-30/distribution")).toBe(`${BASE}/2017-10-30/distribution`);
  });

  test("a hostile path cannot smuggle a second origin into a request", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch, baseUrl: BASE });
    expect(() => client.buildUrl("//attacker.test/2017-10-30/distribution")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/@attacker.test/2017-10-30/distribution")).toThrow(/authority-smuggling/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments are neutralised in path parameters", () => {
    expect(encodePathValue("..")).toBe("%2E%2E");
    expect(encodePathValue(".")).toBe("%2E");
    expect(fillPath("/2017-10-30/distribution/{Id}", { Id: ".." })).toBe("/2017-10-30/distribution/%2E%2E");
    expect(fillPath("/2017-10-30/distribution/{Id}", { Id: "../../admin" })).toBe(
      "/2017-10-30/distribution/..%2F..%2Fadmin"
    );
  });

  test("encoded and raw traversal in a request path is refused before the network", () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });
    const hostile = ["/2017-10-30/../secret", "/2017-10-30/%2e%2e/secret", "/2017-10-30/%2E%2E/secret"];
    for (const path of hostile) {
      expect(() => client.buildUrl(path)).toThrow(/dot segments/);
    }
    expect(() => client.buildUrl("/2017-10-30/%zz")).toThrow(/malformed percent-encoding/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluted query keys are refused", () => {
    const polluted = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => appendQuery("/p", polluted)).toThrow(/unsafe key/);
    expect(() => appendQuery("/p", { constructor: "y" })).toThrow(/unsafe key/);
    expect(() => appendQuery("/p", { prototype: "z" })).toThrow(/unsafe key/);
  });

  test("polluted JSON bodies are refused and Object.prototype stays clean", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });
    const payload = JSON.parse('{"DistributionConfig":{"__proto__":{"polluted":true}}}') as Record<string, unknown>;

    await expect(client.createDistribution(payload)).rejects.toThrow(/unsafe key/);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(isBoundedDocument(payload)).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CRLF are refused", () => {
    expect(() => assertSafeHeader("Authorization", "Bearer a\r\nX-Evil: 1")).toThrow(/control characters/);
    expect(() => assertSafeHeader("X Bad Name", "v")).toThrow(/invalid header name/);
    expect(() => new CloudFrontClient({ headers: { "If-Match": "etag\ninjected" } })).toThrow();
  });

  test("CRLF in query values and path parameters is refused", () => {
    expect(() => appendQuery("/p", { Marker: "a\r\nSet-Cookie: x" })).toThrow(/control characters/);
    expect(() => fillPath("/x/{Id}", { Id: "a\nb" })).toThrow(/control characters/);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("deeply nested and oversized documents are bounded", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeDocument(deep)).toThrow(/nesting is too deep/);

    const wide: Record<string, unknown> = {};
    for (let i = 0; i < 5000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertSafeDocument(wide)).toThrow(/too many nodes/);
    expect(isBoundedDocument({ ok: [1, 2, 3] })).toBe(true);
  });

  test("oversized bodies and query values are refused, and a long hostile input stays fast", async () => {
    const { fetch, calls } = mockFetch();
    const client = new CloudFrontClient({ fetch });
    const huge = "a".repeat(1_100_000);

    await expect(client.createDistribution(huge)).rejects.toThrow(/too large/);
    expect(() => appendQuery("/p", { Marker: "m".repeat(5_000) })).toThrow(/too long/);
    expect(calls).toHaveLength(0);

    const started = Date.now();
    const hostile = `${"a".repeat(50_000)}${"../".repeat(5_000)}!`;
    expect(isBoundedDocument({ value: hostile })).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("MCP schemas reject oversized markers and unbounded documents", () => {
    const list = findTool("ListInvalidations2017_10_30");
    expect(list?.inputSchema.safeParse({ DistributionId: "E1", Marker: "m".repeat(2_000) }).success).toBe(false);

    const create = findTool("CreateDistribution2017_10_30");
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    expect(create?.inputSchema.safeParse({ body: deep }).success).toBe(false);
    expect(create?.inputSchema.safeParse({ body: "<DistributionConfig/>" }).success).toBe(true);
  });
});

describe("redteam: token leakage and refresh races", () => {
  const TOKEN = "SECRETTOKENabc123";

  test("error messages and bodies never contain the credential", async () => {
    const { fetch } = mockFetch(403, `<Error><Message>bad credential ${TOKEN}</Message></Error>`);
    const client = new CloudFrontClient({
      fetch,
      headers: { Authorization: `Bearer ${TOKEN}` },
      maxRetries: 0,
    });

    let caught: unknown;
    try {
      await client.getDistribution("E1");
    } catch (error) {
      caught = error;
    }
    const apiError = caught as CloudFrontApiError;
    expect(apiError).toBeInstanceOf(CloudFrontApiError);
    expect(apiError.message).not.toContain(TOKEN);
    expect(apiError.body).not.toContain(TOKEN);
    expect(apiError.body).toContain("bad credential");

    const redacted = redactSecrets(`GET /x?token=${TOKEN} failed for Bearer ${TOKEN}`);
    expect(redacted).not.toContain(TOKEN);
  });

  test("concurrent callers share exactly one token refresh", async () => {
    let refreshes = 0;
    const provider = {
      getToken: async (): Promise<string> => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    };
    const client = new CloudFrontClient({ tokenProvider: provider });
    const tokens = await Promise.all([client.getToken(), client.getToken(), client.getToken()]);

    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);

    const flight = new SingleFlight<number>();
    let runs = 0;
    const task = async (): Promise<number> => {
      runs += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return runs;
    };
    const results = await Promise.all([flight.run(task), flight.run(task), flight.run(task)]);
    expect(runs).toBe(1);
    expect(results).toEqual([1, 1, 1]);
  });

  test("the Authorization header is sent but never echoed into a thrown error", async () => {
    const { fetch, calls } = mockFetch(500, "boom");
    const client = new CloudFrontClient({ fetch, tokenProvider: { getToken: async () => TOKEN }, maxRetries: 0 });

    const error = await client.listDistributions().catch((err: unknown) => err);
    expect(error).toBeInstanceOf(CloudFrontApiError);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${TOKEN}`);
    expect(String(error)).not.toContain(TOKEN);
    expect((error as CloudFrontApiError).body).not.toContain(TOKEN);
  });
});
