/**
 * Hostile red-team exploit regression suite.
 *
 * Covers SSRF/origin override, path traversal, prototype pollution,
 * CRLF/header injection, oversized/deeply nested payload denial-of-service,
 * token leakage in errors and concurrent OAuth refresh races.
 */
import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  type ConnectionSharedKey,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const RG = { subscriptionId: "sub", resourceGroupName: "rg1" };
const CONN = { ...RG, virtualNetworkGatewayConnectionName: "conn1" };
const GW = { ...RG, virtualNetworkGatewayName: "vpngw1" };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function mockFetch(handler: () => Response): { fetch: FetchLike; bodies: (string | null)[] } {
  const bodies: (string | null)[] = [];
  const fetchImpl: FetchLike = async (_input, init) => {
    bodies.push(typeof init?.body === "string" ? init.body : null);
    return handler();
  };
  return { fetch: fetchImpl, bodies };
}

describe("SSRF and origin override", () => {
  test("blocks protocol-relative paths and credential-bearing base URLs", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.example/steal")).toThrow("Protocol-relative");
    expect(() =>
      new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" }).buildUrl("/subscriptions")
    ).toThrow("credentials");
    expect(() =>
      new OrchidClient({ baseUrl: "https://management.azure.com?next=http://169.254.169.254" }).buildUrl(
        "/subscriptions"
      )
    ).toThrow("query or fragment");
  });

  test("rejects Host and Content-Length header overrides", async () => {
    const client = new OrchidClient({
      headers: { Host: "evil.example", "Content-Length": "1" },
      fetch: async () => json({}),
      maxRetries: 0,
    });
    await expect(client.localNetworkGatewaysList(RG)).rejects.toThrow("Forbidden header");
  });
});

describe("path parameter injection", () => {
  test("blocks traversal sequences in path parameters", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    for (const evil of ["..", "../subscriptions", "%2e%2e", "a/../../b", "a%2F..%2Fb"]) {
      await expect(
        client.virtualNetworkGatewaysGet({ ...GW, virtualNetworkGatewayName: evil })
      ).rejects.toThrow("Path traversal");
    }
    await expect(
      client.virtualNetworkGatewaysGet({ ...GW, virtualNetworkGatewayName: "a\\b" })
    ).rejects.toThrow("Invalid path separator");
  });

  test("blocks CRLF and control characters in path parameters", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    await expect(
      client.virtualNetworkGatewaysGet({ ...GW, virtualNetworkGatewayName: "gw\r\n1" })
    ).rejects.toThrow("control character");
  });

  test("rejects oversized path parameters", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    await expect(
      client.localNetworkGatewaysList({ subscriptionId: "s".repeat(2000), resourceGroupName: "rg1" })
    ).rejects.toThrow("too long");
  });
});

