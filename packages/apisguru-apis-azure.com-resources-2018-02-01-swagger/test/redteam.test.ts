import { describe, expect, test } from "bun:test";
import {
  ApiError,
  ResourceManagementClient,
  assertSafeHeader,
  assertSafePayload,
  buildPath,
  createClient,
  redactSecrets,
  sanitizePathParam,
  type OAuthToken,
  type TokenProvider,
} from "../src/client.js";
import { createTools } from "../src/mcp.js";
import { MAX_INPUT_CHARS, assertSafeToolInput } from "../src/mcp-guard.js";

interface RecordedCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function recordingTransport(): { fetch: typeof globalThis.fetch; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const impl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {};
    if (init?.headers) {
      new Headers(init.headers).forEach((value, key) => {
        headers[key] = value;
      });
    }
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return jsonResponse({ value: [] });
  };
  return { fetch: impl as typeof globalThis.fetch, calls };
}

function neverFetch(): { fetch: typeof globalThis.fetch; calls: number } {
  const state = { calls: 0 };
  const impl = async (): Promise<Response> => {
    state.calls++;
    return jsonResponse({});
  };
  return {
    get calls(): number {
      return state.calls;
    },
    fetch: impl as unknown as typeof globalThis.fetch,
  };
}

const SECRET = "s3cr3t-token-value";

