/**
 * Hostile red-team exploit regression suite.
 *
 * Each test performs a real attack against the SDK or the MCP server and
 * asserts that the attack is refused or neutralised: nothing reaches the
 * network, no prototype is polluted, no credential escapes into an error.
 */
import { describe, expect, test } from "bun:test";
import { ApiError, DaniWebClient, MCP_TOOLS, callTool, findTool } from "../src/index";
import type { QueryParams } from "../src/index";
import { LIMITS, assertSafeKey, decodePercent, redactSecret } from "../src/security";

interface Recorded {
  readonly body: string;
  readonly headers: Headers;
  readonly method: string;
  readonly url: string;
}

type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

function asFetch(impl: FetchLike): typeof globalThis.fetch {
  return impl as unknown as typeof globalThis.fetch;
}

/** A recording fetch double returning a fixed response. */
function createMockFetch(status = 200, payload: unknown = { data: [], success: true }): {
  fetch: typeof globalThis.fetch;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const impl: FetchLike = async (input, init) => {
    const headers = new Headers(init?.headers);
    let body = "";
    const raw = init?.body;
    if (typeof raw === "string") {
      body = raw;
    } else if (raw instanceof URLSearchParams) {
      body = raw.toString();
    } else if (typeof FormData !== "undefined" && raw instanceof FormData) {
      const parts: string[] = [];
      for (const [key, value] of raw.entries()) parts.push(`${key}=${String(value)}`);
      body = parts.join("&");
    }
    calls.push({ body, headers, method: init?.method ?? "GET", url: String(input) });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: asFetch(impl), calls };
}

/** Build hostile input without a type suppression directive. */
function hostile(json: string): QueryParams {
  return JSON.parse(json) as unknown as QueryParams;
}

