import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  UnsafeInputError,
  encodeSegment,
  redactSecrets,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { assertSafeToolInput, createMcpServer, createMcpTools } from "../src/mcp";

const SUB = "00000000-0000-0000-0000-000000000000";
const RG = "rg1";
const GATEWAY = "vpngw";
const CONNECTION = "connS2S";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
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
      body: typeof init?.body === "string" ? init.body : undefined,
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

function capture(run: () => unknown): unknown {
  try {
    run();
  } catch (error) {
    return error;
  }
  return undefined;
}

/** Build an object with a real own `__proto__` key (a literal would set the prototype). */
function ownKeyObject(key: string, value: unknown): Record<string, QueryValue> {
  const source = JSON.parse(`{"${key}":${JSON.stringify(value)}}`) as Record<string, QueryValue>;
  return Object.fromEntries(Object.entries(source));
}

describe("redteam: SSRF and origin override", () => {
  test("rejects base URLs with embedded credentials, fragments and foreign schemes", () => {
    expect(capture(() => new OrchidClient({ baseUrl: "https://user:pass@evil.example" }))).toBeInstanceOf(
      UnsafeInputError
    );
    expect(capture(() => new OrchidClient({ baseUrl: "https://management.azure.com/#@evil.example" }))).toBeInstanceOf(
      UnsafeInputError
    );
    expect(capture(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }))).toBeInstanceOf(UnsafeInputError);
    expect(capture(() => new OrchidClient({ baseUrl: "gopher://evil.example" }))).toBeInstanceOf(UnsafeInputError);
  });

  test("keeps every request on the configured origin even with hostile path input", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(capture(() => client.buildUrl("//evil.example/subscriptions"))).toBeInstanceOf(UnsafeInputError);
    expect(capture(() => client.buildUrl("/subscriptions/../../evil.example"))).toBeInstanceOf(UnsafeInputError);
    expect(capture(() => client.buildUrl("/subscriptions/%2e%2e/evil"))).toBeInstanceOf(UnsafeInputError);
    const url = client.buildUrl("/subscriptions/abc/resourceGroups/rg/providers/Microsoft.Network");
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("enforces the configured base path prefix", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/tenant-a" });
    expect(client.buildUrl("/tenant-a/subscriptions/x").pathname).toBe("/tenant-a/subscriptions/x");
    expect(capture(() => client.buildUrl("/subscriptions/x"))).toBeInstanceOf(UnsafeInputError);
  });
});

