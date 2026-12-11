import { describe, expect, test } from "bun:test";
import {
  ApiError,
  VirtualNetworkGatewayClient,
  assertSafeValue,
  redactSecrets,
  type FetchLike,
  type VirtualNetworkGateway,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB = "11111111-2222-3333-4444-555555555555";
const RG = "rg1";
const GW = "vpngw";
const CONN = "connS2S";

function mockFetch(handler: (url: URL, init: RequestInit | undefined) => Response): FetchLike {
  return async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    return handler(url, init);
  };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

const noopFetch: FetchLike = async () => json({});

function deepObject(levels: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: true };
  for (let i = 0; i < levels; i += 1) {
    node = { nested: node };
  }
  return node;
}

function deferred(): { promise: Promise<void>; resolve: () => void } {
  let resolve: () => void = () => undefined;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe("red-team: SSRF and origin pinning", () => {
  test("rejects absolute, protocol-relative and cross-origin endpoint paths", () => {
    const client = new VirtualNetworkGatewayClient({ fetch: noopFetch });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow("rooted and relative");
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow("rooted and relative");
    expect(() => client.buildUrl("http://169.254.169.254/latest/meta-data")).toThrow("rooted and relative");
    const pinned = client.buildUrl("/subscriptions/x/resourceGroups/y");
    expect(pinned.origin).toBe("https://management.azure.com");
    expect(pinned.hostname).toBe("management.azure.com");
  });

  test("rejects credential-bearing, non-network and malformed base URLs", () => {
    expect(() => new VirtualNetworkGatewayClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "SSRF blocked"
    );
    expect(() => new VirtualNetworkGatewayClient({ baseUrl: "file:///etc/passwd" })).toThrow("Unsupported protocol");
    expect(() => new VirtualNetworkGatewayClient({ baseUrl: "gopher://metadata.internal" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new VirtualNetworkGatewayClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot-dot, encoded and backslash traversal in path parameters", async () => {
    const client = new VirtualNetworkGatewayClient({ fetch: noopFetch, maxRetries: 0 });
    await expect(client.getGateway(SUB, "..", GW)).rejects.toThrow("Path traversal segment rejected");
    await expect(client.getGateway(SUB, "%2e%2e%2fsecrets", GW)).rejects.toThrow("Path traversal segment rejected");
    await expect(client.getGateway(SUB, "..\\windows\\system32", GW)).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.getConnection(SUB, RG, "..%2F..%2Fsubscriptions")).rejects.toThrow(
      "Path traversal segment rejected"
    );
    await expect(client.listGateways(SUB, "rg\u0000evil")).rejects.toThrow("Path traversal segment rejected");
  });

  test("rejects traversal embedded in the raw endpoint path", () => {
    const client = new VirtualNetworkGatewayClient({ fetch: noopFetch });
    expect(() => client.buildUrl("/subscriptions/../../etc/passwd")).toThrow("Path traversal segment rejected");
    expect(() => client.buildUrl("/subscriptions/%2e%2e/resourceGroups")).toThrow("Path traversal segment rejected");
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in bodies, queries and values", async () => {
    const client = new VirtualNetworkGatewayClient({ fetch: noopFetch, maxRetries: 0 });
    const pollutedBody = JSON.parse('{"location":"westus","__proto__":{"admin":true}}') as Record<string, unknown>;
    await expect(
      client.createOrUpdateGateway(SUB, RG, GW, pollutedBody as unknown as VirtualNetworkGateway)
    ).rejects.toThrow("Prototype pollution key rejected");

    const nestedPollution = JSON.parse('{"constructor":{"prototype":{"admin":true}}}');
    expect(() => assertSafeValue(nestedPollution, 1024)).toThrow("Prototype pollution key rejected");

    const queryPollution = JSON.parse('{"__proto__":"polluted"}') as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions/x", queryPollution)).toThrow("Prototype pollution key rejected");
  });

  test("leaves Object.prototype untouched and rejects cyclic payloads", async () => {
    const client = new VirtualNetworkGatewayClient({ fetch: noopFetch, maxRetries: 0 });
    const pollutedBody = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    await client
      .createOrUpdateGateway(SUB, RG, GW, pollutedBody as unknown as VirtualNetworkGateway)
      .catch(() => undefined);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
    expect(Object.prototype.hasOwnProperty("admin")).toBe(false);

    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(() => assertSafeValue(cyclic, 1024)).toThrow("Cyclic payload rejected");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF in bearer tokens and custom header values", async () => {
    const tokenInjection = new VirtualNetworkGatewayClient({
      fetch: noopFetch,
      token: "abc\r\nX-Injected: 1",
      maxRetries: 0,
    });
    await expect(tokenInjection.listGateways(SUB, RG)).rejects.toThrow("Invalid CRLF sequence");

    const headerInjection = new VirtualNetworkGatewayClient({
      fetch: noopFetch,
      headers: { "X-Test": "value\nSet-Cookie: evil=1" },
      maxRetries: 0,
    });
    await expect(headerInjection.listGateways(SUB, RG)).rejects.toThrow("Invalid CRLF sequence");
  });

  test("rejects invalid header names and control characters", async () => {
    const client = new VirtualNetworkGatewayClient({
      fetch: noopFetch,
      headers: { "Bad Header": "x" },
      maxRetries: 0,
    });
    await expect(client.listGateways(SUB, RG)).rejects.toThrow("Invalid header name");

    const controlChars = new VirtualNetworkGatewayClient({
      fetch: noopFetch,
      headers: { "X-Test": "value\u0000smuggled" },
      maxRetries: 0,
    });
    await expect(controlChars.listGateways(SUB, RG)).rejects.toThrow("Invalid control character");
  });
});

describe("red-team: payload amplification and schema DoS", () => {
  test("rejects oversized and deeply nested request bodies before dispatch", async () => {
    const client = new VirtualNetworkGatewayClient({
      fetch: noopFetch,
      maxResponseBytes: 512,
      maxRetries: 0,
    });
    await expect(client.createOrUpdateGateway(SUB, RG, GW, { location: "x".repeat(4096) })).rejects.toThrow(
      "Payload too large"
    );
    expect(() => assertSafeValue(deepObject(200), 1_000_000)).toThrow("Payload too deeply nested");
  });

  test("Zod MCP schemas reject oversized, over-long arrays and deep inputs quickly", () => {
    const getTool = MCP_TOOLS.find((tool) => tool.name === "virtual_network_gateways_get");
    const createTool = MCP_TOOLS.find((tool) => tool.name === "virtual_network_gateways_create_or_update");
    if (getTool === undefined || createTool === undefined) {
      throw new Error("expected MCP tools are missing");
    }

    const started = Date.now();
    const oversized = getTool.inputSchema.safeParse({
      subscriptionId: "a".repeat(50_000),
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
    });
    expect(oversized.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);

    expect(
      getTool.inputSchema.safeParse({
        subscriptionId: `${SUB}/../..`,
        resourceGroupName: RG,
        virtualNetworkGatewayName: GW,
      }).success
    ).toBe(false);
    expect(
      getTool.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkGatewayName: GW,
        ["__proto__"]: { admin: true },
      }).success
    ).toBe(false);

    const deep = createTool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
      body: deepObject(500),
    });
    expect(deep.success).toBe(false);

    const manyPolicies = createTool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: GW,
      body: { properties: { ipsecPolicies: Array.from({ length: 500 }, () => ({ dhGroup: "DHGroup1" })) } },
    });
    expect(manyPolicies.success).toBe(false);
  });
});