describe("prototype pollution", () => {
  test("strips __proto__ keys from request bodies without polluting Object.prototype", async () => {
    const { fetch, bodies } = mockFetch(() => json({ value: "k" }));
    const client = new OrchidClient({ fetch });
    const evilBody: ConnectionSharedKey = JSON.parse('{"value":"k","__proto__":{"polluted":true}}');
    await client.virtualNetworkGatewayConnectionsSetSharedKey(CONN, evilBody);
    const sent = JSON.parse(bodies[0] ?? "null") as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
    expect(sent["value"]).toBe("k");
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("ignores prototype-mutating query keys", () => {
    const client = new OrchidClient();
    const query: Record<string, QueryValue> = JSON.parse(
      '{"__proto__":"evil","constructor":"evil","api-version":"2017-11-01"}'
    );
    const url = client.buildUrl("/subscriptions", query);
    expect(url.searchParams.has("__proto__")).toBe(false);
    expect(url.searchParams.has("constructor")).toBe(false);
    expect(url.searchParams.get("api-version")).toBe("2017-11-01");
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF injection in the bearer token", async () => {
    const client = new OrchidClient({
      accessToken: "token\r\nX-Injected: evil",
      fetch: async () => json({}),
      maxRetries: 0,
    });
    await expect(client.localNetworkGatewaysList(RG)).rejects.toThrow("Invalid control character");
  });

  test("rejects malformed and CRLF-injected custom headers", async () => {
    const badName = new OrchidClient({
      headers: { "Bad Header": "v" },
      fetch: async () => json({}),
      maxRetries: 0,
    });
    await expect(badName.localNetworkGatewaysList(RG)).rejects.toThrow("Invalid header name");

    const badValue = new OrchidClient({
      headers: { "X-Trace": "ok\r\nX-Injected: evil" },
      fetch: async () => json({}),
      maxRetries: 0,
    });
    await expect(badValue.localNetworkGatewaysList(RG)).rejects.toThrow("Invalid control character");
  });
});

describe("denial of service", () => {
  test("rejects oversized request bodies", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    await expect(
      client.virtualNetworkGatewayConnectionsSetSharedKey(CONN, { value: "x".repeat(1_100_000) })
    ).rejects.toThrow("maximum request body size");
  });

  test("rejects deeply nested request bodies", async () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    const root: Record<string, unknown> = {};
    let cursor = root;
    for (let i = 0; i < 40; i += 1) {
      const next: Record<string, unknown> = {};
      cursor["value"] = next;
      cursor = next;
    }
    await expect(
      client.virtualNetworkGatewayConnectionsSetSharedKey(CONN, root as unknown as ConnectionSharedKey)
    ).rejects.toThrow("nesting too deep");
  });

  test("rejects deeply nested JSON responses", async () => {
    const deep = "[".repeat(300) + "]".repeat(300);
    const client = new OrchidClient({
      fetch: async () => new Response(deep, { status: 200 }),
      maxRetries: 0,
    });
    await expect(client.localNetworkGatewaysList(RG)).rejects.toThrow("nesting too deep");
  });

  test("path guards stay linear on adversarial dotted names (ReDoS regression)", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const evil = "a.".repeat(400) + "a";
    const start = performance.now();
    for (let i = 0; i < 20; i += 1) {
      await client.virtualNetworkGatewaysGet({ ...GW, virtualNetworkGatewayName: evil });
    }
    expect(performance.now() - start).toBeLessThan(2000);
  });
});

describe("token leakage and refresh races", () => {
  test("redacts tokens from transport error messages", async () => {
    const token = "super-secret-token-value";
    const client = new OrchidClient({
      accessToken: token,
      maxRetries: 0,
      fetch: async () => {
        throw new Error(`connect failed for Bearer ${token}`);
      },
    });
    const error = await client.localNetworkGatewaysList(RG).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
      expect(error.message).toContain("[REDACTED]");
    }
  });

  test("redacts secrets in error response bodies", async () => {
    const token = "super-secret-token-value";
    const client = new OrchidClient({
      accessToken: token,
      maxRetries: 0,
      fetch: async () => json({ authorization: `Bearer ${token}`, message: `leak ${token}` }, 400),
    });
    const error = await client.localNetworkGatewaysList(RG).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      const body = error.body as Record<string, unknown>;
      expect(body["authorization"]).toBe("[REDACTED]");
      expect(String(body["message"])).not.toContain(token);
    }
  });

  test("coalesces concurrent OAuth refreshes into a single token request", async () => {
    let calls = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      tokenProvider: async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${calls}`;
      },
    });
    await Promise.all([
      client.localNetworkGatewaysList(RG),
      client.localNetworkGatewaysList(RG),
      client.localNetworkGatewaysList(RG),
      client.localNetworkGatewaysList(RG),
    ]);
    expect(calls).toBe(1);
  });
});

describe("MCP boundary hardening", () => {
  test("MCP schemas reject prototype-polluting keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "local_network_gateways_get");
    if (!tool) {
      throw new Error("local_network_gateways_get tool missing");
    }
    const polluted: unknown = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"rg","localNetworkGatewayName":"lgw","__proto__":{"polluted":true}}'
    );
    expect(tool.inputSchema.safeParse(polluted).success).toBe(false);
    expect(({} as Record<string, unknown>)["polluted"]).toBeUndefined();
  });

  test("MCP handler rejects oversized path parameters through the SDK guard", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const result = await server.callTool("local_network_gateways_list", {
      subscriptionId: "s".repeat(5000),
      resourceGroupName: "rg",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("too long");
  });

  test("MCP schemas reject deeply nested input quickly", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const root: Record<string, unknown> = { subscriptionId: "s", resourceGroupName: "rg" };
    let cursor = root;
    for (let i = 0; i < 200; i += 1) {
      const next: Record<string, unknown> = {};
      cursor["tags"] = next;
      cursor = next;
    }
    const start = performance.now();
    const result = await server.callTool("local_network_gateways_list", root);
    expect(result.isError).toBe(true);
    expect(performance.now() - start).toBeLessThan(1000);
  });
});
