/**
 * Hostile red-team regression suite.
 *
 * Every test injects an exploit payload and asserts that it is refused or
 * neutralised: SSRF origin overrides, path traversal, prototype pollution,
 * CRLF header injection, schema denial of service and auth-token leakage.
 */
import { afterEach, describe, expect, test } from "bun:test";
import { IvsClient, createClient, type TokenProvider } from "../src/client";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { appendQuery, resolveSameOrigin } from "../src/url";
import { MAX_DEPTH, assertHeader, assertSafePayload } from "../src/safety";
import type { GetChannelRequest } from "../src/types";
import { jsonResponse, requestAt, startMockServer, type MockServer } from "./mock-server";

const CHANNEL_ARN = "arn:aws:ivs:us-east-1:123456789012:channel/abcdEFG";
const BASE = "https://ivs.us-east-1.amazonaws.com";

let server: MockServer | null = null;

afterEach(() => {
  server?.stop();
  server = null;
});

/** A payload built without any type escape, exactly as an attacker would send it. */
function hostile(json: string): Record<string, unknown> {
  return JSON.parse(json) as Record<string, unknown>;
}

/** Records the URL and headers of every request without touching a socket. */
function recordingFetch(): {
  fetch: typeof globalThis.fetch;
  urls: string[];
  headers: Headers[];
} {
  const urls: string[] = [];
  const headers: Headers[] = [];
  const impl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    urls.push(String(input));
    headers.push(new Headers(init?.headers));
    return jsonResponse({ ok: true });
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, urls, headers };
}

/** A token provider that hands out one recognisable secret. */
const SECRET = "sk-live-super-secret-token-value";
const staticAuth: TokenProvider = {
  current: () => SECRET,
  refresh: async () => SECRET,
};

describe("1. SSRF and origin-override injection", () => {
  test("absolute, protocol-relative and backslash paths never leave the origin", () => {
    const client = createClient();
    expect(() => client.buildUrl("//169.254.169.254/latest/meta-data")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("\\\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/x")).toThrow(/foreign origin/);
    expect(new URL(client.buildUrl("/GetChannel")).origin).toBe(BASE);
  });

  test("a base URL override is honoured only as the origin lock, never as a redirect", () => {
    const url = resolveSameOrigin("http://127.0.0.1:8080", "/GetChannel?next=http://evil.test");
    expect(new URL(url).origin).toBe("http://127.0.0.1:8080");
    expect(new URL(url).hostname).toBe("127.0.0.1");
  });

  test("the MCP handler keeps the configured origin even for a hostile ARN", async () => {
    const mock = startMockServer(() => jsonResponse({ tags: {} }));
    server = mock;
    const client = new IvsClient({ baseUrl: mock.origin });

    await callTool(
      "ListTagsForResource",
      { resourceArn: "http://169.254.169.254/latest/meta-data" },
      client
    );

    const requested = requestAt(mock.requests, 0);
    expect(requested.path.startsWith("/tags/")).toBe(true);
    expect(new URL(`${mock.origin}${requested.path}`).host).toBe(new URL(mock.origin).host);
  });
});

describe("2. Path traversal in path parameters", () => {
  const vectors = ["../../admin", "..%2f..%2fadmin", "%2e%2e/%2e%2e/etc/passwd"];

  for (const vector of vectors) {
    test(`traversal vector ${vector} is refused before any request`, () => {
      const rec = recordingFetch();
      const client = new IvsClient({ fetch: rec.fetch });

      expect(() => client.listTagsForResource(vector)).toThrow(/escapes its segment/);
      expect(() => client.tagResource(vector, { tags: {} })).toThrow(/escapes its segment/);
      expect(rec.urls).toHaveLength(0);
    });
  }

  test("a benign ARN is still encoded into exactly one segment", async () => {
    const rec = recordingFetch();
    const client = new IvsClient({ fetch: rec.fetch });

    await client.listTagsForResource(CHANNEL_ARN);

    const url = new URL(rec.urls[0] ?? BASE);
    expect(url.pathname).toBe(`/tags/${encodeURIComponent(CHANNEL_ARN)}`);
    expect(url.pathname.split("/")).toHaveLength(3);
  });
});

