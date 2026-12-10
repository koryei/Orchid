import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  UnsafeInputError,
  createClient,
  redactSecrets,
  sanitizePayload,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, assertSafeMcpInput, createMcpServer } from "../src/mcp";

const SUB_ID = "subid";
const RG = "rg1";
const GW = "vpngw";
const NET = `/subscriptions/${SUB_ID}/resourceGroups/${RG}/providers/Microsoft.Network`;
const GW_PATH = `${NET}/virtualNetworkGateways/${GW}`;
const GW_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/virtualNetworkGateways/{virtualNetworkGatewayName}";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, init);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const GATEWAY = { name: GW, properties: { gatewayType: "Vpn" } };

describe("redteam: SSRF / origin override", () => {
  test("blocks cloud metadata hosts, credential-bearing and non-http base URLs", () => {
    const targets = [
      "http://169.254.169.254",
      "http://metadata.google.internal",
      "https://user:secret@management.azure.com",
      "ftp://management.azure.com",
      "http://100.100.100.200",
    ];
    for (const baseUrl of targets) {
      const client = new OrchidClient({ baseUrl, subscriptionId: SUB_ID });
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow(UnsafeInputError);
    }
  });

  test("never lets a path parameter rewrite the request origin or host", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const hostile = [
      "https://evil.example",
      "//evil.example",
      "@evil.example",
      "\\\\evil.example",
      "..%2F..%2F..%2Fetc",
      "evil.example#@management.azure.com",
      "rg1?x=https://evil.example",
    ];
    for (const value of hostile) {
      try {
        const url = client.buildUrl(GW_TEMPLATE, {
          subscriptionId: SUB_ID,
          resourceGroupName: value,
          virtualNetworkGatewayName: GW,
        });
        expect(url.origin).toBe("https://management.azure.com");
        expect(url.host).toBe("management.azure.com");
        expect(url.search).toBe("");
        expect(url.pathname.split("/resourceGroups/")[1]?.split("/")[0]).toBe(encodeURIComponent(value));
      } catch (error) {
        expect(error instanceof UnsafeInputError).toBe(true);
      }
    }
    expect(calls).toHaveLength(0);
    await client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW });
    expect(calls[0]?.url.origin).toBe("https://management.azure.com");
    expect(calls[0]?.url.pathname).toBe(GW_PATH);
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded slashes and backslashes in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const hostile = ["../admin", "..", "a/b", "a\\b", "%2e%2e%2fadmin", "%2F", "a%5Cb", "a\u0000b", "x\r\nHost: evil"];
    for (const value of hostile) {
      expect(() =>
        client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
          subscriptionId: SUB_ID,
          resourceGroupName: value,
        })
      ).toThrow(UnsafeInputError);
    }
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      subscriptionId: SUB_ID,
      resourceGroupName: "rg-1.prod (east)",
    });
    expect(url.pathname).toBe(`/subscriptions/${SUB_ID}/resourceGroups/${encodeURIComponent("rg-1.prod (east)")}`);
    expect(url.pathname.split("/")).toHaveLength(5);
  });

  test("rejects inherited path parameters from the prototype chain", () => {
    const params = Object.create({ resourceGroupName: "rg1" }) as Record<string, string>;
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", params)
    ).toThrow("Missing required path parameter: resourceGroupName");
  });
});

describe("redteam: prototype pollution", () => {
  test("sanitizePayload rejects __proto__/constructor/prototype keys without polluting Object.prototype", () => {
    const payload = JSON.parse('{"tags":{"__proto__":{"polluted":"yes"}}}') as Record<string, unknown>;
    expect(() => sanitizePayload(payload)).toThrow(UnsafeInputError);
    const nested = JSON.parse(
      '{"properties":{"constructor":{"prototype":{"polluted":"yes"}}}}'
    ) as Record<string, unknown>;
    expect(() => sanitizePayload(nested)).toThrow(UnsafeInputError);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("HTTP requests and MCP tools reject pollution keys in bodies and query maps", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    const hostileBody = JSON.parse('{"properties":{"__proto__":{"isAdmin":true}}}') as Record<string, unknown>;
    await expect(
      client.createOrUpdateVirtualNetworkGateway(
        { resourceGroupName: RG, virtualNetworkGatewayName: GW },
        hostileBody as never
      )
    ).rejects.toThrow(UnsafeInputError);
    expect(() =>
      client.buildUrl(
        "/subscriptions/{subscriptionId}/x",
        { subscriptionId: SUB_ID },
        { ["__proto__"]: "polluted" } as Record<string, string>
      )
    ).toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);

    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    const result = await server.callTool(
      "virtual_network_gateways_get",
      JSON.parse(
        '{"subscriptionId":"subid","resourceGroupName":"rg1","virtualNetworkGatewayName":"gw","__proto__":{"x":1}}'
      )
    );
    expect(result.isError).toBe(true);
  });

  test("sanitized payloads keep data own-property only", () => {
    const cleaned = sanitizePayload({ a: 1, nested: { b: [1, 2] } }) as Record<string, unknown>;
    expect(Object.getPrototypeOf(cleaned)).toBeNull();
    expect(JSON.parse(JSON.stringify(cleaned))).toEqual({ a: 1, nested: { b: [1, 2] } });
  });
});

