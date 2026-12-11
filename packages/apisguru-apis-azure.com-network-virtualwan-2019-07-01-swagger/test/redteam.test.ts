/**
 * Hostile red-team regression suite: every attack below must be REFUSED or
 * neutralised by the SDK / MCP surface, and no credential may ever appear in
 * a thrown error or a tool result.
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { MAX_DEPTH, guardJson, headerName, headerValue, redact } from "../src/guard";
import { ROUTES } from "../src/routes";
import { chaosMock, json, rejection, testClient } from "./chaos-mock";

const SUB = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RG = "TestRG";
const TOKEN = "super-secret-bearer-value";

/** A payload that must never reach a request. */
const protoPollution = (): unknown => JSON.parse('{"tags":{"__proto__":{"polluted":true}}}');

/** Build a payload nested `depth` levels deep without hand-written literals. */
function nest(depth: number): unknown {
  let node: unknown = { leaf: true };
  for (let i = 0; i < depth; i += 1) node = { child: node };
  return node;
}

function client(fetch: FetchLike, options: Record<string, unknown> = {}): OrchidClient {
  return new OrchidClient({ fetch, subscriptionId: SUB, maxRetries: 0, ...options });
}

describe("redteam: SSRF and origin override", () => {
  test("a credentialed base URL is rejected before any request", () => {
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com@evil.test" })).toThrow("Invalid base URL");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" })).toThrow("Invalid base URL");
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
  });

  test("traversal in the request path cannot escape the configured origin", () => {
    const mock = chaosMock(() => json({}));
    const sdk = client(mock.fetch, { baseUrl: "https://management.azure.com" });
    const url = sdk.buildUrl("/subscriptions/sub/providers/Microsoft.Network/virtualHubs");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname.startsWith("/subscriptions/sub/")).toBe(true);
  });

  test("a hostile subscription id is refused instead of rewiring the URL", async () => {
    const mock = chaosMock(() => json({}));
    const sdk = client(mock.fetch);
    for (const hostile of ["../admin", "sub/../..", "sub%2f..", "https://evil.test", "sub?x=1"]) {
      const error = await rejection(sdk.vpnSitesList({ subscriptionId: hostile }));
      expect(error instanceof Error).toBe(true);
      expect(mock.calls).toHaveLength(0);
    }
  });
});