describe("3. Prototype pollution", () => {
  test("a __proto__ body key is refused and Object.prototype stays clean", async () => {
    const rec = recordingFetch();
    const client = new IvsClient({ fetch: rec.fetch });
    const payload = hostile('{"__proto__":{"polluted":true}}') as unknown as GetChannelRequest;

    await expect(client.getChannel(payload)).rejects.toThrow(/prototype-polluting/);
    expect(rec.urls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype payloads are refused in nested MCP input", async () => {
    const payload = hostile('{"arn":"x","tags":{"constructor":{"prototype":{"z":1}}}}');

    expect(() => assertSafePayload(payload)).toThrow(/prototype-polluting/);
    await expect(callTool("TagResource", payload)).rejects.toThrow();
  });

  test("query keys that walk a prototype are refused by appendQuery", () => {
    const params = hostile('{"__proto__":"x"}') as Record<string, string>;
    expect(() => appendQuery("/tags/x", params)).toThrow(/prototype-polluting/);
  });

  test("the MCP schema is strict, so inherited and unknown keys never pass", () => {
    const tool = findTool("GetChannel");
    expect(tool?.inputSchema.safeParse({ arn: CHANNEL_ARN, toString: "x" }).success).toBe(false);
    expect(tool?.inputSchema.safeParse(hostile('{"arn":"x","__proto__":{"y":1}}')).success).toBe(
      false
    );
  });
});

describe("4. CRLF and header injection", () => {
  test("a custom header carrying CRLF is refused before the request", async () => {
    const rec = recordingFetch();
    const client = new IvsClient({ fetch: rec.fetch });

    await expect(
      client.getChannel({ arn: CHANNEL_ARN }, { headers: { "X-Trace": "a\r\nX-Evil: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(rec.urls).toHaveLength(0);
  });

  test("an injected Authorization header cannot smuggle a second request", () => {
    expect(() => assertHeader("Authorization", `Bearer ${SECRET}\r\nHost: evil.test`)).toThrow(
      /control characters/
    );
    expect(() => assertHeader("Bad Header", "x")).toThrow(/invalid header name/);
    expect(() => assertHeader("X-Ok", "plain value")).not.toThrow();
  });

  test("a caller header can never contain a CRLF, even for Authorization", async () => {
    const rec = recordingFetch();
    const client = new IvsClient({ fetch: rec.fetch, auth: staticAuth });

    await expect(
      client.listStreams({}, { headers: { Authorization: "Bearer attacker\r\nX-Evil: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(rec.urls).toHaveLength(0);

    await client.listStreams({}, { headers: { Authorization: "Bearer attacker" } });
    expect(rec.headers[0]?.get("Authorization")).toBe("Bearer attacker");
  });
});

describe("5. ReDoS, oversized and deep payloads", () => {
  test("a deeply nested payload is refused quickly instead of exhausting the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < MAX_DEPTH + 5; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    expect(() => assertSafePayload(deep)).toThrow(/oversized or too deeply nested/);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("an oversized array payload is refused by the schema bound", async () => {
    const huge = { arns: Array.from({ length: 20_000 }, () => "a") };
    await expect(callTool("BatchGetChannel", huge)).rejects.toThrow();
  });

  test("a classic ReDoS string is rejected by the linear channel-name regex", () => {
    const evil = `${"a".repeat(50_000)}!`;
    const schema = findTool("CreateChannel")?.inputSchema;
    const started = Date.now();
    expect(schema?.safeParse({ name: evil }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("every generated MCP schema is strict and rejects unknown keys", () => {
    for (const tool of MCP_TOOLS) {
      const result = tool.inputSchema.safeParse({ unexpectedField: "x" });
      expect(result.success).toBe(false);
    }
  });
});

describe("6. Auth token leakage and refresh races", () => {
  test("a failing request never leaks the token in the error message", async () => {
    const mock = startMockServer(() => jsonResponse({ message: "denied" }, 403));
    server = mock;
    const client = new IvsClient({ baseUrl: mock.origin, auth: staticAuth, maxRetries: 0 });

    let message = "";
    try {
      await client.listStreams({});
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).not.toContain(SECRET);
    expect(message).toContain("403");
  });

  test("concurrent 401s collapse into one refresh and never reuse the stale token", async () => {
    let issued = 0;
    const mock = startMockServer((request) =>
      request.headers.get("Authorization") === "Bearer token-1"
        ? jsonResponse({ message: "expired" }, 401)
        : jsonResponse({ streams: [] })
    );
    server = mock;
    const auth: TokenProvider = {
      current: () => undefined,
      refresh: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
      invalidate: () => undefined,
    };
    const client = new IvsClient({ baseUrl: mock.origin, auth, maxRetries: 2 });

    await Promise.all([client.listStreams({}), client.listStreams({}), client.listStreams({})]);

    expect(issued).toBe(2);
    const last = requestAt(mock.requests, mock.requests.length - 1);
    expect(last.headers.get("Authorization")).toBe("Bearer token-2");
  });

  test("MCP error messages are scrubbed of secret-looking input values", async () => {
    const mock = startMockServer(() => jsonResponse({ message: "boom" }, 400));
    server = mock;
    const client = new IvsClient({ baseUrl: mock.origin, maxRetries: 0 });

    let message = "";
    try {
      await callTool(
        "ImportPlaybackKeyPair",
        { publicKeyMaterial: SECRET, name: "bad name!" },
        client
      );
    } catch (error) {
      message = error instanceof Error ? error.message : String(error);
    }

    expect(message).not.toContain(SECRET);
  });
});