describe("redteam: CRLF / header injection", () => {
  test("rejects CR/LF and control characters in custom headers, tokens and query values", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const headerClient = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Test": "value\r\nSet-Cookie: session=evil" },
    });
    await expect(headerClient.listVirtualNetworkGateways({ resourceGroupName: RG })).rejects.toThrow(
      UnsafeInputError
    );

    const tokenClient = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: "abc\r\nX-Injected: 1" });
    await expect(tokenClient.listVirtualNetworkGateways({ resourceGroupName: RG })).rejects.toThrow(
      UnsafeInputError
    );

    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID });
    await expect(
      client.getBgpPeerStatus({ resourceGroupName: RG, virtualNetworkGatewayName: GW }, "1.2.3.4\nX: y")
    ).rejects.toThrow(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("honours a clean header set exactly", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, headers: { "X-Trace": "abc-123" } });
    await client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW });
    expect(calls[0]?.headers.get("X-Trace")).toBe("abc-123");
    expect(calls[0]?.headers.get("Set-Cookie")).toBeNull();
  });
});

describe("redteam: ReDoS / oversized and deep payloads", () => {
  test("assertSafeMcpInput rejects deep nesting, cycles and oversized strings", () => {
    const root: Record<string, unknown> = {};
    let deep = root;
    for (let i = 0; i < 200; i += 1) {
      const next: Record<string, unknown> = {};
      deep.next = next;
      deep = next;
    }
    expect(() => assertSafeMcpInput(root)).toThrow(RangeError);

    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafeMcpInput(cyclic)).toThrow(RangeError);
    expect(() => assertSafeMcpInput({ blob: "x".repeat(200_000) })).toThrow(RangeError);
    expect(() => assertSafeMcpInput({ ok: "value", list: [1, 2, { nested: true }] })).not.toThrow();
  });

  test("MCP handlers return an error result instead of overflowing on hostile nesting", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB_ID }));
    let deep: Record<string, unknown> = {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
    };
    for (let i = 0; i < 500; i += 1) {
      deep = { nested: deep };
    }
    const result = await server.callTool("virtual_network_gateways_get", deep);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe MCP input");
  });

  test("strict Zod schemas bound unbounded strings, arrays and unknown keys", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "virtual_network_gateways_create_or_update");
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const base = { subscriptionId: SUB_ID, resourceGroupName: RG, virtualNetworkGatewayName: GW };
    const hugeTags = {
      tags: Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`k${i}`, "v".repeat(5000)])),
    };
    expect(tool.inputSchema.safeParse({ ...base, parameters: { properties: {}, ...hugeTags } }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ ...base, parameters: { properties: {} } }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ ...base, parameters: { properties: {} }, extra: 1 }).success).toBe(false);
  });

  test("response bodies above the cap are rejected rather than buffered", async () => {
    const { fetch } = mockFetch(() => json({ value: "x" }, 200, { "Content-Length": String(64 * 1024 * 1024) }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    await expect(client.listVirtualNetworkGateways({ resourceGroupName: RG })).rejects.toThrow(/exceeds/);
  });
});

describe("redteam: auth leakage and token refresh race", () => {
  test("redactSecrets removes bearer tokens and opaque secrets from messages", () => {
    const token = "eyJhbGciOiJSUzI1NiJ9.super-secret-token-value";
    const redacted = redactSecrets(`failed with Bearer ${token}`, [token]);
    expect(redacted).not.toContain(token);
    expect(redacted).toContain("[REDACTED]");
    expect(redactSecrets("key abcdefghijklmnopqrstuvwxyz0123456789ABCDEFGH")).toBe("key [REDACTED]");
  });

  test("API errors and MCP error results never echo the access token", async () => {
    const token = "header.payload.signature-secret";
    const { fetch } = mockFetch(() => json({ error: { code: "Unauthorized", message: `bad token ${token}` } }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: token, maxRetries: 0 });
    const error = await client.listVirtualNetworkGateways({ resourceGroupName: RG }).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(token);
    }
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUB_ID, accessToken: token, maxRetries: 0 })
    );
    const result = await server.callTool("virtual_network_gateways_list", {
      subscriptionId: SUB_ID,
      resourceGroupName: RG,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(token);
  });

  test("concurrent requests share a single token refresh instead of racing", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY));
    let refreshes = 0;
    const client = createClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all(
      Array.from({ length: 8 }, () =>
        client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW })
      )
    );
    expect(refreshes).toBe(1);
    expect(new Set(calls.map((call) => call.headers.get("Authorization")))).toEqual(new Set(["Bearer token-1"]));
    client.invalidateToken();
    await client.getVirtualNetworkGateway({ resourceGroupName: RG, virtualNetworkGatewayName: GW });
    expect(refreshes).toBe(2);
    expect(calls[calls.length - 1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });
});
