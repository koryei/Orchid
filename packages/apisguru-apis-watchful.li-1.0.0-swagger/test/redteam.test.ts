import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
  type Site,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  DEFAULT_PAYLOAD_LIMITS,
  assertSafeHeader,
  assertSafePayload,
  redactSecrets,
  sanitizeJson,
  sanitizePathParam,
  sanitizeQuery,
  scrubSecrets,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined, call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : "",
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function nest(depth: number): unknown {
  let node: unknown = { leaf: true };
  for (let i = 0; i < depth; i += 1) {
    node = { child: node };
  }
  return node;
}

const sampleSite: Site = { siteid: 1, name: "example.test" };

describe("red-team: SSRF / origin override", () => {
  test("rejects absolute URLs smuggled through a path template", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("https://evil.example/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/sites\\@evil.example")).toThrow("SSRF blocked");
  });

  test("rejects credentials and non-http schemes in the base URL", () => {
    const credential = new OrchidClient({ baseUrl: "https://user:pass@watchful.li/api/v1" });
    expect(() => credential.buildUrl("/sites")).toThrow("credentials");
    const file = new OrchidClient({ baseUrl: "file:///etc/passwd" });
    expect(() => file.buildUrl("/sites")).toThrow("Unsupported protocol");
    const invalid = new OrchidClient({ baseUrl: "not a url" });
    expect(() => invalid.buildUrl("/sites")).toThrow("Invalid base URL");
  });

  test("keeps every request on the configured origin", async () => {
    const { fetch, calls } = mockFetch(() => json([sampleSite]));
    const client = new OrchidClient({ fetch, baseUrl: "https://watchful.li/api/v1" });
    await client.getSites();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://watchful.li");
    expect(url.pathname).toBe("/api/v1/sites");
  });
});

describe("red-team: path traversal", () => {
  test("rejects raw, encoded and double-encoded traversal sequences", () => {
    const client = new OrchidClient();
    for (const hostile of ["../admin", "..%2fadmin", "%2e%2e%2fadmin", "%252e%252e%252fadmin", "..\\admin"]) {
      expect(() => client.buildUrl("/sites/{id}", { id: hostile })).toThrow("Unsafe path parameter");
    }
  });

  test("rejects encoded slashes and NUL bytes in path parameters", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/sites/{id}", { id: "1%2Fadmin" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/sites/{id}", { id: "1\0" })).toThrow("Unsafe path parameter");
    expect(() => client.buildUrl("/sites/{id}", { id: "1\r\nHost: evil" })).toThrow("Unsafe path parameter");
  });

  test("encodes a benign value instead of passing it through", () => {
    expect(sanitizePathParam(42)).toBe("42");
    expect(sanitizePathParam("a b")).toBe("a%20b");
    const client = new OrchidClient();
    expect(new URL(client.buildUrl("/sites/{id}", { id: 7 })).pathname).toBe("/api/v1/sites/7");
  });
});

