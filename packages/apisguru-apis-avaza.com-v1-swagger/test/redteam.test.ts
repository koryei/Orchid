import { describe, expect, test } from "bun:test";
import {
  ApiError,
  assertSafeHeader,
  assertSafePathValue,
  buildUrl,
  createClient,
  redactText,
  sanitizeJson,
  type FetchLike,
  type Json,
} from "../src/client.js";
import { MCP_TOOLS, callTool, createToolContext } from "../src/mcp.js";

const BASE = "https://sandbox.avaza.test";

interface Captured {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | undefined;
}

function captureFetch(
  handler?: (call: Captured) => Response | Promise<Response>
): { fetch: FetchLike; calls: Captured[] } {
  const calls: Captured[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const call: Captured = {
      url: input,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(call);
    if (handler) return handler(call);
    return new Response("{}", { status: 200, headers: { "content-type": "application/json" } });
  };
  return { fetch: fetchImpl, calls };
}

function jsonResponse(value: Json, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function tool(operationId: string) {
  const found = MCP_TOOLS.find((candidate) => candidate.operationId === operationId);
  if (!found) throw new Error(`Missing tool for ${operationId}`);
  return found;
}

function deepNested(depth: number): string {
  return `${"[".repeat(depth)}1${"]".repeat(depth)}`;
}

/** True when the builder refuses the value or keeps the configured origin. */
function confined(value: string): boolean {
  try {
    const url = buildUrl(BASE, "/api/Project/{id}", { id: value });
    return url.host === "sandbox.avaza.test" && url.origin === BASE;
  } catch {
    return true;
  }
}

describe("SSRF and origin override", () => {
  test("absolute URL and protocol-relative path templates cannot change the host", () => {
    expect(() => buildUrl(BASE, "https://evil.test/steal")).toThrow();
    expect(() => buildUrl(BASE, "//evil.test/steal")).not.toThrow();
    const url = buildUrl(BASE, "//evil.test/steal");
    expect(url.host).toBe("sandbox.avaza.test");
    expect(url.origin).toBe(BASE);
  });

  test("path parameters cannot smuggle an authority or a host", () => {
    for (const value of [
      "@evil.test",
      "//evil.test",
      "evil.test:8080",
      "https:%2F%2Fevil.test",
      "\\\\evil.test",
      "?@evil.test",
      "#@evil.test",
    ]) {
      expect(confined(value)).toBe(true);
    }
  });

  test("base URLs with dangerous schemes or embedded credentials are refused", () => {
    expect(() => createClient({ baseUrl: "file:///etc/passwd" })).toThrow();
    expect(() => createClient({ baseUrl: "javascript:alert(1)" })).toThrow();
    expect(() => createClient({ baseUrl: "https://user:pass@api.avaza.com" })).toThrow();
    expect(() => buildUrl("ftp://api.avaza.com", "/api/Account")).toThrow();
  });

  test("a path template with traversal or a scheme is refused", () => {
    expect(() => buildUrl(BASE, "/api/../Account")).toThrow();
    expect(() => buildUrl(BASE, "/api/./Account")).toThrow();
    expect(() => buildUrl(BASE, "/api\\Account")).toThrow();
    expect(() => buildUrl(BASE, "/api/Account\r\nHost: evil.test")).toThrow();
  });
});

describe("Path traversal in path parameters", () => {
  test("raw and encoded traversal sequences are refused", () => {
    const payloads = [
      "../Account",
      "..%2FAccount",
      "%2e%2e%2fAccount",
      "%2E%2E/Account",
      "..\\Account",
      "..%5CAccount",
      "1/2",
      "1%2F2",
    ];
    for (const payload of payloads) {
      expect(() => assertSafePathValue(payload)).toThrow();
      expect(() => buildUrl(BASE, "/api/Project/{id}", { id: payload })).toThrow();
    }
  });

  test("a benign identifier is still accepted and encoded", () => {
    const url = buildUrl(BASE, "/api/Project/{id}", { id: "a b:c" });
    expect(url.pathname).toBe("/api/Project/a%20b%3Ac");
    expect(url.origin).toBe(BASE);
  });

  test("a client rejects traversal before any request is sent", async () => {
    const { fetch, calls } = captureFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(
      client.request("GET", "/api/Project/{id}", { pathParams: { id: "../../Account" } })
    ).rejects.toThrow();
    expect(calls.length).toBe(0);
  });
});

describe("Prototype pollution", () => {
  test("polluting keys are stripped from a request body", async () => {
    const { fetch, calls } = captureFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    const hostile = JSON.parse(
      '{"Title":"ok","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    ) as Record<string, Json>;
    await client.projectPost(hostile);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.Title).toBe("ok");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(sent, "constructor")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeJson removes nested polluting keys and keeps real data", () => {
    const input = JSON.parse(
      '{"a":{"__proto__":{"x":1},"b":[{"constructor":{"y":2}},"keep"]},"c":3}'
    ) as Json;
    const clean = sanitizeJson(input);
    expect(clean).toEqual({ a: { b: [{}, "keep"] }, c: 3 });
    expect(({} as Record<string, unknown>).x).toBeUndefined();
  });

  test("polluting query parameter names are refused", () => {
    const protoKey = JSON.parse('{"__proto__":"1"}') as Record<string, string>;
    expect(() => buildUrl(BASE, "/api/Task", undefined, protoKey)).toThrow();
    expect(() => buildUrl(BASE, "/api/Task", undefined, { constructor: "1" })).toThrow();
    expect(() => buildUrl(BASE, "/api/Task", undefined, { prototype: "1" })).toThrow();
  });

  test("MCP body schemas strip polluting keys before the handler runs", async () => {
    const { fetch, calls } = captureFetch();
    const context = createToolContext({ baseUrl: BASE, fetch });
    const hostile = JSON.parse(
      '{"ProjectTitle":"Apollo","__proto__":{"polluted":true}}'
    ) as Record<string, Json>;
    const parsed = tool("Project_Post").inputSchema.safeParse({ body: hostile });
    expect(parsed.success).toBe(true);
    await callTool("avaza_Project_Post", { body: hostile }, context);
    const sent = JSON.parse(calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.ProjectTitle).toBe("Apollo");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("CRLF and header injection", () => {
  test("header values with CR, LF or NUL are refused", () => {
    expect(() => assertSafeHeader("X-Test", "a\r\nX-Evil: 1")).toThrow();
    expect(() => assertSafeHeader("X-Test", "a\nb")).toThrow();
    expect(() => assertSafeHeader("X-Test", "a\0b")).toThrow();
  });

  test("header names with separators or spaces are refused", () => {
    expect(() => assertSafeHeader("X-Test: 1", "v")).toThrow();
    expect(() => assertSafeHeader("X Test", "v")).toThrow();
    expect(() => assertSafeHeader("", "v")).toThrow();
  });

  test("per-request headers cannot inject a second header", async () => {
    const { fetch, calls } = captureFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    await expect(
      client.request("GET", "/api/Account", {
        headers: { "X-Trace": "a\r\nAuthorization: Basic steal" },
      })
    ).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("constructor-level header and token injection is refused", () => {
    expect(() => createClient({ accessToken: "abc\r\nX-Evil: 1" })).toThrow();
    expect(() => createClient({ headers: { "X-Test": "a\nb" } })).toThrow();
    expect(() => createClient({ headers: { "X Test": "v" } })).toThrow();
  });

  test("query values with CRLF are refused", () => {
    expect(() => buildUrl(BASE, "/api/Task", undefined, { search: "a\r\nHost: evil" })).toThrow();
  });
});

describe("ReDoS and oversized payloads", () => {
  test("very long query values are refused before they reach the URL", () => {
    expect(() => buildUrl(BASE, "/api/Task", undefined, { search: "a".repeat(5000) })).toThrow();
  });

  test("deeply nested JSON bodies are refused instead of exhausting the stack", async () => {
    const { fetch } = captureFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    const hostile = JSON.parse(deepNested(200)) as Json;
    await expect(client.projectPost({ nested: hostile })).rejects.toThrow();
  });

  test("deeply nested MCP body input is refused by the handler", async () => {
    const { fetch } = captureFetch();
    const context = createToolContext({ baseUrl: BASE, fetch });
    const hostile = JSON.parse(deepNested(200)) as Json;
    await expect(
      callTool("avaza_Project_Post", { body: { ProjectTitle: "x", nested: hostile } }, context)
    ).rejects.toThrow();
  });

  test("a moderately nested payload is still accepted", async () => {
    const { fetch } = captureFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    const ok = JSON.parse(deepNested(10)) as Json;
    const result = await client.projectPost({ nested: ok });
    expect(result).toEqual({});
  });
});

describe("Auth token leakage and refresh races", () => {
  test("a thrown transport error never contains the access token", async () => {
    const token = "super-secret-token-value";
    const failing: FetchLike = async () => {
      throw new Error(`failed while sending Bearer ${token}`);
    };
    const client = createClient({ baseUrl: BASE, fetch: failing, accessToken: token, maxRetries: 0 });
    try {
      await client.accountGet();
      throw new Error("expected the request to fail");
    } catch (error) {
      expect(error instanceof Error).toBe(true);
      expect(String((error as Error).message)).not.toContain(token);
    }
  });

  test("redactText removes every occurrence of a secret", () => {
    expect(redactText("a tok-123 b tok-123", ["tok-123"])).toBe("a [redacted] b [redacted]");
    expect(redactText("nothing to hide", ["tok-123"])).toBe("nothing to hide");
  });

  test("concurrent 401 responses share a single token refresh", async () => {
    const { fetch, calls } = captureFetch((call) => {
      if (call.headers.get("authorization") === "Bearer fresh") return jsonResponse({ ok: true });
      return jsonResponse({ message: "unauthorized" }, 401);
    });
    let refreshes = 0;
    const client = createClient({
      baseUrl: BASE,
      fetch,
      accessToken: "stale",
      refreshAccessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh";
      },
    });
    const results = await Promise.all([
      client.accountGet(),
      client.accountGet(),
      client.accountGet(),
      client.accountGet(),
    ]);
    expect(results.length).toBe(4);
    expect(refreshes).toBe(1);
    expect(calls.filter((call) => call.headers.get("authorization") === "Bearer fresh").length).toBe(4);
  });

  test("a 401 without a refresh handler surfaces as ApiError and leaks no token", async () => {
    const token = "another-secret-token";
    const { fetch } = captureFetch(() => jsonResponse({ message: `bad token ${token}` }, 401));
    const client = createClient({ baseUrl: BASE, fetch, accessToken: token, maxRetries: 0 });
    try {
      await client.accountGet();
      throw new Error("expected the request to fail");
    } catch (error) {
      expect(error instanceof ApiError).toBe(true);
      expect((error as ApiError).status).toBe(401);
      expect((error as Error).message).not.toContain(token);
    }
  });
});

describe("Depth pass: response, MCP and error-surface hardening", () => {
  test("a hostile response body cannot pollute the prototype", async () => {
    const { fetch } = captureFetch(
      () =>
        new Response('{"__proto__":{"polluted":true},"Ok":1}', {
          status: 200,
          headers: { "content-type": "application/json" },
        })
    );
    const client = createClient({ baseUrl: BASE, fetch });
    const result = (await client.accountGet()) as Record<string, unknown>;
    expect(result.Ok).toBe(1);
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP query values with CRLF are refused by the SDK before the request", async () => {
    const { fetch, calls } = captureFetch();
    const context = createToolContext({ baseUrl: BASE, fetch });
    await expect(
      callTool("avaza_Webhook_DeleteByUrl", { target_url: "https://x.test/\r\nHost: evil" }, context)
    ).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("MCP body keys with control characters are refused", async () => {
    const { fetch, calls } = captureFetch();
    const context = createToolContext({ baseUrl: BASE, fetch });
    const hostile = JSON.parse('{"ProjectTitle":"x","bad\\r\\nKey":1}') as Record<string, Json>;
    await expect(callTool("avaza_Project_Post", { body: hostile }, context)).rejects.toThrow();
    expect(calls.length).toBe(0);
  });

  test("MCP path ids must be positive integers", () => {
    for (const id of [0, -5, 1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(tool("Project_GetByID").inputSchema.safeParse({ id }).success).toBe(false);
    }
    expect(tool("Project_GetByID").inputSchema.safeParse({ id: 5 }).success).toBe(true);
  });

  test("an unknown operation id is rejected without echoing attacker input", async () => {
    const { fetch, calls } = captureFetch();
    const client = createClient({ baseUrl: BASE, fetch });
    const hostile = "../../Account";
    try {
      await client.invoke(hostile);
      throw new Error("expected the operation to be rejected");
    } catch (error) {
      expect((error as Error).message).toBe("Unknown operation");
      expect((error as Error).message).not.toContain(hostile);
    }
    expect(calls.length).toBe(0);
  });

  test("a timeout error never contains the access token", async () => {
    const token = "timeout-secret-token";
    const hanging: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error(`aborted ${token}`)));
      });
    const client = createClient({
      baseUrl: BASE,
      fetch: hanging,
      accessToken: token,
      timeoutMs: 5,
      maxRetries: 0,
    });
    try {
      await client.accountGet();
      throw new Error("expected the request to time out");
    } catch (error) {
      expect((error as Error).message).not.toContain(token);
    }
  });

  test("array query values are screened item by item", () => {
    expect(() =>
      buildUrl(BASE, "/api/TimesheetSummary", undefined, { "model.groupBy": ["ok", "a\r\nb"] })
    ).toThrow();
    const url = buildUrl(BASE, "/api/TimesheetSummary", undefined, { "model.groupBy": ["Project"] });
    expect(url.searchParams.getAll("model.groupBy")).toEqual(["Project"]);
  });
});
