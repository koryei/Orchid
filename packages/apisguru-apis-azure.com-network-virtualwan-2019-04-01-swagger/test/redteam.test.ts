import { describe, expect, test } from "bun:test";
import {
  ApiError,
  VirtualWanClient,
  assertSafePayload,
  redactSecrets,
  type FetchLike,
  type VirtualHub,
} from "../src/client";
import { MCP_TOOLS, createMcpServer, safeJsonText } from "../src/mcp";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";

describe("redteam: SSRF and origin override", () => {
  test("blocks absolute URL override and protocol-relative paths from escaping the origin", () => {
    const client = new VirtualWanClient();
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Protocol-relative path rejected");
    expect(() => client.buildUrl("/providers?x=1")).toThrow("Query or fragment in request path rejected");
    expect(() => client.buildUrl("/providers#frag")).toThrow("Query or fragment in request path rejected");
    expect(() => client.buildUrl("/providers\\..\\evil")).toThrow("Malformed request path rejected");
    const url = client.buildUrl("/providers/Microsoft.Network/virtualHubs");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.pathname).toBe("/providers/Microsoft.Network/virtualHubs");
  });

  test("blocks cloud metadata endpoints, credentials and non-http schemes in the base URL", () => {
    expect(() => new VirtualWanClient({ baseUrl: "http://169.254.169.254" }).buildUrl("/x")).toThrow(
      "Cloud metadata endpoint blocked"
    );
    expect(() => new VirtualWanClient({ baseUrl: "http://user:pass@example.test" }).buildUrl("/x")).toThrow(
      "Credentials in base URL rejected"
    );
    expect(() => new VirtualWanClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    expect(() => new VirtualWanClient({ baseUrl: "https://management.azure.com" }).buildUrl("/x")).not.toThrow();
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded traversal and encoded slashes in path parameters", async () => {
    const client = new VirtualWanClient({ fetch: mockFetch(() => json({})).fetch });
    await expect(client.vpnSitesGet(SUB, RG, "..")).rejects.toThrow("Path traversal segment rejected");
    await expect(client.vpnSitesGet(SUB, RG, "%2e%2e")).rejects.toThrow("Path traversal segment rejected");
    await expect(client.vpnSitesGet(SUB, RG, "..%2f..%2fadmin")).rejects.toThrow("Path separator rejected");
    await expect(client.vpnSitesGet(SUB, RG, "a/b")).rejects.toThrow("Path separator rejected");
    await expect(client.vpnSitesGet(SUB, RG, "a%2Fb")).rejects.toThrow("Path separator rejected");
    await expect(client.vpnSitesGet(SUB, RG, "a\\b")).rejects.toThrow("Path separator rejected");
    await expect(client.vpnSitesGet(SUB, RG, "bad\r\nX: y")).rejects.toThrow("Control character rejected");
  });

  test("keeps legitimate identifiers intact after rejection checks", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US" }));
    const client = new VirtualWanClient({ fetch });
    await client.vpnSitesGet(SUB, RG, "vpnSite.1_a-b");
    expect(new URL(calls[0]?.url ?? "").pathname).toBe(
      `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/vpnSites/vpnSite.1_a-b`
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__/constructor/prototype keys in request bodies and query strings", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US" }));
    const client = new VirtualWanClient({ fetch });
    const polluted = JSON.parse('{"location":"West US","__proto__":{"polluted":true}}') as VirtualHub;
    await expect(client.virtualHubsCreateOrUpdate(SUB, RG, "hub1", polluted)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(calls).toHaveLength(0);
    expect(() => client.buildUrl("/x", { constructor: "1" })).toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects polluted JSON response bodies and strips pollution keys from tool text", async () => {
    const pollutedBody = new Response('{"value":[],"__proto__":{"admin":true}}', { status: 200 });
    const client = new VirtualWanClient({ fetch: mockFetch(() => pollutedBody).fetch, maxRetries: 0 });
    await expect(client.virtualHubsList(SUB)).rejects.toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
    const text = safeJsonText(JSON.parse('{"ok":1,"__proto__":{"admin":true}}'));
    expect(text).toBe('{"ok":1}');
    expect(() => assertSafePayload({ a: { b: { c: 1 } } })).not.toThrow();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in bearer tokens and custom header values", async () => {
    const { fetch, calls } = mockFetch(() => json({ location: "West US" }));
    const withToken = new VirtualWanClient({ fetch, token: "abc\r\nX-Injected: 1", maxRetries: 0 });
    await expect(withToken.vpnSitesList(SUB)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);

    const withHeader = new VirtualWanClient({ fetch, headers: { "X-Custom": "ok\nX-Injected: 1" }, maxRetries: 0 });
    await expect(withHeader.vpnSitesList(SUB)).rejects.toThrow("Invalid CRLF sequence");

    const badName = new VirtualWanClient({ fetch, headers: { "X Bad\r\nName": "1" }, maxRetries: 0 });
    await expect(badName.vpnSitesList(SUB)).rejects.toThrow("Invalid header name rejected");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("bounds key length, rejects oversized arrays and deep nesting quickly", async () => {
    const server = createMcpServer(new VirtualWanClient({ fetch: mockFetch(() => json({})).fetch }));
    const longKey = await server.callTool("vpn_sites_get", { subscriptionId: "a".repeat(5000), resourceGroupName: RG, vpnSiteName: "s" });
    expect(longKey.isError).toBe(true);

    let deep: Record<string, unknown> = { addressPrefixes: ["10.0.0.0/24"] };
    for (let i = 0; i < 200; i += 1) {
      deep = { virtualNetworkConnections: [deep] };
    }
    const started = Date.now();
    const nested = await server.callTool("virtual_hubs_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "hub1",
      body: { location: "West US", properties: deep },
    });
    expect(nested.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2000);

    const hugeArray = await server.callTool("virtual_hubs_create_or_update", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualHubName: "hub1",
      body: { location: "West US", properties: { virtualNetworkConnections: new Array(10_000).fill({}) } },
    });
    expect(hugeArray.isError).toBe(true);

    expect(() => assertSafePayload(new Array(1).fill(0).reduce((acc) => ({ nested: acc }), {}))).not.toThrow();
  });
});

