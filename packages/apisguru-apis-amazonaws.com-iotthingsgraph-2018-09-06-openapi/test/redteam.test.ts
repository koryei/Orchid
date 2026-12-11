import { describe, expect, test } from "bun:test";
import {
  SDK_ENDPOINTS,
  ThingsGraphApiError,
  ThingsGraphClient,
  appendQuery,
  backoffMs,
  createClient,
  resolveSameOrigin,
  type GetEntitiesInput,
  type JsonObject,
} from "../src/client";
import {
  assertHeaderSafe,
  assertInputBudget,
  assertSafePathParam,
  assertSafeQueryValue,
  normalizeBaseUrl,
  redactSecrets,
  sanitizeHeaders,
  sanitizeJsonValue,
} from "../src/hardening";
import { MCP_TOOLS, callTool, findTool } from "../src/mcp";
import { OAuthTokenManager, createOAuthFetch } from "../src/oauth";

const BASE = "https://iotthingsgraph.us-east-1.amazonaws.com";
const DEVICE_URN = "urn:tdm:us-east-1/123456789012/default:device:LightBulb";

interface RecordedCall {
  url: string;
  headers: Headers;
  body: string | undefined;
  authorization: string | null;
}

function mockFetch(responder: (call: RecordedCall) => Response): {
  fetch: typeof globalThis.fetch;
  calls: RecordedCall[];
} {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const url =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.toString()
          : (input as Request).url;
    const headers = new Headers(init?.headers);
    const call: RecordedCall = {
      url,
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
      authorization: headers.get("Authorization"),
    };
    calls.push(call);
    return responder(call);
  };
  return { fetch: impl as unknown as typeof globalThis.fetch, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/x-amz-json-1.1" },
  });
}

function nested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { child: value };
  }
  return value;
}

/** Body that is hostile at runtime but typed as a legal request payload. */
function hostileBody(raw: string): GetEntitiesInput {
  return JSON.parse(raw) as unknown as GetEntitiesInput;
}

describe("redteam: SSRF and origin override", () => {
  test("absolute, protocol-relative and encoded origin overrides are refused", () => {
    const client = createClient();
    for (const path of [
      "https://evil.example.com/#X-Amz-Target=Op",
      "//evil.example.com/#X-Amz-Target=Op",
      "\\\\evil.example.com/#X-Amz-Target=Op",
      "/%2f%2fevil.example.com#X-Amz-Target=Op",
      "/\r\nHost: evil.example.com#X-Amz-Target=Op",
    ]) {
      expect(() => client.buildUrl(path)).toThrow(/foreign origin/);
    }
    expect(resolveSameOrigin(BASE, "/#X-Amz-Target=Op")).toBe(`${BASE}/#X-Amz-Target=Op`);
  });

  test("base URL configuration cannot smuggle credentials, schemes or CRLF", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow(/non-HTTP/);
    expect(() => createClient({ baseUrl: "https://user:pass@evil.example.com" })).toThrow(
      /embedded credentials/
    );
    expect(() => createClient({ baseUrl: `${BASE}\r\nHost: evil` })).toThrow(/control characters/);
    expect(normalizeBaseUrl(`${BASE}///`)).toBe(BASE);
  });
});

