import { describe, expect, test } from "bun:test";
import { LakeFormationClient, type JsonObject } from "../src/client";
import { MAX_BODY_DEPTH, MAX_STRING_LENGTH, redactSecrets, safeBody } from "../src/guard";
import { callTool, findTool, toRequestBody } from "../src/mcp";
import { appendQuery, expandPath, resolveSameOrigin, setSafeHeader } from "../src/url";

const BASE = "https://lakeformation.us-east-1.amazonaws.com";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
}

/** Records every request the client would have sent, without any network. */
function recordingClient(config: { token?: string } = {}): {
  client: LakeFormationClient;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
    calls.push({
      url,
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const client = new LakeFormationClient({
    baseUrl: BASE,
    fetch: fetchImpl as typeof globalThis.fetch,
    tokenProvider:
      config.token === undefined
        ? undefined
        : { getToken: async () => ({ token: config.token ?? "", expiresAt: Date.now() + 60_000 }) },
  });
  return { client, calls };
}

/** Resolves `path`, or reports the refusal: either way the origin is never escaped. */
function outcome(path: string): { refused: boolean; url: string } {
  try {
    return { refused: false, url: new URL(path, BASE).toString() };
  } catch {
    return { refused: true, url: "" };
  }
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and backslash paths never leave the configured origin", () => {
    const { client } = recordingClient();
    for (const hostile of [
      "//evil.example.com/steal",
      "/\\evil.example.com/steal",
      "/\u0000evil.example.com",
    ]) {
      expect(() => client.buildUrl(hostile)).toThrow(/foreign origin/);
    }
    for (const hostile of ["https://evil.example.com/steal", "/%2F%2Fevil.example.com/steal"]) {
      const built = client.buildUrl(hostile);
      expect(new URL(built).origin).toBe(new URL(BASE).origin);
      expect(built).not.toContain("evil.example.com/steal#");
    }
    expect(client.buildUrl("/ListLFTags")).toBe(`${BASE}/ListLFTags`);
    expect(outcome("//evil.example.com").url).toBe("https://evil.example.com/");
  });

  test("resolveSameOrigin rejects a base URL whose path could be escaped", () => {
    expect(() => resolveSameOrigin(BASE, "//169.254.169.254/latest/meta-data")).toThrow(
      /foreign origin/
    );
    expect(resolveSameOrigin(BASE, "/GetDataLakeSettings")).toBe(`${BASE}/GetDataLakeSettings`);
  });
});

describe("redteam: path traversal", () => {
  test("dot segments and separators are refused, encoded dots stay neutralised", () => {
    for (const hostile of ["..", "../..", "a/../b", "a/b", "a\\b", "a\u000d\u000ab"]) {
      expect(() => expandPath("/tags/{tagKey}", { tagKey: hostile })).toThrow(
        /Invalid path parameter/
      );
    }
    const encoded = expandPath("/tags/{tagKey}", { tagKey: "%2e%2e" });
    expect(encoded).toBe("/tags/%252e%252e");
    expect(decodeURIComponent(encoded.slice("/tags/".length))).toBe("%2e%2e");
    expect(expandPath("/tags/{tagKey}", { tagKey: "a b" })).toBe("/tags/a%20b");
  });
});