describe("redteam: SSRF and origin override", () => {
  test("keeps the management origin when a resource id tries a protocol-relative override", async () => {
    const transport = recordingTransport();
    const client = createClient({ fetch: transport.fetch });
    await client.getResourceById({ resourceId: "//evil.test/subscriptions/sub-1" });

    const url = new URL(transport.calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("neutralises an absolute URL smuggled into a path parameter", () => {
    const built = buildPath("/subscriptions/{subscriptionId}/resources", { subscriptionId: "https://evil.test" });
    expect(built.startsWith("/")).toBe(true);
    expect(built).not.toContain("https://");
    expect(new URL(built, "https://management.azure.com").origin).toBe("https://management.azure.com");
  });

  test("refuses a non-http base URL protocol before any request", async () => {
    const transport = neverFetch();
    for (const baseUrl of ["file:///etc/passwd", "gopher://evil.test"]) {
      const client = createClient({ fetch: transport.fetch, baseUrl });
      await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow("Unsupported protocol");
    }
    expect(transport.calls).toBe(0);
  });
});

describe("redteam: path traversal", () => {
  test("refuses dot-dot, encoded dots and encoded slashes in path parameters", () => {
    for (const hostile of ["../secrets", "..%2fsecrets", "%2e%2e/secrets", "a%2Fb", "a%5Cb", "a\\..\\b"]) {
      expect(() => sanitizePathParam(hostile)).toThrow("Unsafe path parameter");
    }
  });

  test("refuses CRLF and NUL bytes in path parameters", () => {
    expect(() => sanitizePathParam("rg\r\nX-Injected: 1")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("rg\u0000tail")).toThrow("Unsafe path parameter");
  });

  test("refuses traversal before any network call", async () => {
    const transport = neverFetch();
    const client = createClient({ fetch: transport.fetch });

    await expect(client.getResourceGroup({ subscriptionId: "sub-1", resourceGroupName: "../../etc" })).rejects.toThrow(
      "Unsafe path parameter"
    );
    expect(transport.calls).toBe(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses a __proto__ key in a request body", async () => {
    const transport = neverFetch();
    const client = createClient({ fetch: transport.fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, string>;

    await expect(
      client.createOrUpdateResourceGroup({
        subscriptionId: "sub-1",
        resourceGroupName: "rg-1",
        body: { location: "westus", tags: hostile },
      })
    ).rejects.toThrow("Unsafe payload key");
    expect(transport.calls).toBe(0);
  });

  test("refuses constructor.prototype in a nested payload", () => {
    const hostile = JSON.parse('{"a":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(() => assertSafePayload(hostile)).toThrow("Unsafe payload key");
  });

  test("does not pollute Object.prototype after a clean request", async () => {
    const transport = recordingTransport();
    const client = createClient({ fetch: transport.fetch });
    await client.listResourceGroups({ subscriptionId: "sub-1" });

    const probe: { polluted?: boolean } = {};
    expect(probe.polluted).toBeUndefined();
    expect(Object.getPrototypeOf(probe)).toBe(Object.prototype);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in a configured header value before any request", async () => {
    const transport = neverFetch();
    const client = createClient({ fetch: transport.fetch, headers: { "x-test": "a\r\nx-evil: 1" } });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    expect(transport.calls).toBe(0);
  });

  test("refuses NUL bytes and header names with separators", () => {
    expect(() => assertSafeHeader("x-test", "a\u0000b")).toThrow("Invalid CRLF sequence in header value");
    expect(() => assertSafeHeader("x-bad:name", "ok")).toThrow("Invalid header name");
  });

  test("refuses a CRLF-bearing access token before any request", async () => {
    const transport = neverFetch();
    const provider: TokenProvider = { getToken: (): OAuthToken => ({ accessToken: "abc\r\nx-evil: 1" }) };
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    await expect(client.listResourceGroups({ subscriptionId: "sub-1" })).rejects.toThrow();
    expect(transport.calls).toBe(0);
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects a payload nested beyond the depth limit", () => {
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 64; i++) {
      deep = { child: deep };
    }
    expect(() => assertSafePayload(deep)).toThrow("Payload nesting exceeds");
  });

  test("handles a very deep payload without overflowing the stack", () => {
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let i = 0; i < 20_000; i++) {
      const next: Record<string, unknown> = {};
      cursor.next = next;
      cursor = next;
    }
    expect(() => assertSafePayload(root)).toThrow("Payload nesting exceeds");
  });

  test("sanitizes a multi-megabyte hostile path parameter in linear time", () => {
    const started = Date.now();
    expect(() => sanitizePathParam(`${"a".repeat(2_000_000)}..`)).toThrow("Unsafe path parameter");
    expect(sanitizePathParam("a".repeat(2_000_000)).length).toBe(2_000_000);
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("MCP guard rejects oversized input and polluted keys", () => {
    const tools = createTools({ fetch: recordingTransport().fetch });
    const entry = tools.find((item) => item.name === "resources_calculate_template_hash");
    expect(entry).toBeDefined();

    const hostile = JSON.parse('{"template":{"__proto__":{"polluted":true}}}') as { template: unknown };
    expect(() => assertSafePayload(hostile.template)).toThrow("Unsafe payload key");

    const huge = { template: { blob: "x".repeat(MAX_INPUT_CHARS + 10) } };
    expect(() => assertSafeToolInput(huge)).toThrow(`Tool input exceeds ${MAX_INPUT_CHARS} characters`);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("a fetch error carrying the token is rethrown without it", async () => {
    const provider: TokenProvider = { getToken: (): OAuthToken => ({ accessToken: SECRET }) };
    const failing = async (): Promise<Response> => {
      throw new Error(`upstream rejected Bearer ${SECRET}`);
    };
    const client = createClient({
      fetch: failing as unknown as typeof globalThis.fetch,
      tokenProvider: provider,
      maxRetries: 0,
    });

    const error = await client.listResourceGroups({ subscriptionId: "sub-1" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain(SECRET);
    expect((error as Error).message).toContain("<redacted>");
  });

  test("redactSecrets masks bearer, basic and query credentials", () => {
    const masked = redactSecrets(`Authorization: Bearer ${SECRET} Basic abc123 access_token=${SECRET}`);
    expect(masked).not.toContain(SECRET);
    expect(masked).toContain("<redacted>");
  });

  test("a token provider failure is redacted and wrapped", async () => {
    const provider: TokenProvider = { getToken: () => Promise.reject(new Error(`bad credential Bearer ${SECRET}`)) };
    const transport = neverFetch();
    const client = createClient({ fetch: transport.fetch, tokenProvider: provider });

    const error = await client.listResourceGroups({ subscriptionId: "sub-1" }).catch((caught: unknown) => caught);
    expect((error as Error).message).toContain("Token acquisition failed");
    expect((error as Error).message).toContain("<redacted>");
    expect((error as Error).message).not.toContain(SECRET);
    expect(transport.calls).toBe(0);
  });

  test("concurrent 401 responses trigger at most one refresh", async () => {
    let issued = 0;
    const provider: TokenProvider = {
      async getToken(): Promise<OAuthToken> {
        issued++;
        const mine = issued;
        await new Promise((resolve) => setTimeout(resolve, 8));
        return { accessToken: `token-${mine}`, tokenType: "Bearer" };
      },
    };
    const transport = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      const auth = new Headers(init?.headers).get("authorization");
      return auth === "Bearer token-1" ? jsonResponse({ error: { code: "Expired" } }, 401) : jsonResponse({ value: [] });
    }) as unknown as typeof globalThis.fetch;
    const client = new ResourceManagementClient({ fetch: transport, tokenProvider: provider });

    await Promise.all(Array.from({ length: 6 }, () => client.listResourceGroups({ subscriptionId: "sub-1" })));

    expect(issued).toBeLessThanOrEqual(2);
    expect(client.getToken()?.accessToken).toBe(`token-${issued}`);
  });

  test("an error body echoing the token is never surfaced in the message", async () => {
    const provider: TokenProvider = { getToken: (): OAuthToken => ({ accessToken: SECRET }) };
    const transport = (async (): Promise<Response> =>
      jsonResponse({ error: { message: `token ${SECRET} expired` } }, 400)) as unknown as typeof globalThis.fetch;
    const client = createClient({ fetch: transport, tokenProvider: provider, maxRetries: 0 });

    const error = await client.listResourceGroups({ subscriptionId: "sub-1" }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect((error as ApiError).message).not.toContain(SECRET);
  });
});
