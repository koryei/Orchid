import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  TokenCache,
  encodeBody,
  encodeSegment,
  redactSecrets,
  safeHeaderName,
  safeHeaderValue,
  safeQueryKey,
  sanitizePayload,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = {
  subscriptionId: "subid",
  resourceGroupName: "rg1",
  loadBalancerName: "lb",
};

const SECRET = "eyJhbGciOiJIUzI1NiJ9.super-secret-token";

function hostileJson(text: string): Record<string, unknown> {
  return JSON.parse(text) as Record<string, unknown>;
}

function hostileQuery(text: string): Record<string, QueryValue> {
  return JSON.parse(text) as Record<string, QueryValue>;
}

describe("SSRF and origin override", () => {
  test("path segments cannot smuggle a host, scheme or traversal into the URL", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    const attacks = [
      "//evil.example.com",
      "https://evil.example.com",
      "subid/../../evil",
      "subid\\..\\evil",
      "subid%2f..%2fevil",
      "subid\r\nHost: evil.example.com",
    ];
    for (const attack of attacks) {
      expect(() => client.loadBalancers.listAll({ subscriptionId: attack })).toThrow();
    }
    expect(calls).toHaveLength(0);
  });

  test("buildUrl refuses path traversal and keeps the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/../../metadata")).toThrow("Unsafe request path");
    expect(() => client.buildUrl("/subscriptions/%2e%2e/metadata")).toThrow("Unsafe request path");
    expect(() => client.buildUrl("/etc/passwd")).toThrow("not an API path");
    expect(() => client.buildUrl("//evil.example.com/subscriptions/x")).toThrow();
    const url = client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/subscriptions/subid/providers/Microsoft.Network/loadBalancers");
  });

  test("query keys are validated before they reach the URL", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("/subscriptions/x", { "api-version": "1" })).not.toThrow();
    expect(() => client.buildUrl("/subscriptions/x", hostileQuery('{"__proto__":"1"}'))).toThrow(
      "Invalid query parameter name"
    );
    expect(() => client.buildUrl("/subscriptions/x", hostileQuery('{"a\\r\\nb":"1"}'))).toThrow(
      "Invalid query parameter name"
    );
    expect(() => safeQueryKey("bad key")).toThrow("Invalid query parameter name");
    expect(() => safeQueryKey("constructor")).toThrow("Invalid query parameter name");
  });
});

describe("Path traversal", () => {
  test("encoded traversal, encoded slashes and separators are refused", () => {
    const attempts = ["..", "../secrets", "..%2fsecrets", "%2e%2e%2fsecrets", "a/b", "a\\b", "."];
    for (const attempt of attempts) {
      expect(() => encodeSegment(attempt, "name")).toThrow("Unsafe path parameter");
    }
    expect(() => encodeSegment("bad\u0000name", "name")).toThrow("Unsafe path parameter");
    expect(() => encodeSegment("", "name")).toThrow("Missing required path parameter");
    expect(() => encodeSegment("%zz", "name")).toThrow("Unsafe path parameter");
  });

  test("a valid segment is percent-encoded and traversal never reaches fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch });
    await client.probes.list({ ...BASE, loadBalancerName: "lb (prod) 1" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).not.toContain("..");
    expect(pathname).toContain("/loadBalancers/lb%20(prod)%201/probes");
    expect(() => client.probes.get({ ...BASE, probeName: "../admin" })).toThrow(
      "Unsafe path parameter"
    );
    expect(calls).toHaveLength(1);
  });
});

describe("Prototype pollution", () => {
  test("dangerous keys are rejected in bodies and neutralised in MCP input", async () => {
    const payload = hostileJson('{"tags":{"__proto__":{"polluted":true}}}');
    expect(() => sanitizePayload(payload)).toThrow("dangerous key");
    expect(() => encodeBody(payload)).toThrow("dangerous key");
    expect(() => sanitizePayload(hostileJson('{"constructor":{"prototype":{"x":1}}}'))).toThrow(
      "dangerous key"
    );
    const { fetch } = mockFetch(() => json({}));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("load_balancers_update_tags", {
      ...BASE,
      body: hostileJson('{"tags":{"__proto__":{"polluted":true}}}'),
    });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizePayload copies own keys only, so the prototype chain never leaks", () => {
    const clean = sanitizePayload(hostileJson('{"tags":{"team":"core"}}')) as {
      tags: Record<string, string>;
    };
    expect(clean.tags.team).toBe("core");
    expect(Object.getPrototypeOf(clean.tags)).toBe(Object.prototype);
    const inherited = Object.create({ inherited: "evil" }) as Record<string, unknown>;
    inherited.own = "ok";
    expect(sanitizePayload(inherited)).toEqual({ own: "ok" });
  });
});