describe("redteam: token leakage and OAuth refresh race", () => {
  test("redacts bearer tokens and signed-URL secrets from errors and tool output", async () => {
    expect(redactSecrets("failed with Bearer abc.def-ghi")).toBe("failed with Bearer [REDACTED]");
    expect(redactSecrets("https://blob.example/x?sig=supersecret&se=2024")).toBe(
      "https://blob.example/x?sig=[REDACTED]&se=[REDACTED]"
    );
    const leaky = new VirtualWanClient({
      token: "super-secret-token",
      maxRetries: 0,
      fetch: async () => {
        throw new Error("network down for Bearer super-secret-token");
      },
    });
    const error = await leaky.vpnSitesList(SUB).catch((err: unknown) => err);
    expect(error).toBeInstanceOf(Error);
    expect((error as Error).message).not.toContain("super-secret-token");
    expect((error as Error).message).toContain("[REDACTED]");
  });

  test("single-flight refresh: concurrent 401s trigger exactly one refresh and retry with the new token", async () => {
    let refreshes = 0;
    const { fetch, calls } = mockFetch((_url, _call, ) => json({ location: "West US" }));
    const expiring: FetchLike = async (input, init) => {
      const headers = new Headers(init?.headers);
      if (headers.get("Authorization") === "Bearer stale-token") {
        return json({ message: "expired" }, 401);
      }
      return fetch(input, init);
    };
    const client = new VirtualWanClient({
      fetch: expiring,
      token: "stale-token",
      maxRetries: 2,
      baseDelayMs: 1,
      refreshToken: async (current) => {
        refreshes += 1;
        expect(current).toBe("stale-token");
        await new Promise((resolve) => setTimeout(resolve, 5));
        return "fresh-token";
      },
    });
    const results = await Promise.all([client.vpnSitesList(SUB), client.vpnSitesList(SUB)]);
    expect(results).toHaveLength(2);
    expect(refreshes).toBe(1);
    expect(calls[calls.length - 1]?.headers.get("Authorization")).toBe("Bearer fresh-token");
  });
});

describe("redteam: MCP schema integrity", () => {
  test("every tool schema rejects polluted keys and traversal-like keys", () => {
    const polluted = JSON.parse(`{"subscriptionId":"${SUB}","__proto__":{"x":1}}`) as Record<string, unknown>;
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
      expect(tool.inputSchema.safeParse({ subscriptionId: "..", resourceGroupName: RG }).success).toBe(false);
    }
  });

  test("ApiError carries status without echoing the request token", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied" }, 403));
    const client = new VirtualWanClient({ fetch, token: "tok-123", maxRetries: 0 });
    const error = await client.vpnSitesList(SUB).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(403);
      expect(error.message).not.toContain("tok-123");
    }
  });
});
