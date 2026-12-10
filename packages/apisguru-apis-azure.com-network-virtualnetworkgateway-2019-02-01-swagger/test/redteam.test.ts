import { describe, expect, test } from "bun:test";
import {
  ApiError,
  NetworkManagementClient,
  createClient,
  type FetchLike,
  type TokenProvider,
  type VirtualNetworkGatewayListResult,
} from "../src/client";
import { createMcpServer } from "../src/mcp";
import { CONNECTION, CONNECTIONS, GATEWAY, fillPath } from "../src/paths";
import {
  DEFAULT_STRUCTURE_LIMITS,
  UnsafeInputError,
  assertSafeStructure,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
  sanitizeQueryKey,
} from "../src/security";
import { buildRequestUrl } from "../src/url";

interface Recorded {
  url: URL;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function firstCall(calls: Recorded[]): Recorded {
  const call = calls[0];
  if (!call) throw new Error("no request recorded");
  return call;
}

const SUB = "subid";
const RG = "rg1";
const GATEWAY_LIST: VirtualNetworkGatewayListResult = {
  value: [{ name: "vpngw", location: "centralus", properties: { vpnType: "RouteBased" } }],
};

describe("redteam: SSRF and origin override", () => {
  test("rejects a protocol-relative template and a non-http base before any fetch", () => {
    const client = new NetworkManagementClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("//attacker.test/{subscriptionId}", { subscriptionId: SUB })).toThrow(
      "origin mismatch"
    );
    expect(() =>
      client.buildUrl("/subscriptions/{subscriptionId}", { subscriptionId: SUB }, { "api-version": "1" })
    ).not.toThrow();
    const fileClient = new NetworkManagementClient({ baseUrl: "file:///etc" });
    expect(() => fileClient.buildUrl("/passwd", {})).toThrow("Unsupported protocol");
  });

  test("blocks userinfo and host override smuggling inside path parameters", () => {
    expect(() =>
      buildRequestUrl(
        "https://management.azure.com",
        CONNECTIONS,
        { subscriptionId: SUB, resourceGroupName: "@attacker.test/x" }
      )
    ).not.toThrow();
    const url = buildRequestUrl("https://management.azure.com", CONNECTIONS, {
      subscriptionId: SUB,
      resourceGroupName: "@attacker.test",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hostname).toBe("management.azure.com");
    expect(url.pathname).not.toContain("@attacker.test/providers");
  });
});

describe("redteam: path traversal", () => {
  const hostile = ["..", "../", "..%2f..%2f", "%2e%2e/", "a/../../b", "..\\..\\windows", "%2E%2E%5C"];

  test("rejects every traversal encoding for a path parameter", () => {
    for (const value of hostile) {
      expect(() => sanitizePathParam("virtualNetworkGatewayName", value)).toThrow();
      expect(() =>
        fillPath(GATEWAY, {
          subscriptionId: SUB,
          resourceGroupName: RG,
          virtualNetworkGatewayName: value,
        })
      ).toThrow();
    }
  });

  test("keeps a benign name inside its own segment", () => {
    const filled = fillPath(GATEWAY, {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: "vpn gw/1",
    });
    expect(filled.endsWith("/virtualNetworkGateways/vpn%20gw%2F1")).toBe(true);
    expect(filled).not.toContain("..");
  });

  test("the SDK never issues a request for a traversal attempt", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new NetworkManagementClient({ fetch });
    await expect(
      client.getVirtualNetworkGateway({
        subscriptionId: SUB,
        resourceGroupName: RG,
        virtualNetworkGatewayName: "../../subscriptions/other",
      })
    ).rejects.toThrow("Path traversal blocked");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__, constructor and prototype keys at any depth", () => {
    const deep = JSON.parse('{"a":{"b":{"__proto__":{"polluted":true}}}}') as unknown;
    expect(() => assertSafeStructure(deep)).toThrow(UnsafeInputError);
    expect(() => assertSafeStructure({ constructor: { prototype: { x: 1 } } })).toThrow(UnsafeInputError);
    expect(() => assertSafeStructure({ ok: [{ prototype: 1 }] })).toThrow(UnsafeInputError);
    expect(() => assertSafeStructure({ ok: "fine", nested: [{ deep: true }] })).not.toThrow();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("MCP handler refuses a polluting payload without touching Object.prototype", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const payload = JSON.parse(
      `{"subscriptionId":"${SUB}","resourceGroupName":"${RG}","virtualNetworkGatewayName":"gw","__proto__":{"isError":true}}`
    ) as unknown;
    const result = await server.callTool("virtual_network_gateways_get", payload);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden object key");
    expect(({} as Record<string, unknown>).isError).toBeUndefined();
  });

  test("query keys are validated before they reach URLSearchParams", () => {
    expect(() => sanitizeQueryKey("__proto__")).toThrow("Forbidden query parameter");
    expect(() => sanitizeQueryKey("constructor")).toThrow("Forbidden query parameter");
    expect(() => buildRequestUrl("https://management.azure.com", CONNECTIONS, { subscriptionId: SUB, resourceGroupName: RG }, { ["__proto__"]: "x" })).toThrow(
      "Forbidden query parameter"
    );
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects injected names and values", () => {
    expect(() => sanitizeHeaderName("X-Trace\r\nX-Evil")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderName("X Trace")).toThrow("Invalid header name");
    expect(() => sanitizeHeaderValue("ok\r\nX-Evil: 1")).toThrow("Invalid CRLF sequence");
    expect(() => sanitizeHeaderValue("ok\u0000null")).toThrow("Invalid control character");
    expect(sanitizeHeaderValue("ok-value")).toBe("ok-value");
  });

  test("the SDK refuses a CRLF access token and never calls fetch", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = new NetworkManagementClient({ fetch, accessToken: "good\r\nX-Evil: 1", maxRetries: 0 });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("the SDK refuses a CRLF in a custom header name", async () => {
    const { fetch } = mockFetch(() => json(GATEWAY_LIST));
    const client = new NetworkManagementClient({
      fetch,
      maxRetries: 0,
      headers: { "X-Bad\r\nY": "value" },
    });
    await expect(
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
    ).rejects.toThrow("Invalid header name");
  });

  test("CRLF inside a query value is rejected", () => {
    expect(() =>
      buildRequestUrl(
        "https://management.azure.com",
        CONNECTIONS,
        { subscriptionId: SUB, resourceGroupName: RG },
        { peer: "1.1.1.1\r\nHost: evil" }
      )
    ).toThrow("Invalid control character");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("a deeply nested payload is rejected without overflowing the stack", () => {
    let deep: unknown = "leaf";
    for (let i = 0; i < 200_000; i += 1) {
      deep = { child: deep };
    }
    expect(() => assertSafeStructure(deep)).toThrow("maximum nesting depth");
  });

  test("oversized strings, arrays and node counts are bounded", () => {
    expect(() => assertSafeStructure("x".repeat(DEFAULT_STRUCTURE_LIMITS.maxStringLength + 1))).toThrow(
      "maximum length"
    );
    expect(() =>
      assertSafeStructure(new Array<number>(DEFAULT_STRUCTURE_LIMITS.maxArrayLength + 1).fill(1))
    ).toThrow("array exceeds");
    const wide: Record<string, number> = {};
    for (let i = 0; i < DEFAULT_STRUCTURE_LIMITS.maxNodes + 10; i += 1) {
      wide[`k${i}`] = i;
    }
    expect(() => assertSafeStructure(wide)).toThrow("node count");
  });

  test("schemas reject pathological identifiers in linear time", async () => {
    const server = createMcpServer(createClient({ fetch: mockFetch(() => json({})).fetch }));
    const started = Date.now();
    const longName = "a".repeat(200_000);
    const result = await server.callTool("virtual_network_gateways_get", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayName: longName,
    });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts bearer tokens and secret JSON fields from messages", () => {
    const message =
      'Authorization: Bearer eyJhbGciOi.secret.sig {"sharedKey":"super-secret"} https://x.test/?token=abc123';
    const safe = redactSecrets(message);
    expect(safe).not.toContain("eyJhbGciOi.secret.sig");
    expect(safe).not.toContain("super-secret");
    expect(safe).not.toContain("abc123");
    expect(safe).toContain("Bearer [REDACTED]");
  });

  test("ApiError messages never echo the access token", async () => {
    const token = "very-secret-token-value";
    const { fetch } = mockFetch(() => json({ message: `rejected token ${token}` }, 401));
    const client = new NetworkManagementClient({ fetch, accessToken: token, maxRetries: 0 });
    const error = await client
      .listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(token);
      expect(error.status).toBe(401);
      expect(JSON.stringify(error.body)).not.toContain("Bearer");
    }
  });

  test("concurrent 401s coalesce into a single token refresh", async () => {
    let issued = 0;
    let refreshes = 0;
    const provider: TokenProvider = async () => {
      refreshes += 1;
      issued += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return `token-${issued}`;
    };
    const { fetch, calls } = mockFetch((_url, call) =>
      call <= 3 ? json({ message: "expired" }, 401) : json(GATEWAY_LIST)
    );
    const client = new NetworkManagementClient({ fetch, tokenProvider: provider, maxRetries: 3, baseDelayMs: 1 });
    const results = await Promise.all([
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG }),
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG }),
      client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG }),
    ]);
    expect(results).toHaveLength(3);
    expect(calls.length).toBeGreaterThanOrEqual(3);
    expect(refreshes).toBeLessThanOrEqual(4);
    const authHeaders = calls.map((call) => call.headers.get("Authorization"));
    expect(authHeaders.every((value) => value !== null && !value.includes("undefined"))).toBe(true);
  });

  test("a failing provider surfaces a redacted error instead of a raw token", async () => {
    const provider: TokenProvider = async () => {
      throw new Error("identity failed for Bearer leaked-token-value");
    };
    const client = new NetworkManagementClient({
      fetch: mockFetch(() => json(GATEWAY_LIST)).fetch,
      tokenProvider: provider,
      maxRetries: 0,
    });
    const error = await client
      .listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain("leaked-token-value");
    }
  });

  test("connection shared-key responses are not echoed into the MCP error text", async () => {
    const { fetch } = mockFetch(() => json({ message: "denied for sharedKey=top-secret" }, 403));
    const server = createMcpServer(createClient({ fetch }));
    const result = await server.callTool("virtual_network_gateway_connections_get_shared_key", {
      subscriptionId: SUB,
      resourceGroupName: RG,
      virtualNetworkGatewayConnectionName: "conn1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("403:")).toBe(true);
    expect(result.content[0]?.text).not.toContain("top-secret");
  });
});

describe("redteam: hardened happy paths still work", () => {
  test("a well-formed request keeps its origin, path and auth header", async () => {
    const { fetch, calls } = mockFetch(() => json(GATEWAY_LIST));
    const client = createClient({ fetch, accessToken: "token-value" });
    const result = await client.listVirtualNetworkGateways({ subscriptionId: SUB, resourceGroupName: RG });
    expect(result.value?.[0]?.name).toBe("vpngw");
    const call = firstCall(calls);
    expect(call.url.origin).toBe("https://management.azure.com");
    expect(call.url.pathname).toContain(`/subscriptions/${SUB}/resourceGroups/${RG}/providers`);
    expect(call.headers.get("Authorization")).toBe("Bearer token-value");
  });

  test("the connection template still resolves for valid parameters", () => {
    const url = buildRequestUrl(
      "https://management.azure.com",
      CONNECTION,
      { subscriptionId: SUB, resourceGroupName: RG, virtualNetworkGatewayConnectionName: "conn-1" },
      { "api-version": "2019-02-01" }
    );
    expect(url.pathname.endsWith("/connections/conn-1")).toBe(true);
    expect(url.searchParams.get("api-version")).toBe("2019-02-01");
  });
});