describe("redteam: path traversal in parameters", () => {
  test("path parameters carrying traversal are refused", () => {
    for (const value of ["../etc/passwd", "..%2f..%2fetc", "%2e%2e/secret", "a/b", "a\\b", ".."]) {
      expect(() => assertSafePathParam("id", value)).toThrow();
    }
    expect(assertSafePathParam("id", "LightBulb")).toBe("LightBulb");
    expect(assertSafePathParam("id", "urn:tdm:us-east-1:device:Light")).toBe(
      "urn:tdm:us-east-1:device:Light"
    );
  });

  test("query values refuse traversal and CRLF but keep opaque tokens", () => {
    for (const value of ["../secret", "%2e%2e/secret", "a\r\nHost: evil", "a\\b"]) {
      expect(() => assertSafeQueryValue("nextToken", value)).toThrow();
    }
    expect(assertSafeQueryValue("nextToken", "tok+/en==")).toBe("tok+/en==");
    expect(() => appendQuery("/#T", { nextToken: "../../secret" })).toThrow(/traversal/);
    expect(appendQuery("/#T", { nextToken: "plain-token" })).toBe("/?nextToken=plain-token#T");
  });

  test("malformed operation ids never reach the target header", () => {
    const client = createClient();
    expect(() => client.operationPath("GetEntities\r\nHost: evil")).toThrow(/malformed/);
    expect(() => client.operationPath("../../GetEntities")).toThrow(/malformed/);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys are refused in payloads", () => {
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as JsonObject;
    expect(() => sanitizeJsonValue(hostile)).toThrow(/unsafe object key/);
    const nestedHostile = JSON.parse('{"a":{"constructor":{"prototype":{"x":1}}}}') as JsonObject;
    expect(() => sanitizeJsonValue(nestedHostile)).toThrow(/unsafe object key/);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("a client request refuses a polluting body before touching the network", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ThingsGraphClient({ fetch });
    await expect(
      client.getEntities(hostileBody('{"ids":[],"__proto__":{"admin":true}}'))
    ).rejects.toThrow(/unsafe object key/);
    expect(calls).toHaveLength(0);
  });

  test("clean payloads pass through unchanged and keep their own prototype", () => {
    const clean = sanitizeJsonValue({ ids: [DEVICE_URN], nested: { ok: 1 } }) as JsonObject;
    expect(clean).toEqual({ ids: [DEVICE_URN], nested: { ok: 1 } });
    expect(Object.getPrototypeOf(clean)).toBe(Object.prototype);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values and names with control characters are refused", () => {
    expect(() => assertHeaderSafe("Authorization", "Bearer ok\r\nX-Injected: 1")).toThrow(
      /control characters/
    );
    expect(() => assertHeaderSafe("X-Bad\r\nName", "value")).toThrow(/unsafe header name/);
    expect(() => sanitizeHeaders({ "X-Ok": "fine\r\nInjected: 1" })).toThrow();
    expect(sanitizeHeaders({ "X-Ok": "fine" })).toEqual({ "X-Ok": "fine" });
  });

  test("client refuses injected default and per-request headers", async () => {
    expect(
      () => new ThingsGraphClient({ headers: { Authorization: "Bearer a\r\nHost: evil" } })
    ).toThrow();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ThingsGraphClient({ fetch });
    await expect(
      client.getEntities({ ids: [] }, { headers: { "X-Trace": "a\r\nX-Injected: 1" } })
    ).rejects.toThrow(/control characters/);
    expect(calls).toHaveLength(0);
  });

  test("X-Amz-Target cannot be overridden by a caller header", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ThingsGraphClient({ fetch });
    await expect(
      client.getEntities({ ids: [] }, { headers: { "x-amz-target": "Evil.Operation" } })
    ).rejects.toThrow(/override/);
    expect(calls).toHaveLength(0);
  });

  test("OAuth wrapper refuses a credential carrying CRLF", async () => {
    const tokens = new OAuthTokenManager({ refresh: async () => "tok\r\nX-Injected: 1" });
    const base = (async (): Promise<Response> => json({})) as unknown as typeof globalThis.fetch;
    const fetch = createOAuthFetch({ tokens, fetch: base });
    await expect(fetch(`${BASE}/`)).rejects.toThrow(/control characters/);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("deep nesting and oversized payloads are refused before schema work", () => {
    expect(() => assertInputBudget(nested(200))).toThrow(/deeply nested/);
    expect(() => assertInputBudget({ blob: "x".repeat(10) }, { maxStringLength: 5 })).toThrow(
      /oversized string/
    );
    expect(() =>
      assertInputBudget(Array.from({ length: 50 }, () => [1, 2, 3]), { maxNodes: 10 })
    ).toThrow(/oversized input/);
    expect(() => assertInputBudget({ ok: true })).not.toThrow();
  });

  test("MCP tool handlers reject hostile nesting without running the schema", async () => {
    const tool = findTool("GetEntities");
    expect(tool).toBeDefined();
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new ThingsGraphClient({ fetch });
    await expect(tool?.handler(nested(200), client)).rejects.toThrow(/deeply nested/);
    await expect(
      callTool("GetEntities", JSON.parse('{"ids":[],"__proto__":{"x":1}}') as JsonObject, client)
    ).rejects.toThrow(/unsafe object key/);
    expect(calls).toHaveLength(0);
  });

  test("every MCP tool handler caps nesting before its schema runs", async () => {
    for (const tool of MCP_TOOLS) {
      await expect(tool.handler(nested(200))).rejects.toThrow(/deeply nested/);
    }
  });

  test("oversecret Retry-After parsing stays linear on hostile headers", () => {
    const hostile = `${"9".repeat(500)}-not-a-date`;
    const started = performance.now();
    expect(backoffMs(0, 50, hostile)).toBe(50);
    expect(backoffMs(0, 50, "9".repeat(64))).toBe(2000);
    expect(performance.now() - started).toBeLessThan(50);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the credential", async () => {
    const secret = "Bearer super-secret-token";
    const { fetch } = mockFetch(() => json({ __type: "Unauthorized" }, 401));
    const client = new ThingsGraphClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: secret },
      refreshAuthorization: async () => {
        throw new Error(`refresh failed for ${secret}`);
      },
    });
    let message = "";
    try {
      await client.describeNamespace();
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain("super-secret-token");
    expect(redactSecrets(`leak ${secret}`, [secret])).toBe("leak [REDACTED]");
  });

  test("API errors keep their status and code while staying token-free", async () => {
    const { fetch } = mockFetch(() => json({ __type: "ThrottlingException" }, 429));
    const client = new ThingsGraphClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer abcd1234efgh" },
    });
    let error: unknown;
    try {
      await client.describeNamespace();
    } catch (err) {
      error = err;
    }
    expect(error).toBeInstanceOf(ThingsGraphApiError);
    const apiError = error as ThingsGraphApiError;
    expect(apiError.status).toBe(429);
    expect(apiError.code).toBe("ThrottlingException");
    expect(apiError.message).not.toContain("abcd1234efgh");
  });

  test("concurrent 401 refreshes collapse into exactly one refresh call", async () => {
    let refreshes = 0;
    let release = (): void => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { fetch } = mockFetch((call) =>
      call.authorization === "Bearer fresh" ? json({ things: [] }) : json({}, 401)
    );
    const client = new ThingsGraphClient({
      fetch,
      maxRetries: 0,
      headers: { Authorization: "Bearer stale" },
      refreshAuthorization: async () => {
        refreshes += 1;
        await gate;
        return "Bearer fresh";
      },
    });
    const pending = Array.from({ length: 6 }, () => client.searchThings({ entityId: DEVICE_URN }));
    await Promise.resolve();
    release();
    const results = await Promise.all(pending);
    expect(results).toHaveLength(6);
    expect(refreshes).toBe(1);
  });

  test("a stale 401 cannot discard a newer token", async () => {
    let refreshes = 0;
    const manager = new OAuthTokenManager({
      refresh: async () => {
        refreshes += 1;
        return `t-${refreshes}`;
      },
    });
    const stale = await manager.getToken();
    const fresh = await manager.getToken({ force: true });
    expect(manager.invalidate(stale)).toBe(false);
    expect(manager.peek()).toBe(fresh);
    expect(manager.invalidate(fresh)).toBe(true);
    expect(manager.peek()).toBeNull();
  });
});

describe("redteam: surface stays complete", () => {
  test("hardening never drops an endpoint from the SDK surface", () => {
    expect(SDK_ENDPOINTS).toHaveLength(35);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
    const client = createClient();
    for (const endpoint of SDK_ENDPOINTS) {
      expect(new URL(client.buildUrl(endpoint.path)).origin).toBe(BASE);
    }
  });
});