describe("redteam: path traversal", () => {
  test("encodeSegment rejects dot segments, encoded traversal and raw slashes", () => {
    for (const hostile of ["../etc", "..%2f..", "%2e%2e", "a\\b", "..", "%2F", "%5C"]) {
      expect(capture(() => encodeSegment(hostile))).toBeInstanceOf(UnsafeInputError);
    }
    expect(encodeSegment("rg 1")).toBe("rg%201");
    expect(encodeSegment("a/b")).toBe("a%2Fb");
  });

  test("SDK path parameters reject traversal without issuing a request", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.getVirtualNetworkGateway({ resourceGroupName: "../escape", virtualNetworkGatewayName: GATEWAY })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    await expect(
      client.getConnection({ resourceGroupName: RG, virtualNetworkGatewayConnectionName: "..%2f..%2fsecrets" })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("MCP schemas reject traversal in resource names", () => {
    const tools = createMcpTools(new OrchidClient({ subscriptionId: SUB }));
    const tool = tools.find((entry) => entry.name === "virtual_network_gateways_get");
    if (!tool) throw new Error("virtual_network_gateways_get tool missing");
    expect(tool.inputSchema.safeParse({ resourceGroupName: "../rg", virtualNetworkGatewayName: GATEWAY }).success).toBe(
      false
    );
    expect(tool.inputSchema.safeParse({ resourceGroupName: RG, virtualNetworkGatewayName: "..%2f" }).success).toBe(false);
    expect(tool.inputSchema.safeParse({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY }).success).toBe(true);
  });
});

describe("redteam: prototype pollution", () => {
  test("request bodies with __proto__ or constructor.prototype are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const polluted = { tags: ownKeyObject("__proto__", { polluted: true }) } as unknown as Record<string, string>;
    await expect(
      client.updateVirtualNetworkGatewayTags({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY }, polluted)
    ).rejects.toBeInstanceOf(UnsafeInputError);
    const nested = {
      properties: { a: { constructor: { prototype: { escalated: true } } } },
    } as unknown as { properties: Record<string, unknown> };
    await expect(
      client.createOrUpdateLocalNetworkGateway({ resourceGroupName: RG, localNetworkGatewayName: "lgw" }, nested)
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(({} as Record<string, unknown>).escalated).toBeUndefined();
  });

  test("query keys cannot pollute the parameter bag", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(capture(() => client.buildUrl("/subscriptions/x", ownKeyObject("__proto__", "1")))).toBeInstanceOf(
      UnsafeInputError
    );
    expect(capture(() => client.buildUrl("/subscriptions/x", { "a b": "1" }))).toBeInstanceOf(UnsafeInputError);
  });

  test("MCP input guard rejects polluted payloads at any depth", async () => {
    const polluted = { body: { properties: ownKeyObject("__proto__", { admin: true }) } };
    expect(capture(() => assertSafeToolInput(polluted))).toBeInstanceOf(UnsafeInputError);
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const result = await server.callTool("local_network_gateways_update_tags", {
      resourceGroupName: RG,
      localNetworkGatewayName: "lgw",
      body: { tags: { constructor: { x: 1 } } },
    });
    expect(result.isError).toBe(true);
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("header values with CRLF are rejected at construction and at request time", async () => {
    expect(capture(() => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } }))).toBeInstanceOf(
      UnsafeInputError
    );
    expect(capture(() => new OrchidClient({ headers: { "Bad Name": "value" } }))).toBeInstanceOf(UnsafeInputError);
    expect(capture(() => new OrchidClient({ headers: { Host: "evil.example" } }))).toBeInstanceOf(UnsafeInputError);
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.getVirtualNetworkGateway({ resourceGroupName: "rg\nX-Injected: 1", virtualNetworkGatewayName: GATEWAY })
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });

  test("token providers returning CRLF cannot smuggle headers", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getAccessToken: async () => "token\r\nX-Injected: 1",
    });
    await expect(client.listConnections({ resourceGroupName: RG })).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS and payload denial of service", () => {
  test("deeply nested MCP input is rejected without recursion", () => {
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 40; i += 1) {
      cursor.next = {};
      cursor = cursor.next as Record<string, unknown>;
    }
    expect(capture(() => assertSafeToolInput(deep))).toBeInstanceOf(UnsafeInputError);
  });

  test("bulk-limit DOS payloads are rejected", () => {
    const wide = Object.fromEntries(Array.from({ length: 600_000 }, (_, i) => [`w${i}`, i]));
    expect(capture(() => assertSafeToolInput(wide))).toBeInstanceOf(UnsafeInputError);
    expect(capture(() => assertSafeToolInput({ tags: Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`k${i}`, i])) }))).toBeUndefined();
  });

  test("cyclic tool input is rejected without a stack overflow", () => {
    const cyclic: Record<string, unknown> = { name: "loop" };
    cyclic.self = cyclic;
    expect(capture(() => assertSafeToolInput(cyclic))).toBeInstanceOf(UnsafeInputError);
  });

  test("pathological strings stay linear-time for the segment validator", () => {
    const started = Date.now();
    for (const hostile of ["a".repeat(200) + "%2", "%".repeat(100), "a..".repeat(40), "\\".repeat(60)]) {
      capture(() => encodeSegment(hostile));
    }
    expect(Date.now() - started).toBeLessThan(200);
  });

  test("oversized request bodies and query values are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    const huge = { tags: { blob: "x".repeat(1_200_000) } };
    await expect(
      client.updateLocalNetworkGatewayTags({ resourceGroupName: RG, localNetworkGatewayName: "lgw" }, huge)
    ).rejects.toBeInstanceOf(UnsafeInputError);
    await expect(
      client.getAdvertisedRoutes({ resourceGroupName: RG, virtualNetworkGatewayName: GATEWAY }, "1".repeat(600))
    ).rejects.toBeInstanceOf(UnsafeInputError);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: auth leakage and refresh races", () => {
  test("concurrent requests share one token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      getAccessToken: async () => {
        refreshes += 1;
        await Promise.resolve();
        return `token-${refreshes}`;
      },
    });
    await Promise.all([
      client.listConnections({ resourceGroupName: RG }),
      client.listLocalNetworkGateways({ resourceGroupName: RG }),
      client.listVirtualNetworkGateways({ resourceGroupName: RG }),
    ]);
    expect(refreshes).toBe(1);
  });

  test("a 401 invalidates the cached token so the next call refreshes it", async () => {
    let refreshes = 0;
    let served = 0;
    const { fetch } = mockFetch(() => {
      served += 1;
      return served === 1 ? json({ error: { code: "Unauthorized" } }, 401) : json({ value: [] });
    });
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      subscriptionId: SUB,
      getAccessToken: async () => {
        refreshes += 1;
        return `token-${refreshes}`;
      },
    });
    await client.listConnections({ resourceGroupName: RG }).catch((error: unknown) => error);
    await client.listConnections({ resourceGroupName: RG });
    expect(refreshes).toBe(2);
  });

  test("error messages never echo bearer tokens or secrets", () => {
    const token = "eyJhbGciOiJSUzI1NiJ9.secret-signature";
    expect(redactSecrets(`Authorization: Bearer ${token}`)).not.toContain(token);
    expect(redactSecrets('{"sharedKey":"SuperSecret123"}')).not.toContain("SuperSecret123");
    expect(redactSecrets("radiusServerSecret=TopSecretValue")).not.toContain("TopSecretValue");
  });

  test("ApiError text from a failing request carries no credentials", async () => {
    const token = "eyJhbGciOiJSUzI1NiJ9.leaky";
    const { fetch } = mockFetch(() => json({ error: { code: "Forbidden", message: `token ${token} rejected` } }, 403));
    const client = new OrchidClient({
      fetch,
      maxRetries: 0,
      subscriptionId: SUB,
      getAccessToken: async () => token,
    });
    const error = await client
      .getConnection({ resourceGroupName: RG, virtualNetworkGatewayConnectionName: CONNECTION })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(token);
      expect(error.status).toBe(403);
    }
  });

  test("tool error text is redacted before it reaches the MCP client", async () => {
    const { fetch } = mockFetch(() => json({ error: { message: "bad sharedKey=LeakedSecret" } }, 400));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: SUB }));
    const result = await server.callTool("virtual_network_gateways_get", {
      resourceGroupName: RG,
      virtualNetworkGatewayName: GATEWAY,
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain("LeakedSecret");
  });
});
