import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  SecurityError,
  TokenRefresher,
  assertSafeJsonDepth,
  redactSecrets,
  type FetchLike,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(
  handler: (url: URL, call: number, headers: Headers) => Response
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const headers = new Headers(init?.headers);
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers,
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length, headers);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function caught(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to throw");
}

async function caughtAsync(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
  } catch (error) {
    return error;
  }
  throw new Error("expected the call to reject");
}

const SUB = "sub-1";
const RG = "rg-1";
const SECRET = "sup3r-s3cret-token-value";

describe("redteam: SSRF and origin override", () => {
  test("refuses userinfo, foreign schemes and absolute-URL path overrides", () => {
    for (const baseUrl of ["https://management.azure.com@evil.test", "file:///etc/passwd", "gopher://management.azure.com"]) {
      const error = caught(() => new OrchidClient({ baseUrl }).buildUrl("/x"));
      expect(error instanceof SecurityError).toBe(true);
      expect((error as SecurityError).vector).toBe("ssrf");
      expect(String(error)).not.toContain(SECRET);
    }
    const pinned = new OrchidClient({ baseUrl: "https://management.azure.com" });
    for (const target of ["http://169.254.169.254/metadata", "http://127.0.0.1:8080/x", "http://[::1]/x"]) {
      const error = caught(() => pinned.buildUrl(target));
      expect(error instanceof SecurityError).toBe(true);
      expect((error as SecurityError).vector).toBe("ssrf");
    }
    const sameOrigin = pinned.buildUrl("/subscriptions/sub-1/providers/Microsoft.Network/virtualNetworks");
    expect(sameOrigin.origin).toBe("https://management.azure.com");
  });

  test("never contacts the network when a path tries to override the host", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    for (const payload of ["//evil.test/steal", "http://evil.test/steal", "\\\\evil.test\\steal"]) {
      const error = await caughtAsync(client.getVirtualNetwork({ virtualNetworkName: payload }));
      expect(error instanceof SecurityError).toBe(true);
    }
    expect(calls).toHaveLength(0);
    await client.getVirtualNetwork({ virtualNetworkName: "@evil.test" });
    expect(calls).toHaveLength(1);
    expect(new URL(calls[0]?.url ?? "").origin).toBe("https://management.azure.com");
    expect(new URL(calls[0]?.url ?? "").hostname).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("refuses plain, percent-encoded and double-encoded traversal segments", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    for (const payload of ["..%2f..%2fadmin", "%2e%2e/%2e%2e/admin", "%252e%252e%252fadmin", "..\\..\\admin"]) {
      const error = await caughtAsync(client.getSubnet({ virtualNetworkName: "vnet-1", subnetName: payload }));
      expect(error instanceof SecurityError).toBe(true);
      expect((error as SecurityError).vector).toBe("path-traversal");
    }
    expect(calls).toHaveLength(0);
  });

  test("still encodes hostile but harmless names into a single path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "ok" }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await client.getSubnet({ virtualNetworkName: "vnet-1", subnetName: "a;b=c d" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/subnets/a%3Bb%3Dc%20d")).toBe(true);
    expect(pathname.includes("/../")).toBe(false);
  });
});

describe("redteam: prototype pollution", () => {
  test("refuses __proto__ / constructor / prototype keys in JSON bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet-1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const polluted = JSON.parse('{"properties":{"addressPrefix":"10.0.0.0/24"},"__proto__":{"polluted":true}}');
    const error = await caughtAsync(
      client.createOrUpdateSubnet({ virtualNetworkName: "vnet-1", subnetName: "subnet-1", body: polluted })
    );
    expect(error instanceof SecurityError).toBe(true);
    expect((error as SecurityError).vector).toBe("prototype-pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(calls).toHaveLength(0);
  });

  test("refuses dangerous query parameter names", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const query = JSON.parse('{"__proto__":"x","api-version":"2017-03-01"}') as Record<string, string>;
    const error = caught(() => client.buildUrl("/subscriptions/sub-1/x", query));
    expect(error instanceof SecurityError).toBe(true);
    expect((error as SecurityError).vector).toBe("prototype-pollution");
  });

  test("keeps a prototype-free copy of a clean body", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "subnet-1" }, 201));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    await client.createOrUpdateSubnet({
      virtualNetworkName: "vnet-1",
      subnetName: "subnet-1",
      body: { properties: { addressPrefix: "10.0.0.0/24" } },
    });
    const sent = JSON.parse(calls[0]?.body ?? "{}");
    expect(sent).toEqual({ properties: { addressPrefix: "10.0.0.0/24" } });
    expect(Object.getPrototypeOf(sent)).toBe(Object.prototype);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses CRLF in header names, header values and query values", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const hostileHeaders: readonly Record<string, string>[] = [
      { "X-Test": "a\r\nSet-Cookie: evil=1" },
      { "X-Test\nInjected": "value" },
    ];
    for (const headers of hostileHeaders) {
      const client = new OrchidClient({ fetch, subscriptionId: SUB, headers, maxRetries: 0 });
      const error = await caughtAsync(client.listAllVirtualNetworks());
      expect(error instanceof SecurityError).toBe(true);
      expect((error as SecurityError).vector).toBe("header-injection");
    }
    const queryClient = new OrchidClient({ fetch, subscriptionId: SUB, resourceGroupName: RG });
    const queryError = await caughtAsync(
      queryClient.checkIpAddressAvailability({ virtualNetworkName: "v", ipAddress: "1.2.3.4\r\nX" })
    );
    expect(queryError instanceof SecurityError).toBe(true);
    expect((queryError as SecurityError).vector).toBe("crlf-injection");
    expect(calls).toHaveLength(0);
  });

  test("refuses CRLF in the bearer token and sends it only once when clean", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const hostile = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "abc\r\nX: y", maxRetries: 0 });
    expect(await caughtAsync(hostile.listAllVirtualNetworks())).toBeInstanceOf(SecurityError);
    expect(calls).toHaveLength(0);
    const clean = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "token-abc" });
    await clean.listAllVirtualNetworks();
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-abc");
    expect([...(calls[0]?.headers.keys() ?? [])].filter((k) => k.toLowerCase() === "authorization")).toHaveLength(1);
  });
});

