import { describe, expect, test } from "bun:test";
import {
  AmplifyClient,
  AmplifyApiError,
  buildHeaders,
  createClient,
  fillPath,
  resolveSameOrigin,
  type CreateAppRequest,
  type JsonObject,
} from "../src/client";
import { MCP_TOOLS, callTool, findTool, isDomainName } from "../src/mcp";
import {
  MAX_INPUT_STRING,
  TokenRefresher,
  assertBoundedInput,
  assertSafeHeader,
  collectSecrets,
  redactSecrets,
  sanitizePayload,
  scrubSecrets,
} from "../src/security";

interface RecordedCall {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(responder: (call: RecordedCall) => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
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

/** Builds a nested object of the given depth without recursion. */
function nested(depth: number): Record<string, unknown> {
  const root: Record<string, unknown> = {};
  let cursor = root;
  for (let i = 0; i < depth; i += 1) {
    const child: Record<string, unknown> = {};
    cursor.child = child;
    cursor = child;
  }
  return root;
}

const BASE = "https://amplify.us-east-1.amazonaws.com";

describe("redteam: SSRF and origin override", () => {
  test("refuses absolute, protocol-relative, backslash and userinfo origin overrides", () => {
    const client = createClient();
    expect(() => client.buildUrl("https://evil.example.com/apps")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("//evil.example.com/apps")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("/\\evil.example.com/apps")).toThrow(/foreign origin/);
    expect(() => client.buildUrl("https://user:pass@amplify.us-east-1.amazonaws.com/apps")).toThrow(
      /foreign origin/
    );
    expect(() => resolveSameOrigin("https://user:pass@amplify.us-east-1.amazonaws.com", "/apps")).toThrow(
      /foreign origin/
    );
    expect(resolveSameOrigin(BASE, "/apps")).toBe(`${BASE}/apps`);
  });

  test("keeps the request on the service origin even for encoded path values", async () => {
    const { fetch, calls } = mockFetch(() => json({ branch: {} }));
    const client = new AmplifyClient({ fetch });
    await client.getBranch("d1abcdefghijkl", "feature%2Fx");
    const call = calls[0];
    expect(call).toBeDefined();
    expect(new URL(call?.url ?? "").origin).toBe(BASE);
    expect(call?.url).toBe(`${BASE}/apps/d1abcdefghijkl/branches/feature%252Fx`);
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments in raw, encoded and double-encoded form", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new AmplifyClient({ fetch });
    const hostile = [
      "../../admin",
      "..%2f..%2fadmin",
      "%2e%2e%2fadmin",
      "%252e%252e%252fadmin",
      "..\\..\\admin",
      "main/../..",
      "main\u0000/../../etc",
    ];
    for (const value of hostile) {
      await expect(client.getBranch("d1abcdefghijkl", value)).rejects.toThrow(/Unsafe path parameter/);
    }
    expect(calls).toHaveLength(0);
  });

  test("rejects encoded dot segments and control characters in fillPath", () => {
    expect(() => fillPath("/apps/{appId}", { appId: "..%2F..%2Fadmin" })).toThrow(/Unsafe path parameter/);
    expect(() => fillPath("/apps/{appId}", { appId: "%2e%2e" })).toThrow(/Unsafe path parameter/);
    expect(() => fillPath("/apps/{appId}", { appId: "a\r\nb" })).toThrow(/Unsafe path parameter/);
    expect(fillPath("/apps/{appId}", { appId: "feature/x" })).toBe("/apps/feature%2Fx");
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ and constructor.prototype from request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ app: { appId: "d1abcdefghijkl" } }));
    const client = new AmplifyClient({ fetch });
    const body = JSON.parse(
      '{"name":"demo","__proto__":{"polluted":true},"nested":{"constructor":{"prototype":{"polluted":true}}}}'
    ) as unknown as CreateAppRequest;

    await client.createApp(body);

    const sent = JSON.parse(calls[0]?.body ?? "{}") as JsonObject;
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    const nestedSent = sent.nested as JsonObject;
    expect(Object.prototype.hasOwnProperty.call(nestedSent, "constructor")).toBe(false);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
    expect(sanitizePayload(body).name).toBe("demo");
  });

  test("MCP schemas refuse prototype-polluting input", () => {
    const tool = findTool("TagResource");
    expect(tool).toBeDefined();
    const hostile = JSON.parse(
      '{"resourceArn":"arn:aws:amplify:us-east-1:1:apps/d1","tags":{"__proto__":{"polluted":true}}}'
    ) as JsonObject;
    expect(tool?.inputSchema.safeParse(hostile).success).toBe(false);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF, NUL and control characters in header values", () => {
    expect(() => assertSafeHeader("Authorization", "token\r\nX-Injected: 1")).toThrow(/Unsafe header/);
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow(/Unsafe header/);
    expect(() => assertSafeHeader("X-Test", "a\u0000b")).toThrow(/Unsafe header/);
    expect(() => assertSafeHeader("Bad Header", "ok")).toThrow(/Unsafe header name/);
    expect(() => buildHeaders([["Authorization", "ok\r\nX-Injected: 1"]])).toThrow(/Unsafe header/);
    expect(buildHeaders([["Authorization", "AWS4-HMAC-SHA256"]])).toBeInstanceOf(Headers);
  });