describe("redteam: prototype pollution", () => {
  test("a parsed __proto__ payload cannot pollute Object.prototype", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"TagKey":"dept"}') as JsonObject;
    const sanitized = safeBody(hostile) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.getPrototypeOf(sanitized)).toBe(Object.prototype);
    expect(Object.prototype.hasOwnProperty.call(sanitized, "__proto__")).toBe(false);
    expect(sanitized.TagKey).toBe("dept");
  });

  test("constructor.prototype payloads are dropped from request bodies", () => {
    const hostile = JSON.parse(
      '{"constructor":{"prototype":{"polluted":true}},"TagValues":["a"]}'
    ) as JsonObject;
    const sanitized = safeBody(hostile) as Record<string, unknown>;
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(sanitized, "constructor")).toBe(false);
    expect(Object.getOwnPropertyNames(sanitized)).toEqual(["TagValues"]);
    expect(sanitized.TagValues).toEqual(["a"]);
  });

  test("toRequestBody refuses prototype keys instead of assigning them", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    expect(() => toRequestBody(hostile)).toThrow(/unsafe object key/);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(toRequestBody({ TagKey: "dept" })).toEqual({ TagKey: "dept" });
  });

  test("appendQuery refuses a __proto__ query key", () => {
    const hostile = JSON.parse('{"__proto__":"x","NextToken":"n"}') as Record<string, string>;
    expect(() => appendQuery("/ListLFTags", hostile)).toThrow(/unsafe object key/);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values carrying CRLF are refused and the token is not echoed", () => {
    const headers = new Headers();
    expect(() => setSafeHeader(headers, "Authorization", "Bearer abc\r\nX-Evil: 1")).toThrow(
      /Refusing invalid value for header Authorization/
    );
    expect(headers.get("X-Evil")).toBeNull();
  });

  test("invalid header names are refused", () => {
    const headers = new Headers();
    expect(() => setSafeHeader(headers, "X-Evil\r\nHost", "1")).toThrow(/invalid header name/);
  });

  test("a custom header with a newline never reaches the transport", async () => {
    const { client, calls } = recordingClient();
    await expect(
      client.getDataLakeSettings({}, { headers: { "X-Custom": "value\nInjected: yes" } })
    ).rejects.toThrow(/invalid value for header X-Custom/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deeply nested bodies are refused before serialisation", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i <= MAX_BODY_DEPTH + 2; i += 1) {
      deep = { nested: deep };
    }
    expect(() => safeBody(deep)).toThrow(/deeply nested request body/);
  });

  test("oversized strings and non-finite numbers are refused", () => {
    expect(() => safeBody({ blob: "x".repeat(MAX_STRING_LENGTH + 1) })).toThrow(/oversized string/);
    expect(() => safeBody({ n: Number.POSITIVE_INFINITY })).toThrow(/non-finite number/);
  });

  test("Zod schemas reject hostile shapes quickly", () => {
    const tool = findTool("GetQueryState");
    expect(tool).toBeDefined();
    const started = Date.now();
    const result = tool?.inputSchema.safeParse({ QueryId: `${"a".repeat(4096)}` });
    expect(result?.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);

    const tagTool = findTool("CreateLFTag");
    expect(tagTool?.inputSchema.safeParse({ TagKey: "dept", TagValues: [] }).success).toBe(false);
    expect(
      tagTool?.inputSchema.safeParse(JSON.parse('{"TagKey":"d","TagValues":["v"],"__proto__":{}}'))
        .success
    ).toBe(false);
  });

  test("callTool refuses an oversized payload before any network call", async () => {
    const { client, calls } = recordingClient();
    await expect(
      callTool(
        "GetTemporaryGlueTableCredentials",
        { TableArn: "x".repeat(MAX_STRING_LENGTH + 1) },
        client
      )
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("redactSecrets scrubs bearer tokens and long credentials", () => {
    const token = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.c2lnbmF0dXJlLXZhbHVl";
    const message = redactSecrets(`request failed with Bearer ${token}`);
    expect(message).not.toContain(token);
    expect(message).toContain("[redacted]");
  });

  test("the provider token is sent once and never appears in an error message", async () => {
    const secret = "session-token-that-must-not-leak";
    const calls: RecordedCall[] = [];
    const fetchImpl = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls.push({ url: String(input), headers: new Headers(init?.headers), body: undefined });
      throw new Error("network down");
    };
    const client = new LakeFormationClient({
      baseUrl: BASE,
      fetch: fetchImpl as typeof globalThis.fetch,
      maxRetries: 0,
      tokenProvider: { getToken: async () => ({ token: secret, expiresAt: Date.now() + 60_000 }) },
    });

    let caught: unknown;
    try {
      await client.getDataLakeSettings({});
    } catch (error) {
      caught = error;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(String((caught as Error).message)).not.toContain(secret);
    expect(calls[0]?.headers.get("Authorization")).toBe(secret);
  });

  test("concurrent callers share one refresh even when it rejects", async () => {
    let refreshes = 0;
    const racing = new LakeFormationClient({
      baseUrl: BASE,
      fetch: (async () => new Response("{}", { status: 200 })) as unknown as typeof globalThis.fetch,
      tokenProvider: {
        async getToken() {
          refreshes += 1;
          await new Promise((resolve) => setTimeout(resolve, 5));
          throw new Error("STS denied");
        },
      },
    });

    const settled = await Promise.allSettled([
      racing.getDataLakeSettings({}),
      racing.listResources({}),
      racing.listLFTags({}),
    ]);

    expect(settled.every((entry) => entry.status === "rejected")).toBe(true);
    expect(refreshes).toBe(1);
  });

  test("a token with CRLF is refused instead of being smuggled into the request", async () => {
    const { client, calls } = recordingClient({ token: "abc\r\nX-Injected: 1" });
    await expect(client.getDataLakeSettings({})).rejects.toThrow(
      /invalid value for header Authorization/
    );
    expect(calls).toHaveLength(0);
  });
});
