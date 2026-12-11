import { describe, expect, test } from "bun:test";
import {
  FraudDetectorClient,
  createClient,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type Credentials,
  type FetchLike,
} from "../src/client";
import { findTool } from "../src/mcp";

const BASE = "https://frauddetector.us-east-1.amazonaws.com";
const SECRET = "super-secret-token";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(respond: () => Response): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return respond();
  };
  return { fetch: impl, calls };
}

function ok(body: unknown = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}

async function caughtError(run: () => Promise<unknown>): Promise<Error> {
  try {
    await run();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
  throw new Error("expected the attack to be refused, but it succeeded");
}

describe("redteam: SSRF / origin override", () => {
  test("protocol-relative and backslash paths cannot retarget the host", () => {
    const client = createClient();
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(/SSRF blocked/);
    expect(() => client.buildUrl("/\\evil.example.com/steal")).toThrow(/SSRF blocked/);
    expect(client.buildUrl("https://evil.example.com/steal").origin).toBe(BASE);
  });

  test("base URL with a foreign scheme or embedded credentials is refused", () => {
    expect(() => new FraudDetectorClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/")).toThrow(
      /Unsupported protocol/
    );
    expect(() => new FraudDetectorClient({ baseUrl: "javascript:alert(1)" }).buildUrl("/")).toThrow(
      /Unsupported protocol/
    );
    const hostile = `https://user:${SECRET}@frauddetector.us-east-1.amazonaws.com`;
    expect(() => new FraudDetectorClient({ baseUrl: hostile }).buildUrl("/")).toThrow(
      /must not embed credentials/
    );
  });

  test("a region that would rewrite the host is refused", () => {
    expect(() => new FraudDetectorClient({ region: "us-east-1.evil.com" })).toThrow(
      /Invalid region/
    );
    expect(() => new FraudDetectorClient({ region: "us-east-1/path" })).toThrow(/Invalid region/);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments are refused in raw, encoded and double-encoded form", () => {
    const client = createClient();
    for (const path of [
      "/../../etc/passwd",
      "/a/../b",
      "/%2e%2e/%2e%2e/etc/passwd",
      "/%2E%2E/secret",
      "/%252e%252e/secret",
      "/..%2f..%2fsecret",
      "/%2f%2fevil.example.com",
      "/a%5c..%5cb",
    ]) {
      expect(() => client.buildUrl(path)).toThrow(/traversal blocked|SSRF blocked/);
    }
  });

  test("malformed percent-encoding and control characters are refused", () => {
    const client = createClient();
    expect(() => client.buildUrl("/%zz")).toThrow(/Malformed percent-encoding/);
    expect(() => client.buildUrl("/a\r\nHost: evil.example.com")).toThrow(/Control character/);
    expect(() => client.buildUrl("/ok/\u0000")).toThrow(/Control character/);
    expect(client.buildUrl("/safe/path").toString()).toBe(`${BASE}/safe/path`);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are refused in request bodies", async () => {
    const { fetch } = mockFetch(() => ok());
    const client = new FraudDetectorClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    await expect(client.putDetector(polluted)).rejects.toThrow(/Prototype pollution blocked/);
    const nested = JSON.parse('{"tags":[{"constructor":{"prototype":{"x":1}}}]}') as Record<
      string,
      unknown
    >;
    await expect(client.putDetector(nested)).rejects.toThrow(/Prototype pollution blocked/);
  });

  test("Object.prototype is never mutated by a hostile payload", async () => {
    const { fetch } = mockFetch(() => ok());
    const client = new FraudDetectorClient({ fetch });
    const payload = JSON.parse('{"__proto__":{"polluted":"yes"}}') as Record<string, unknown>;
    await caughtError(() => client.putOutcome(payload));
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("query parameter names and values are validated", () => {
    const client = createClient();
    expect(() => client.buildUrl("/", { ["__proto__"]: "x" })).toThrow(/Invalid query parameter/);
    expect(() => client.buildUrl("/", { ["bad key"]: "x" })).toThrow(/Invalid query parameter/);
    expect(() => client.buildUrl("/", { nextToken: "a\r\nX-Injected: 1" })).toThrow(/CRLF/);
  });
});

describe("redteam: CRLF / header injection", () => {
  test("header values with CRLF are refused", () => {
    expect(() => sanitizeHeaderValue("a\r\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => sanitizeHeaderValue("a\nX-Injected: 1")).toThrow(/CRLF/);
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow(/CRLF/);
    expect(sanitizeHeaderValue("AWSHawksNestServiceFacade.GetModels")).toBe(
      "AWSHawksNestServiceFacade.GetModels"
    );
  });

  test("header names are restricted to RFC 7230 tokens", () => {
    expect(() => sanitizeHeaderName("X-Bad Header")).toThrow(/Invalid header name/);
    expect(() => sanitizeHeaderName("X-Bad:Header")).toThrow(/Invalid header name/);
    expect(() => sanitizeHeaderName("X-Bad\r\nHost")).toThrow(/Invalid header name/);
    expect(sanitizeHeaderName("X-Amz-Date")).toBe("X-Amz-Date");
  });

  test("client options and per-call headers cannot inject", async () => {
    const { fetch } = mockFetch(() => ok());
    const fromOptions = new FraudDetectorClient({
      fetch,
      headers: { "X-Test": "a\r\nInjected: 1" },
    });
    await expect(fromOptions.getLabels()).rejects.toThrow(/CRLF/);

    const clean = new FraudDetectorClient({ fetch });
    await expect(clean.getLabels({}, { headers: { "X-Test": "ok\r\nInjected: 1" } })).rejects.toThrow(
      /CRLF/
    );
  });
});

describe("redteam: oversized payloads", () => {
  test("deeply nested payloads are refused before serialisation", async () => {
    const { fetch, calls } = mockFetch(() => ok());
    const client = new FraudDetectorClient({ fetch });
    let deep: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    await expect(client.request("PutDetector", { detectorId: "d", metadata: deep })).rejects.toThrow(
      /nesting too deep/
    );
    expect(calls).toHaveLength(0);
  });

  test("oversized string and node-count payloads are refused", async () => {
    const { fetch } = mockFetch(() => ok());
    const client = new FraudDetectorClient({ fetch });
    await expect(client.putDetector({ description: "x".repeat(200_001) })).rejects.toThrow(
      /string too long/
    );
    const wide = Array.from({ length: 6_000 }, (_, i) => `v${i}`);
    await expect(client.batchGetVariable({ names: wide })).rejects.toThrow(/node limit/);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("credentials are single-flight: concurrent calls share one refresh", async () => {
    let refreshes = 0;
    let release: (value: Credentials) => void = () => {};
    const provider = (): Promise<Credentials> => {
      refreshes += 1;
      return new Promise<Credentials>((resolve) => {
        release = resolve;
      });
    };
    const { fetch, calls } = mockFetch(() => ok());
    const client = new FraudDetectorClient({ fetch, credentials: provider });
    const first = client.getLabels();
    const second = client.getOutcomes();
    const third = client.getModels();
    release({ headers: { Authorization: `Bearer ${SECRET}` }, expiresAt: Date.now() + 60_000 });
    await Promise.all([first, second, third]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    expect(calls[0]?.headers.get("Authorization")).toBe(`Bearer ${SECRET}`);
  });

  test("a failed refresh surfaces no token and rejects once", async () => {
    const provider = (): Promise<Credentials> =>
      Promise.reject(new Error(`refresh failed for Bearer ${SECRET}`));
    const { fetch } = mockFetch(() => ok());
    const client = new FraudDetectorClient({ fetch, credentials: provider, maxRetries: 0 });
    const error = await caughtError(() => client.getLabels());
    expect(error.message).not.toContain(SECRET);
    expect(error.message).toContain("[REDACTED]");
  });

  test("API errors and network errors never echo tokens", async () => {
    const responder = (): Response =>
      new Response(
        JSON.stringify({
          __type: "AccessDeniedException",
          message: `credential Bearer ${SECRET} rejected`,
        }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      );
    const { fetch } = mockFetch(responder);
    const client = new FraudDetectorClient({ fetch, maxRetries: 0 });
    const error = await caughtError(() => client.getLabels());
    expect(error.message).not.toContain(SECRET);

    const networkFetch = (() =>
      Promise.reject(new Error(`connect failed with Bearer ${SECRET}`))) as FetchLike;
    const networkClient = new FraudDetectorClient({ fetch: networkFetch, maxRetries: 0 });
    const networkError = await caughtError(() => networkClient.getLabels());
    expect(networkError.message).not.toContain(SECRET);
    expect(networkError.message).toContain("[REDACTED]");
  });
});

describe("redteam: MCP schema hardening", () => {
  test("MCP tool schemas reject type confusion and hostile shapes", () => {
    const tool = findTool("PutDetector");
    if (tool === undefined) {
      throw new Error("PutDetector tool missing");
    }
    expect(tool.inputSchema.safeParse({ detectorId: "d", eventTypeName: "e" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ detectorId: 1, eventTypeName: "e" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ detectorId: {}, eventTypeName: "e" }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse({ detectorId: "d", eventTypeName: { ["$gt"]: "" } }).success
    ).toBe(false);
    expect(tool.inputSchema.safeParse({ detectorId: ["d"], eventTypeName: "e" }).success).toBe(
      false
    );

    const listTool = findTool("GetRules");
    if (listTool === undefined) {
      throw new Error("GetRules tool missing");
    }
    expect(listTool.inputSchema.safeParse({ detectorId: "d" }).success).toBe(true);
    expect(listTool.inputSchema.safeParse({ detectorId: "d", maxResults: "5" }).success).toBe(
      false
    );
    expect(listTool.inputSchema.safeParse({ detectorId: "d", maxResults: 5.5 }).success).toBe(
      false
    );
  });
});