  test("refuses hostile headers before any network call", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    await expect(
      (async () => {
        const client = new AmplifyClient({
          fetch,
          headers: { Authorization: "token\r\nX-Injected: 1" },
        });
        await client.getApp("d1abcdefghijkl");
      })()
    ).rejects.toThrow(/Unsafe header/);

    const client = new AmplifyClient({ fetch });
    await expect(
      client.getApp("d1abcdefghijkl", { headers: { "X-Trace": "a\nb" } })
    ).rejects.toThrow(/Unsafe header/);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("domain validation stays linear on hostile hyphen runs", () => {
    const hostile = `${"-".repeat(5000)}a${".".repeat(5000)}`;
    const started = Date.now();
    expect(isDomainName(hostile)).toBe(false);
    expect(isDomainName("example.com")).toBe(true);
    expect(isDomainName("-bad.example.com")).toBe(false);
    expect(isDomainName(`${"a.".repeat(2000)}com`)).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("refuses oversized strings", () => {
    expect(() => assertBoundedInput({ value: "x".repeat(MAX_INPUT_STRING + 1) })).toThrow(/string length/);
  });

  test("refuses oversized node counts", () => {
    const wide = Object.fromEntries(Array.from({ length: 60_000 }, (_v, i) => [`k${i}`, i]));
    expect(() => assertBoundedInput(wide)).toThrow(/maximum size/);
  });

  test("refuses deep nesting in bounded input and MCP schemas", async () => {
    expect(() => assertBoundedInput(nested(200))).toThrow(/nesting depth/);
    const tool = findTool("GetApp");
    expect(tool?.inputSchema.safeParse({ appId: "d1abcdefghijkl", extra: nested(200) }).success).toBe(false);
    await expect(callTool("GetApp", nested(200))).rejects.toThrow(/nesting depth/);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("never echoes the credential in error messages or bodies", async () => {
    const secret = "Bearer s3cr3t-token-value-123456";
    const { fetch } = mockFetch(() =>
      json({ message: `denied for ${secret}`, token: secret }, 401)
    );
    const client = new AmplifyClient({ fetch, headers: { Authorization: secret }, maxRetries: 0 });

    let caught: unknown;
    try {
      await client.getApp("d1abcdefghijkl");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AmplifyApiError);
    const apiError = caught as AmplifyApiError;
    expect(apiError.message).not.toContain("s3cr3t-token-value-123456");
    expect(JSON.stringify(apiError.body)).not.toContain("s3cr3t-token-value-123456");
    expect(apiError.status).toBe(401);
    expect(scrubSecrets(`failed ${secret}`, [secret])).not.toContain("s3cr3t-token-value-123456");
    expect(redactSecrets({ token: secret }, [secret])).toEqual({ token: "[redacted]" });
  });

  test("redacts the token embedded in a Bearer authorization header", async () => {
    const token = "rotated-token-abcdef123456";
    const { fetch } = mockFetch(() =>
      json({ message: `denied for ${token}`, token }, 401)
    );
    const client = new AmplifyClient({
      fetch,
      headers: { Authorization: `Bearer ${token}` },
      maxRetries: 0,
    });

    let caught: unknown;
    try {
      await client.getApp("d1abcdefghijkl");
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(AmplifyApiError);
    const apiError = caught as AmplifyApiError;
    expect(apiError.message).not.toContain(token);
    expect(JSON.stringify(apiError.body)).not.toContain(token);
    expect(collectSecrets([["Authorization", `Bearer ${token}`]])).toContain(token);
  });

  test("concurrent refreshes share exactly one exchange", async () => {
    let exchanges = 0;
    const refresher = new TokenRefresher(async () => {
      exchanges += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${exchanges}`;
    });

    const results = await Promise.all(Array.from({ length: 8 }, () => refresher.refresh()));

    expect(exchanges).toBe(1);
    expect(new Set(results).size).toBe(1);
    expect(refresher.inFlight).toBe(false);
  });

  test("a failed exchange is not cached, so a later refresh retries", async () => {
    let attempts = 0;
    const refresher = new TokenRefresher(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("exchange failed");
      }
      return "token-ok";
    });

    await expect(refresher.refresh()).rejects.toThrow(/exchange failed/);
    await expect(refresher.refresh()).resolves.toBe("token-ok");
    expect(attempts).toBe(2);
  });

  test("client exposes single-flight refresh and refuses it when unconfigured", async () => {
    let exchanges = 0;
    const client = new AmplifyClient({
      tokenExchange: async () => {
        exchanges += 1;
        return "token-1";
      },
    });
    const results = await Promise.all([client.refreshToken(), client.refreshToken()]);
    expect(exchanges).toBe(1);
    expect(results).toEqual(["token-1", "token-1"]);
    expect(() => createClient().refreshToken()).toThrow(/No token exchange configured/);
    expect(MCP_TOOLS.length).toBeGreaterThan(0);
  });
});
