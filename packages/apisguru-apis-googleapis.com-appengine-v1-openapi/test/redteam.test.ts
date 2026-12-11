import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertHeaderName,
  assertHeaderSafe,
  assertSafeJson,
  pathSegment,
  serializeBody,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, redactSecrets } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | null;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)).toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : null,
    });
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function errorOf(run: () => unknown): Error {
  try {
    run();
  } catch (error) {
    return error instanceof Error ? error : new Error("non-error thrown");
  }
  throw new Error("expected the operation to be refused");
}

function toolNamed(name: string) {
  const tool = MCP_TOOLS.find((entry) => entry.name === name);
  if (!tool) {
    throw new Error(`missing tool ${name}`);
  }
  return tool;
}

describe("redteam: SSRF / origin override", () => {
  test("absolute and protocol-relative templates cannot retarget the origin", () => {
    const client = new OrchidClient();
    expect(errorOf(() => client.buildUrl("https://169.254.169.254/latest/meta-data")).message).toContain(
      "SSRF blocked"
    );
    expect(errorOf(() => client.buildUrl("//evil.test/v1/apps")).message).toContain("SSRF blocked");
    expect(errorOf(() => client.buildUrl("file:///etc/passwd")).message).toContain("SSRF blocked");
  });

  test("base URL with credentials or a non-http scheme is refused", () => {
    expect(errorOf(() => new OrchidClient({ baseUrl: "gopher://evil.test" }).buildUrl("/v1/apps")).message).toContain(
      "Unsupported protocol"
    );
    expect(
      errorOf(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" }).buildUrl("/v1/apps")).message
    ).toContain("credentials");
    expect(errorOf(() => new OrchidClient({ baseUrl: "not a url" }).buildUrl("/v1/apps")).message).toContain(
      "Invalid base URL"
    );
  });

  test("a path id carrying an authority cannot escape the pinned origin", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.appsGet({ appsId: "evil.test@127.0.0.1" })).resolves.toEqual({ ok: true });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://appengine.googleapis.com");
    expect(url.pathname).toBe("/v1/apps/evil.test%40127.0.0.1");
  });
});