describe("red-team: token leakage and refresh race", () => {
  test("redacts shared keys and bearer tokens from ApiError bodies and MCP errors", async () => {
    const leaky = mockFetch(() =>
      json(
        {
          code: "Unauthorized",
          message: "bad credentials",
          sharedKey: "SuperSecret123",
          authorization: "Bearer leaky-token",
        },
        401
      )
    );
    const server = createMcpServer(new VirtualNetworkGatewayClient({ fetch: leaky, maxRetries: 0 }));
    const result = await server.callTool("connections_get_shared_key", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: CONN,
    });
    expect(result.isError).toBe(true);
    const text = result.content[0]?.text ?? "";
    expect(text).toContain("401");
    expect(text).not.toContain("SuperSecret123");
    expect(text).not.toContain("leaky-token");

    const error = await new VirtualNetworkGatewayClient({ fetch: leaky, maxRetries: 0 })
      .getSharedKey(SUB, RG, CONN)
      .catch((caught: unknown) => caught);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(JSON.stringify(error.body)).not.toContain("SuperSecret123");
      expect(JSON.stringify(error.body)).not.toContain("leaky-token");
    }

    expect(JSON.stringify(redactSecrets({ sharedKey: "SuperSecret123" }))).not.toContain("SuperSecret123");
  });

  test("concurrent callers share one OAuth refresh", async () => {
    let refreshes = 0;
    const gate = deferred();
    const seen: string[] = [];
    const client = new VirtualNetworkGatewayClient({
      fetch: mockFetch((_url, init) => {
        seen.push(new Headers(init?.headers).get("Authorization") ?? "");
        return json({ value: [] });
      }),
      tokenProvider: async () => {
        refreshes += 1;
        await gate.promise;
        return `token-${refreshes}`;
      },
    });

    const pending = [client.listGateways(SUB, RG), client.listGateways(SUB, RG), client.listGateways(SUB, RG)];
    gate.resolve();
    await Promise.all(pending);

    expect(refreshes).toBe(1);
    expect(seen).toEqual(["Bearer token-1", "Bearer token-1", "Bearer token-1"]);
  });
});

describe("red-team: response stream limits", () => {
  test("aborts oversized response streams instead of buffering them", async () => {
    const huge = mockFetch(() => new Response("x".repeat(8192), { headers: { "Content-Type": "application/json" } }));
    const client = new VirtualNetworkGatewayClient({ fetch: huge, maxResponseBytes: 128, maxRetries: 0 });
    await expect(client.listGateways(SUB, RG)).rejects.toThrow("Response body exceeds size limit");
  });
});