describe("redteam: ReDoS, oversized payload and deep nesting", () => {
  test("refuses deeply nested MCP input before Zod runs", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    let nested: unknown = { addressPrefix: "10.0.0.0/24" };
    for (let i = 0; i < 5_000; i += 1) {
      nested = { properties: nested };
    }
    const result = await server.callTool("subnets_create_or_update", {
      virtualNetworkName: "vnet-1",
      subnetName: "subnet-1",
      body: nested,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth");
  });

  test("refuses oversized identifiers and payloads in linear time", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch(() => json({})).fetch, subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "subnets_create_or_update");
    if (!tool) {
      throw new Error("subnets_create_or_update tool missing");
    }
    const started = Date.now();
    const huge = tool.inputSchema.safeParse({
      virtualNetworkName: "v".repeat(100_000),
      subnetName: "subnet-1",
      body: {},
    });
    const hugePayload = tool.inputSchema.safeParse({
      virtualNetworkName: "vnet-1",
      subnetName: "subnet-1",
      body: { properties: { addressPrefix: "10.0.0.0/24".repeat(50_000) } },
    });
    expect(huge.success).toBe(false);
    expect(hugePayload.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(() => assertSafeJsonDepth({ a: { b: { c: 1 } } }, 2)).toThrow("nesting depth");
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("redacts bearer tokens and JWT-shaped secrets from any text", () => {
    const text = `HTTP 401 for GET /x: Authorization: Bearer ${SECRET}`;
    const redacted = redactSecrets(text);
    expect(redacted).not.toContain(SECRET);
    expect(redacted).toContain("[REDACTED]");
    expect(redactSecrets("jwt eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl")).not.toContain("eyJhbGciOiJIUzI1NiJ9");
  });

  test("401 errors never echo the access token", async () => {
    const { fetch } = mockFetch(() => json({ message: `invalid token ${SECRET}` }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: SECRET, maxRetries: 0 });
    const error = await caughtAsync(client.listAllVirtualNetworks());
    expect(String(error)).not.toContain(SECRET);
    expect(String(error)).toContain("HTTP 401");
  });

  test("concurrent 401 responses share exactly one token refresh", async () => {
    let issued = 0;
    const stale = "stale-token-value";
    const { fetch, calls } = mockFetch((_url, _call, headers) =>
      headers.get("Authorization") === `Bearer ${stale}` ? json({ message: "expired" }, 401) : json({ value: [] })
    );
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      accessToken: stale,
      maxRetries: 4,
      baseDelayMs: 1,
      refreshToken: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `fresh-token-${issued}`;
      },
    });
    const results = await Promise.all([
      client.listAllVirtualNetworks(),
      client.listAllVirtualNetworks(),
      client.listAllVirtualNetworks(),
    ]);
    expect(results).toHaveLength(3);
    expect(issued).toBe(1);
    const authHeaders = calls.map((call) => call.headers.get("Authorization") ?? "");
    expect(authHeaders).toContain("Bearer fresh-token-1");
    expect(authHeaders.filter((value) => value === `Bearer ${stale}`)).toHaveLength(3);
  });

  test("refresh failure is reported without leaking the stale token", async () => {
    const stale = "stale-token-value";
    const refresher = new TokenRefresher(stale, () => Promise.reject(new Error("refresh denied")));
    const error = await caughtAsync(refresher.refreshOnce());
    expect(String(error)).toContain("refresh denied");
    expect(String(error)).not.toContain(stale);
    expect(refresher.current()).toBe(stale);
    expect(refresher.refreshes).toBe(0);
  });
});
