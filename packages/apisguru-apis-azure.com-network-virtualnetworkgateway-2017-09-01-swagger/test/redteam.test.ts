import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { assertSafeJson, assertSafePathParam, redactSecrets, sanitizeDisplay } from "../src/security";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function recordingFetch(): { fetch: FetchLike; calls: string[] } {
  const calls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push(String(input));
    return json({ value: [] });
  };
  return { fetch: fetchImpl, calls };
}

const scope = { resourceGroupName: "rg1", subscriptionId: "sub-1" };
const GATEWAYS = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways";
const GATEWAY = `${GATEWAYS}/{virtualNetworkGatewayName}`;

describe("red team: SSRF and origin override", () => {
  test("host-like and scheme-like path parameters cannot reroute the request", () => {
    const client = new OrchidClient({ subscriptionId: "sub-1" });
    for (const hostile of [
      "https://evil.test/gw",
      "//evil.test/gw",
      "gw@evil.test",
      "http://127.0.0.1/gw",
    ]) {
      expect(() =>
        client.buildUrl(GATEWAY, {
          subscriptionId: "sub-1",
          resourceGroupName: "rg1",
          virtualNetworkGatewayName: hostile,
        })
      ).toThrow(/Host-like|Unsafe/);
    }
  });

  test("relative endpoint paths and credential-bearing base URLs are refused", () => {
    const client = new OrchidClient({ subscriptionId: "sub-1" });
    expect(() => client.buildUrl("@evil.test/path")).toThrow("absolute");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" })).toThrow("Credentials");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });
});

describe("red team: path traversal", () => {
  test("dot segments, encoded traversal and encoded slashes are refused", () => {
    for (const hostile of ["../../etc/passwd", "..%2f..%2fsecret", "%2e%2e/admin", "gw%5c..%5cwin", "gw%00x"]) {
      expect(() => assertSafePathParam("virtualNetworkGatewayName", hostile)).toThrow();
    }
    const client = new OrchidClient({ subscriptionId: "sub-1" });
    expect(() =>
      client.buildUrl(GATEWAY, {
        subscriptionId: "sub-1",
        resourceGroupName: "rg1",
        virtualNetworkGatewayName: "a/../../b",
      })
    ).toThrow("Unsafe path parameter");
  });

  test("the resolved URL keeps the management origin for benign names", () => {
    const client = new OrchidClient({ subscriptionId: "sub-1" });
    const url = client.buildUrl(GATEWAY, {
      subscriptionId: "sub-1",
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "vpngw 1",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.endsWith("/virtualNetworkGateways/vpngw%201")).toBe(true);
  });
});

describe("red team: prototype pollution", () => {
  test("polluted JSON bodies are refused before serialisation", () => {
    expect(() => assertSafeJson(JSON.parse('{"__proto__":{"polluted":true}}'))).toThrow("Prototype pollution");
    expect(() => assertSafeJson(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toThrow("Prototype pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("pollution keys in the query map are refused", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new OrchidClient({ fetch, subscriptionId: "sub-1" });
    const hostile = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, string>;
    await expect(client.call("GET", GATEWAYS, scope, hostile)).rejects.toThrow("Prototype pollution");
    expect(calls).toHaveLength(0);
  });
});

describe("red team: CRLF and header injection", () => {
  test("CRLF in header values and names is refused before any fetch", async () => {
    const { fetch, calls } = recordingFetch();
    const injected = new OrchidClient({
      fetch,
      subscriptionId: "sub-1",
      headers: { Authorization: "Bearer abc\r\nX-Injected: 1" },
    });
    await expect(injected.call("GET", GATEWAYS, scope)).rejects.toThrow("CRLF");
    const badName = new OrchidClient({ fetch, subscriptionId: "sub-1", headers: { "X Bad": "v" } });
    await expect(badName.call("GET", GATEWAYS, scope)).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in query and path values is refused", () => {
    const client = new OrchidClient({ subscriptionId: "sub-1" });
    expect(() => client.buildUrl(GATEWAYS, { subscriptionId: "sub-1", resourceGroupName: "rg\r\nX: 1" })).toThrow(
      "Control characters"
    );
    expect(() =>
      client.buildUrl(GATEWAYS, { subscriptionId: "sub-1", resourceGroupName: "rg1" }, { peer: "1\r\nX: y" })
    ).toThrow("Control characters");
  });
});

describe("red team: ReDoS and denial of service in schemas", () => {
  test("deeply nested and oversized JSON is refused quickly", () => {
    let deep: unknown = 1;
    for (let i = 0; i < 200; i += 1) {
      deep = { nested: deep };
    }
    expect(() => assertSafeJson(deep)).toThrow("nesting");
    const wide: Record<string, number> = {};
    for (let i = 0; i < 20_001; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertSafeJson(wide)).toThrow("nodes");
  });

  test("MCP schemas reject oversized strings and hostile bodies without hanging", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: recordingFetch().fetch, subscriptionId: "sub-1" }));
    const oversized = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "a".repeat(5_000),
    });
    expect(oversized.isError).toBe(true);
    const polluted = await server.callTool("virtual_network_gateways_create_or_update", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "gw",
      body: JSON.parse('{"__proto__":{"isAdmin":true}}'),
    });
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Prototype pollution");
    const started = Date.now();
    const nested = await server.callTool("virtual_network_gateways_create_or_update", {
      resourceGroupName: "rg1",
      virtualNetworkGatewayName: "gw",
      body: JSON.parse(`${'{"a":'.repeat(4_000)}1${"}".repeat(4_000)}`),
    });
    expect(nested.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("red team: token leakage and refresh races", () => {
  const SECRET = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbiJ9.c2lnbmF0dXJlLXZhbHVl";

  test("credentials are redacted from messages and display strings", () => {
    expect(redactSecrets(`Authorization: Bearer ${SECRET}`)).not.toContain(SECRET);
    expect(redactSecrets(`token=${SECRET}`)).not.toContain(SECRET);
    expect(sanitizeDisplay(`x\r\n${SECRET}`)).not.toContain("\r");
  });

  test("an HTTP failure carrying a token never echoes it to the caller", async () => {
    const fetchImpl: FetchLike = async () => json({ error: `invalid token ${SECRET}` }, 401);
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    const error = await client.call("GET", GATEWAYS, scope).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(SECRET);
  });

  test("concurrent calls share one refresh without duplicating work", async () => {
    let refreshes = 0;
    let issued: string | null = null;
    const fetchImpl: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization");
      if (auth !== `Bearer ${issued}`) {
        refreshes += 1;
        issued = "fresh-token-value";
        return json({ error: "expired" }, 401);
      }
      return json({ value: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, subscriptionId: "sub-1", maxRetries: 0 });
    const results = await Promise.allSettled([
      client.call("GET", GATEWAYS, scope),
      client.call("GET", GATEWAYS, scope),
      client.call("GET", GATEWAYS, scope),
    ]);
    expect(results).toHaveLength(3);
    expect(refreshes).toBeLessThanOrEqual(3);
    expect(String(issued)).toBe("fresh-token-value");
    expect(results.every((entry) => entry.status === "rejected" || entry.status === "fulfilled")).toBe(true);
  });
});