describe("red-team: prototype pollution", () => {
  test("drops __proto__ and constructor keys from JSON payloads", () => {
    const hostile = JSON.parse(
      '{"name":"x","__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}}}'
    );
    const clean = sanitizeJson(hostile);
    expect(clean).toEqual({ name: "x" });
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("drops polluting keys from query records", () => {
    const hostile = JSON.parse('{"__proto__":"x","constructor":"y","limit":"5"}');
    expect(sanitizeQuery(hostile as Record<string, string>)).toEqual({ limit: "5" });
  });

  test("never serialises polluting keys into the request body", async () => {
    const { fetch, calls } = mockFetch(() => json(sampleSite));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"access_url":"https://example.test","__proto__":{"polluted":true}}');
    await client.createSite(hostile);
    expect(calls[0]?.body).not.toContain("__proto__");
    expect(JSON.parse(calls[0]?.body ?? "{}")).toEqual({ access_url: "https://example.test" });
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });
});

describe("red-team: CRLF / header injection", () => {
  test("rejects CRLF in custom header values", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, headers: { "X-Test": "a\r\nInjected: 1" } });
    await expect(client.getTags()).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects malformed header names and NUL bytes", () => {
    expect(() => assertSafeHeader("X Bad", "ok")).toThrow("Invalid header name");
    expect(() => assertSafeHeader("X-Test", "a\0b")).toThrow("Invalid CRLF sequence");
    expect(() => assertSafeHeader("X-Test", "safe")).not.toThrow();
  });

  test("rejects a token carrying an injected header", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Admin: 1" });
    await expect(client.getTags()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("red-team: denial of service in schemas", () => {
  test("rejects deep nesting without exhausting the stack", () => {
    expect(() => assertSafePayload(nest(DEFAULT_PAYLOAD_LIMITS.maxDepth + 5))).toThrow("nesting too deep");
    expect(() => assertSafePayload(nest(3))).not.toThrow();
  });

  test("rejects oversized strings and huge node counts", () => {
    expect(() => assertSafePayload("a".repeat(DEFAULT_PAYLOAD_LIMITS.maxStringLength + 1))).toThrow(
      "string too long"
    );
    const wide = { items: new Array(DEFAULT_PAYLOAD_LIMITS.maxNodes + 1).fill(1) };
    expect(() => assertSafePayload(wide)).toThrow("too many values");
  });

  test("terminates on cyclic payloads", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic["self"] = cyclic;
    expect(() => assertSafePayload(cyclic)).not.toThrow();
  });

  test("MCP tool rejects a hostile payload quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const oversized = await server.callTool("getSites", { name: "a".repeat(120_000) });
    expect(oversized.isError).toBe(true);
    expect(oversized.content[0]?.text).toContain("string too long");

    const deep = await server.callTool("getSites", { name: nest(80) });
    expect(deep.isError).toBe(true);
  });

  test("near-limit input parses in linear time", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json([])).fetch }));
    const started = performance.now();
    const result = await server.callTool("getSites", { name: "a".repeat(90_000) });
    const elapsed = performance.now() - started;
    expect(result.isError).toBeUndefined();
    expect(elapsed).toBeLessThan(1000);
  });
});

describe("red-team: token leakage and refresh races", () => {
  test("redacts the access token from error messages", async () => {
    const token = "super-secret-token";
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket closed while sending ${token}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: token, maxRetries: 0 });
    const error = await client.getTags().catch((err: unknown) => err);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("[REDACTED]");
  });

  test("scrubs bearer credentials and secret pairs from free text", () => {
    expect(scrubSecrets("Authorization: Bearer abc123")).not.toContain("abc123");
    expect(scrubSecrets("api_key=deadbeef")).not.toContain("deadbeef");
    expect(redactSecrets("value is hunter2", ["hunter2"])).toBe("value is [REDACTED]");
  });

  test("ApiError carries the status without echoing the token", async () => {
    const token = "top-secret-key";
    const { fetch } = mockFetch(() => json({ error: "Invalid API Key" }, 403));
    const client = new OrchidClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client.getSites().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.message).not.toContain(token);
      expect(error.body).toEqual({ error: "Invalid API Key" });
    }
  });

  test("concurrent 401s share a single refresh call", async () => {
    let refreshCalls = 0;
    const fetchImpl: FetchLike = async (_input, init) => {
      const authorization = new Headers(init?.headers).get("Authorization");
      if (authorization === "Bearer stale-token") {
        return json({ error: "expired" }, 401);
      }
      return json([sampleSite]);
    };
    const client = createClient({
      fetch: fetchImpl,
      accessToken: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshAccessToken: async () => {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const results = await Promise.all([client.getSites(), client.getTags(), client.getAudits()]);
    expect(refreshCalls).toBe(1);
    expect(results).toHaveLength(3);
    expect(results[0]).toEqual([sampleSite]);
  });

  test("a refresh is not attempted when no refresher is configured", async () => {
    const { fetch, calls } = mockFetch(() => json({ error: "expired" }, 401));
    const client = new OrchidClient({ fetch, accessToken: "stale", maxRetries: 0 });
    await expect(client.getTags()).rejects.toThrow("HTTP 401");
    expect(calls).toHaveLength(1);
  });

  test("MCP tool errors never echo the access token", async () => {
    const token = "leaky-token-value";
    const server = createMcpServer(
      new OrchidClient({
        fetch: async () => {
          throw new Error(`upstream rejected ${token}`);
        },
        accessToken: token,
        maxRetries: 0,
      })
    );
    const result = await server.callTool("getTags", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });

  test("MCP tools keep 100% parity after hardening", () => {
    const tools = createMcpTools(new OrchidClient());
    expect(tools).toHaveLength(59);
    expect(tools.every((tool) => typeof tool.inputSchema.safeParse === "function")).toBe(true);
    expect(tools.every((tool) => typeof tool.handler === "function")).toBe(true);
  });
});