describe("redteam: SSRF and origin override", () => {
  test("origin override in a path parameter is refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(client.getUsersById("//evil.example/steal")).rejects.toThrow("Unsafe path parameter");
    expect(mock.calls.length).toBe(0);
  });

  test("absolute URL in a path parameter cannot retarget the request", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(client.deleteWebhooks("https://evil.example/hook")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getMessages("user@evil.example")).resolves.toBeDefined();
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.url).toBe("https://www.daniweb.com/connect/api/v4/messages/user%40evil.example");
  });

  test("non-HTTP protocol origins are refused before fetch", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ baseUrl: "file:///etc/passwd", fetch: mock.fetch });
    await expect(client.getIndustries()).rejects.toThrow("Unsupported protocol");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: path traversal", () => {
  test("plain, percent-encoded and double-encoded traversal is refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    for (const attack of ["../../etc/passwd", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "..\\windows\\system32"]) {
      await expect(client.getGroupsById(attack)).rejects.toThrow("Unsafe path parameter");
    }
    expect(mock.calls.length).toBe(0);
  });

  test("encoded separators and control bytes are refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(client.getGroupsById("a%2Fb")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getGroupsById("a\u0000b")).rejects.toThrow("Unsafe path parameter");
    await expect(client.getGroupsById("x".repeat(LIMITS.pathParam + 1))).rejects.toThrow("Path parameter too long");
    expect(mock.calls.length).toBe(0);
  });

  test("decodePercent resolves nested encodings", () => {
    expect(decodePercent("%252e%252e")).toBe("..");
    expect(decodePercent("%2e%2e")).toBe("..");
    expect(decodePercent("plain")).toBe("plain");
    expect(decodePercent("%E0%A4%A")).toBe("%E0%A4%A");
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting query keys are refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    for (const key of ["__proto__", "constructor", "prototype"]) {
      await expect(client.getApps(hostile(`{"${key}":{"polluted":true}}`))).rejects.toThrow(
        "Unsafe parameter name",
      );
    }
    expect(mock.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting form keys and nested JSON bodies are refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(client.postMarkdown(hostile('{"__proto__":{"isAdmin":true},"text_raw":"hi"}'))).rejects.toThrow(
      "Unsafe parameter name",
    );
    const nested = JSON.parse('{"outer":{"constructor":{"prototype":{"isAdmin":true}}}}');
    await expect(
      client.request({ method: "POST", path: "/markdown", operationId: "postMarkdown" }, { body: nested }),
    ).rejects.toThrow("Unsafe parameter name");
    expect(mock.calls.length).toBe(0);
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  test("the MCP surface rejects polluting arguments", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(callTool(client, "apps_list", hostile('{"__proto__":{"polluted":1}}'))).rejects.toThrow(
      "Unsafe parameter name",
    );
    expect(assertSafeKey("normal_key")).toBe("normal_key");
    expect(() => assertSafeKey("__proto__")).toThrow("Unsafe parameter name");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF in a custom header value is refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch, headers: { "X-Trace": "ok\r\nX-Injected: 1" } });
    await expect(client.getGroups()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });

  test("CRLF and NUL in a per-call header value is refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(client.getGroups(undefined, { headers: { "X-Trace": "a\nb" } })).rejects.toThrow(
      "Invalid CRLF sequence",
    );
    await expect(client.getGroups(undefined, { headers: { "X-Trace": "a\u0000b" } })).rejects.toThrow(
      "Invalid CRLF sequence",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("malformed or forbidden header names are refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    await expect(client.getGroups(undefined, { headers: { "Bad Name": "x" } })).rejects.toThrow("Invalid header name");
    await expect(client.getGroups(undefined, { headers: { Host: "evil.example" } })).rejects.toThrow(
      "Forbidden header name",
    );
    expect(mock.calls.length).toBe(0);
  });

  test("CRLF inside the bearer token is refused", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ token: "abc\r\nX-Injected: 1", fetch: mock.fetch });
    await expect(client.getGroups()).rejects.toThrow("Invalid CRLF sequence");
    expect(mock.calls.length).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized scalar arguments are rejected by the Zod schemas", () => {
    const tool = findTool("markdown_parse");
    expect(tool).toBeDefined();
    const oversized = "a".repeat(LIMITS.stringValue + 1);
    expect(tool?.inputSchema.safeParse({ text_raw: oversized }).success).toBe(false);
    expect(tool?.inputSchema.safeParse({ text_raw: "ok" }).success).toBe(true);
  });

  test("deeply nested arguments are rejected instead of recursing", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    let nested: unknown = { text_raw: "hi" };
    for (let i = 0; i < LIMITS.depth + 4; i += 1) nested = { wrapper: nested };
    await expect(callTool(client, "markdown_parse", nested)).rejects.toThrow("Input nesting too deep");
    expect(mock.calls.length).toBe(0);
  });

  test("oversized argument graphs are rejected before validation", async () => {
    const mock = createMockFetch();
    const client = new DaniWebClient({ fetch: mock.fetch });
    const wide: string[] = [];
    for (let i = 0; i < LIMITS.nodes + 1; i += 1) wide.push("x");
    await expect(callTool(client, "users_invites_create", { "emails[]": wide })).rejects.toThrow();

    const huge: Record<string, string> = {};
    for (let i = 0; i < 200; i += 1) huge[`k_${i}`] = "v".repeat(1000);
    await expect(callTool(client, "markdown_parse", huge)).rejects.toThrow();
    expect(mock.calls.length).toBe(0);
  });

  test("linear-time key validation on adversarial input", () => {
    const started = Date.now();
    const evil = `${"a".repeat(50_000)}!`;
    expect(() => assertSafeKey(evil)).toThrow("Invalid parameter name length");
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: credential leakage and OAuth refresh races", () => {
  test("the bearer token is scrubbed from server error messages", async () => {
    const secret = "tok_live_9f8e7d6c5b4a";
    const mock = createMockFetch(401, { error: `Invalid credentials for ${secret}` });
    const client = new DaniWebClient({ token: secret, fetch: mock.fetch, maxRetries: 0 });
    let captured: unknown;
    try {
      await client.getUsersMe();
    } catch (error) {
      captured = error;
    }
    expect(captured).toBeInstanceOf(ApiError);
    const message = (captured as ApiError).message;
    expect(message).not.toContain(secret);
    expect(message).toContain("[REDACTED]");
  });

  test("redactSecret leaves short values untouched", () => {
    expect(redactSecret("plain message", undefined)).toBe("plain message");
    expect(redactSecret("plain message", "abc")).toBe("plain message");
    expect(redactSecret("token abcdef here", "abcdef")).toBe("token [REDACTED] here");
  });

  test("concurrent calls share exactly one token refresh", async () => {
    const mock = createMockFetch();
    let refreshes = 0;
    const provider = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "shared-token";
    };
    const client = new DaniWebClient({ token: provider, fetch: mock.fetch });
    const results = await Promise.all([
      client.getWebhooks(),
      client.getIndustries(),
      client.getUsersMe(),
      client.getGroups(),
    ]);
    expect(results.length).toBe(4);
    expect(refreshes).toBe(1);
    for (const call of mock.calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer shared-token");
    }
  });

  test("a failing refresh is retried by the next call and never caches a rejection", async () => {
    const mock = createMockFetch();
    let attempts = 0;
    const provider = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) throw new Error("refresh failed");
      return "fresh-token";
    };
    const client = new DaniWebClient({ token: provider, fetch: mock.fetch });
    await expect(client.getWebhooks()).rejects.toThrow("refresh failed");
    await expect(client.getIndustries()).resolves.toBeDefined();
    expect(attempts).toBe(2);
    expect(mock.calls.length).toBe(1);
    expect(mock.calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });

  test("every MCP schema is strict about unknown fields", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unknown_field: true }).success).toBe(false);
    }
  });
});