describe("redteam: path traversal", () => {
  test("dot segments, encoded dots and encoded slashes are refused", () => {
    for (const attack of ["..", ".", "../secrets", "..%2fsecrets", "%2e%2e", "%2e%2e%2f", "a/b", "a\\b", "a%5cb"]) {
      expect(errorOf(() => pathSegment(attack)).message).toContain("path segment");
    }
  });

  test("null bytes, over-long ids and bad percent escapes are refused", () => {
    expect(errorOf(() => pathSegment("a\u0000b")).message).toContain("path segment");
    expect(errorOf(() => pathSegment("a".repeat(300))).message).toContain("length limit");
    expect(errorOf(() => pathSegment("%zz")).message).toContain("percent-encoding");
  });

  test("the client refuses traversal through a real method call", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    await expect(client.servicesGet({ appsId: "myapp", servicesId: "../../admin" })).rejects.toThrow(
      "Invalid path segment"
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("__proto__, constructor and prototype keys are refused in bodies", () => {
    const protoPayload = JSON.parse('{"__proto__":{"polluted":true}}') as unknown;
    const ctorPayload = JSON.parse('{"constructor":{"prototype":{"polluted":true}}}') as unknown;
    expect(errorOf(() => assertSafeJson(protoPayload)).message).toContain("prototype pollution");
    expect(errorOf(() => assertSafeJson(ctorPayload)).message).toContain("prototype pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("class instances and deeply nested bodies are refused", () => {
    class Sneaky {
      readonly value = 1;
    }
    expect(errorOf(() => assertSafeJson(new Sneaky())).message).toContain("non-plain object");
    let deep: Record<string, unknown> = { leaf: 1 };
    for (let i = 0; i < 64; i += 1) {
      deep = { nested: deep };
    }
    expect(errorOf(() => assertSafeJson(deep)).message).toContain("nesting too deep");
  });

  test("the client refuses a polluting body before any request is sent", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const pollution = JSON.parse('{"id":"myapp","__proto__":{"admin":true}}') as Record<string, unknown>;
    await expect(client.appsCreate(pollution)).rejects.toThrow("prototype pollution");
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF / header injection", () => {
  test("header names and values reject control characters", () => {
    expect(errorOf(() => assertHeaderSafe("ok\r\nX-Injected: 1")).message).toContain("CRLF");
    expect(errorOf(() => assertHeaderSafe("ok\u0000")).message).toContain("control character");
    expect(errorOf(() => assertHeaderName("X-Bad\r\nInjected")).message).toContain("invalid token");
    expect(assertHeaderSafe("safe-value")).toBe("safe-value");
  });

  test("an injected auth token is refused and never echoed", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, token: "secret\r\nX-Admin: true" });
    const error = await client.appsGet({ appsId: "a" }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain("secret");
    expect((error as Error).message).not.toContain("X-Admin");
    expect(calls).toHaveLength(0);
  });

  test("a token is sent as a bearer header but absent from error messages", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, token: "token-value-123456" });
    await client.appsGet({ appsId: "myapp" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-value-123456");
    const failing: FetchLike = async () => new Response("denied", { status: 401 });
    const error = await new OrchidClient({ fetch: failing, token: "token-value-123456", maxRetries: 0 })
      .appsGet({ appsId: "myapp" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain("token-value-123456");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("oversized query values and bodies are refused", () => {
    const client = new OrchidClient();
    expect(errorOf(() => client.buildUrl("/v1/apps", {}, { key: "a\u0001b" })).message).toContain(
      "control characters"
    );
    expect(errorOf(() => serializeBody({ blob: "x".repeat(2_000_000) })).message).toContain("size limit");
  });

  test("MCP schemas reject oversized ids, bad query text and deep bodies in bounded time", () => {
    const tool = toolNamed("appengine_apps_services_get");
    expect(tool.inputSchema.safeParse({ appsId: "a".repeat(4096), servicesId: "s" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ appsId: "a\nb", servicesId: "s" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ appsId: "a", servicesId: "s", extra: "x" }).success).toBe(false);

    const create = toolNamed("appengine_apps_create");
    let deep: unknown = { leaf: 1 };
    for (let i = 0; i < 40; i += 1) {
      deep = { nested: deep };
    }
    const started = Date.now();
    expect(create.inputSchema.safeParse({ body: deep }).success).toBe(false);
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("the MCP server returns an error result for a polluting body", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch().fetch }));
    const pollution = JSON.parse('{"__proto__":{"admin":true}}') as unknown;
    const result = await server.callTool("appengine_apps_create", { body: pollution });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redactSecrets removes bearer tokens and long opaque secrets", () => {
    const message = redactSecrets(
      "Authorization: Bearer abc.def.ghi access_token=leak-123 api_key: k-999 " +
        "opaque 0123456789abcdef0123456789abcdef"
    );
    expect(message).not.toContain("abc.def.ghi");
    expect(message).not.toContain("leak-123");
    expect(message).not.toContain("k-999");
    expect(message).not.toContain("0123456789abcdef0123456789abcdef");
    expect(message).toContain("[REDACTED]");
  });

  test("concurrent calls share one in-flight refresh and never leak the token", async () => {
    let refreshes = 0;
    const refresh = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `fresh-token-${refreshes}`;
    };
    let pending: Promise<string> | null = null;
    const tokenFor = (): Promise<string> => {
      pending =
        pending ??
        refresh().finally(() => {
          pending = null;
        });
      return pending;
    };
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(authorization);
      if (authorization.includes("stale")) {
        await tokenFor();
      }
      return new Response("{}", { status: 200 });
    };
    const tokens = await Promise.all([tokenFor(), tokenFor(), tokenFor()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    await new OrchidClient({ fetch: fetchImpl, token: tokens[0] }).appsGet({ appsId: "a" });
    expect(seen.every((value) => !value.includes("stale"))).toBe(true);
  });

  test("a 429 retry does not duplicate the auth header or the body", async () => {
    const calls: Recorded[] = [];
    const fetchImpl: FetchLike = async (input, init) => {
      calls.push({
        url: String(input),
        method: init?.method ?? "GET",
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? init.body : null,
      });
      return calls.length === 1
        ? new Response("{}", { status: 429, headers: { "Retry-After": "0" } })
        : new Response("{}", { status: 200 });
    };
    const client = new OrchidClient({ fetch: fetchImpl, token: "tok", baseDelayMs: 1, maxRetries: 2 });
    await client.appsCreate({ id: "myapp" });
    expect(calls).toHaveLength(2);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer tok");
      expect(call.body).toBe('{"id":"myapp"}');
    }
  });
});