describe("redteam: path traversal", () => {
  test("dot-dot, encoded slashes and encoded dots are refused in path parameters", async () => {
    const mock = chaosMock(() => json({}));
    const sdk = client(mock.fetch);
    const attacks = ["../../etc/passwd", "..", "a/../../b", "%2e%2e%2f", "a%2fb", "a%5cb", "hub\u0000name", "hub\r\nX: y"];
    for (const attack of attacks) {
      const error = await rejection(sdk.virtualHubsGet(RG, attack));
      expect(error instanceof Error).toBe(true);
      expect(String((error as Error).message)).toContain("Invalid path parameter");
      expect(String((error as Error).message)).not.toContain(TOKEN);
    }
    expect(mock.calls).toHaveLength(0);
  });

  test("an over-long path parameter is refused before the request is built", () => {
    expect(() =>
      OrchidClient.fillPath("/vpnSites/{vpnSiteName}", { vpnSiteName: "a".repeat(5000) })
    ).toThrow("Invalid path parameter");
    expect(() => OrchidClient.fillPath("/vpnSites/{vpnSiteName}", { vpnSiteName: "site-1_ok.(x)" })).not.toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("guardJson refuses __proto__, constructor and prototype keys", () => {
    expect(() => guardJson(protoPollution())).toThrow("Unsafe object key");
    expect(() => guardJson(JSON.parse('{"constructor":{"prototype":{"x":1}}}'))).toThrow("Unsafe object key");
    expect(() => guardJson({ nested: [{ ok: 1 }] })).not.toThrow();
  });

  test("a polluting body never reaches fetch and never pollutes Object.prototype", async () => {
    const mock = chaosMock(() => json({}));
    const sdk = client(mock.fetch);
    const error = await rejection(
      sdk.vpnSitesUpdateTags(RG, "site1", protoPollution() as unknown as { tags?: Record<string, string> })
    );
    expect(error instanceof Error).toBe(true);
    expect(mock.calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("the MCP schema rejects prototype-polluting tool input", async () => {
    const server = createMcpServer(client(chaosMock(() => json({})).fetch));
    const result = await server.callTool("vpn_sites_update_tags", {
      resourceGroupName: RG,
      vpnSiteName: "site1",
      body: protoPollution(),
    });
    expect(result.isError).toBe(true);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("CRLF is refused in custom header values and in the bearer token", async () => {
    const mock = chaosMock(() => json({}));
    const injected = client(mock.fetch, { headers: { "X-Tenant": "a\r\nX-Evil: 1" } });
    expect(await rejection(injected.vpnSitesList())).toBeInstanceOf(Error);
    const tokenClient = client(mock.fetch, { token: `${TOKEN}\r\nX-Evil: 1` });
    expect(await rejection(tokenClient.vpnSitesList())).toBeInstanceOf(Error);
    expect(mock.calls).toHaveLength(0);
  });

  test("separator characters and pollution keys are refused as header names", () => {
    expect(() => headerName("X-Ok")).not.toThrow();
    expect(() => headerName("X-Bad: value")).toThrow("Invalid header name");
    expect(() => headerName("X Bad")).toThrow("Invalid header name");
    expect(() => headerName("__proto__")).toThrow("Invalid header name");
    expect(() => headerValue("ok")).not.toThrow();
    expect(() => headerValue("ok\r\nSet-Cookie: sid=1")).toThrow("Invalid header value");
  });
});

describe("redteam: ReDoS and resource exhaustion", () => {
  test("a deeply nested body is refused without overflowing the stack", async () => {
    const mock = chaosMock(() => json({}));
    const sdk = client(mock.fetch);
    const error = await rejection(
      sdk.vpnSitesUpdateTags(RG, "site1", nest(MAX_DEPTH * 4) as unknown as { tags?: Record<string, string> })
    );
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).toContain("nesting too deep");
    expect(mock.calls).toHaveLength(0);
  });

  test("an oversized path parameter is rejected in bounded time", () => {
    const hostile = `${"a.".repeat(64)}${"b".repeat(200_000)}`;
    const start = Date.now();
    expect(() => OrchidClient.fillPath("/vpnSites/{vpnSiteName}", { vpnSiteName: hostile })).toThrow(
      "Invalid path parameter"
    );
    expect(Date.now() - start).toBeLessThan(500);
  });

  test("MCP schemas reject oversized and over-nested tool input", async () => {
    const server = createMcpServer(client(chaosMock(() => json({})).fetch));
    const deep = await server.callTool("vpn_sites_update_tags", {
      resourceGroupName: RG,
      vpnSiteName: "site1",
      body: nest(MAX_DEPTH * 4),
    });
    expect(deep.isError).toBe(true);
    const wide: Record<string, string> = {};
    for (let i = 0; i < 2000; i += 1) wide[`k${i}`] = "v";
    const huge = await server.callTool("vpn_sites_update_tags", {
      resourceGroupName: RG,
      vpnSiteName: "site1",
      body: { tags: wide },
    });
    expect(huge.isError).toBe(true);
  });
});

describe("redteam: credential leakage and refresh races", () => {
  test("a transport error echoing the bearer token is redacted", async () => {
    const echoing: FetchLike = async () => {
      throw new Error(`connection refused while sending Bearer ${TOKEN}`);
    };
    const sdk = client(echoing, { token: TOKEN });
    const error = await rejection(sdk.vpnSitesList());
    expect(error instanceof Error).toBe(true);
    expect(String((error as Error).message)).not.toContain(TOKEN);
    expect(String((error as Error).message)).toContain("[REDACTED]");
  });

  test("redact only rewrites messages that actually carry the secret", () => {
    expect(redact("boom", TOKEN)).toBe("boom");
    expect(redact(`bad ${TOKEN}`, TOKEN)).toBe("bad [REDACTED]");
  });

  test("MCP tool results never echo a SAS URL signature", async () => {
    const failing: FetchLike = async () => {
      throw new Error("download failed for https://blob.test/cfg?sig=abc123&se=2030");
    };
    const server = createMcpServer(client(failing));
    const result = await server.callTool("vpn_sites_list_by_resource_group", { resourceGroupName: RG });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("abc123");
  });

  test("concurrent refresh races yield exactly one refresh and one token generation", async () => {
    let refreshes = 0;
    const mock = chaosMock(() => json({ value: [] }));
    const oauth = {
      token: "expired",
      expiresAt: 1,
      refresh: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 10));
        return { token: `gen-${refreshes}`, expiresAt: Date.now() + 3_600_000 };
      },
    };
    const sdk = testClient(mock, { oauth });
    await Promise.all([
      sdk.vpnSitesList(),
      sdk.virtualHubsList(),
      sdk.virtualWansList(),
      sdk.vpnGatewaysList(),
      sdk.p2sVpnGatewaysList(),
    ]);
    expect(refreshes).toBe(1);
    const seen = new Set(mock.calls.map((call) => call.headers.get("Authorization")));
    expect(seen).toEqual(new Set(["Bearer gen-1"]));
  });

  test("every route row stays reachable after the hardening (no prototype bypass)", () => {
    const sdk = client(chaosMock(() => json({})).fetch);
    for (const [name] of ROUTES) {
      const method = (sdk as unknown as Record<string, unknown>)[name];
      expect(typeof method).toBe("function");
    }
    expect((sdk as unknown as Record<string, unknown>).constructor).toBe(OrchidClient);
    expect((sdk as unknown as Record<string, unknown>).toString).toBe(Object.prototype.toString);
  });
});