describe("CRLF and header injection", () => {
  test("header values and names with CRLF are rejected", async () => {
    expect(() => safeHeaderValue("X-Test", "a\r\nSet-Cookie: x=1")).toThrow("Invalid CRLF");
    expect(() => safeHeaderName("X-Test\r\nInjected")).toThrow("Invalid header name");
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const headers = hostileJson('{"X-Evil":"v\\r\\nX-Injected: 1"}') as Record<string, string>;
    const client = new OrchidClient({ fetch, headers });
    await expect(client.loadBalancers.listAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF"
    );
    expect(calls).toHaveLength(0);
  });

  test("an access token carrying CRLF aborts the request instead of splitting headers", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.loadBalancers.listAll({ subscriptionId: "subid" })).rejects.toThrow(
      "Invalid CRLF"
    );
    expect(calls).toHaveLength(0);
    const ok = new OrchidClient({ fetch, accessToken: "plain-token" });
    await ok.loadBalancers.listAll({ subscriptionId: "subid" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer plain-token");
    expect(calls[0]?.headers.get("X-Injected")).toBeNull();
  });
});

describe("ReDoS and oversized payloads", () => {
  test("oversized and deeply nested MCP input is refused quickly", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const huge = "a".repeat(10_000);
    const oversized = await server.callTool("load_balancers_get", {
      ...BASE,
      loadBalancerName: huge,
    });
    expect(oversized.isError).toBe(true);
    let nested: unknown = "leaf";
    for (let i = 0; i < 40; i += 1) {
      nested = { child: nested };
    }
    const deep = await server.callTool("load_balancers_update_tags", { ...BASE, body: nested });
    expect(deep.isError).toBe(true);
    const started = Date.now();
    const evil = await server.callTool("load_balancers_get", {
      ...BASE,
      loadBalancerName: `${"a.".repeat(200)}!`,
    });
    expect(evil.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("a huge string body is rejected before serialisation", () => {
    expect(() => sanitizePayload({ blob: "x".repeat(1_100_000) })).toThrow("string too large");
    expect(() => encodeBody({ blob: "x".repeat(1_100_000) })).toThrow("string too large");
    const wide: Record<string, number> = {};
    for (let i = 0; i < 6_000; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => sanitizePayload(wide)).toThrow("too many values");
  });
});

describe("Token leakage and refresh races", () => {
  test("error messages and bodies never echo the bearer token", async () => {
    const { fetch } = mockFetch(() => json({ message: `unauthorized for Bearer ${SECRET}` }, 401));
    const client = new OrchidClient({ fetch, accessToken: SECRET, maxRetries: 0 });
    const error = await client.loadBalancers.listAll({ subscriptionId: "subid" }).catch(
      (err: unknown) => err
    );
    expect(error instanceof ApiError).toBe(true);
    expect(error instanceof ApiError ? error.status : 0).toBe(401);
    const rendered = `${String((error as Error).message)} ${JSON.stringify(
      (error as ApiError).body
    )}`;
    expect(rendered).not.toContain(SECRET);
    expect(rendered).toContain("[redacted]");
    expect(redactSecrets(`Bearer ${SECRET}`)).not.toContain(SECRET);
  });

  test("network failures are redacted too", async () => {
    const fetchImpl: FetchLike = () => Promise.reject(new Error(`socket died: Bearer ${SECRET}`));
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.loadBalancers.listAll({ subscriptionId: "subid" }).catch(
      (err: unknown) => err
    );
    expect((error as Error).message).not.toContain(SECRET);
    expect((error as Error).message).toContain("[redacted]");
  });

  test("concurrent refreshes collapse into a single in-flight request", async () => {
    let refreshes = 0;
    const cache = new TokenCache(async () => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${refreshes}`;
    });
    const tokens = await Promise.all([cache.get(), cache.get(), cache.get(), cache.get()]);
    expect(refreshes).toBe(1);
    expect(new Set(tokens).size).toBe(1);
    const next = await cache.get();
    expect(refreshes).toBe(2);
    expect(next).toBe("token-2");
  });

  test("a failed refresh is not memoised and its message is redacted", async () => {
    let attempts = 0;
    const cache = new TokenCache(async () => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error(`refresh failed for Bearer ${SECRET}`);
      }
      return "good-token";
    });
    const failure = await cache.get().catch((err: unknown) => err);
    expect((failure as Error).message).not.toContain(SECRET);
    await expect(cache.get()).resolves.toBe("good-token");
    expect(attempts).toBe(2);
  });

  test("every MCP tool refuses traversal, CRLF and dangerous keys", () => {
    const tools = createMcpTools(new OrchidClient());
    expect(tools).toHaveLength(MCP_TOOLS.length);
    for (const tool of tools) {
      const attack = tool.inputSchema.safeParse({
        ...BASE,
        subscriptionId: "../evil",
        backendAddressPoolName: "../evil",
        frontendIPConfigurationName: "../evil",
        inboundNatRuleName: "../evil",
        loadBalancingRuleName: "../evil",
        outboundRuleName: "../evil",
        probeName: "../evil",
        apiVersion: "1\r\nX: y",
        body: { tags: { team: "core" } },
      });
      expect(attack.success).toBe(false);
      const polluted = tool.inputSchema.safeParse(
        hostileJson('{"subscriptionId":"subid","body":{"tags":{"__proto__":{"x":1}}}}')
      );
      expect(polluted.success).toBe(false);
    }
  });
});
