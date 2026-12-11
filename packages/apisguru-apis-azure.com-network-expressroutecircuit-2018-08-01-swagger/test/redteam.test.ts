import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafePayload,
  type ExpressRouteCircuitListResult,
  type FetchLike,
  type QueryValue,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

interface Recorded {
  url: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (call: number) => Response): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const LIST: ExpressRouteCircuitListResult = { value: [{ name: "c1", location: "westus" }] };
const BASE = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "c1" };

describe("red-team: SSRF and origin override", () => {
  test("base URL with embedded credentials is refused", () => {
    const client = new OrchidClient({ baseUrl: "https://user:pass@evil.test" });
    expect(() => client.buildUrl("/subscriptions")).toThrow("Credentials in base URL");
  });

  test("protocol-relative and backslash paths cannot escape the origin", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("single-slash");
    expect(() => client.buildUrl("/subscriptions/..\\..\\evil")).toThrow("Illegal characters");
  });

  test("host-injection through the subscriptionId path parameter is neutralised", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    const result = await client.expressRouteCircuitsListAll({
      subscriptionId: "evil.test#@attacker.test",
    });
    expect(calls).toHaveLength(1);
    const url = new URL(calls[0]?.url ?? "");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.hash).toBe("");
    expect(result).toEqual(LIST);
  });

  test("query parameters cannot smuggle a new origin or CRLF", () => {
    const client = new OrchidClient();
    expect(() =>
      client.buildUrl("/subscriptions", { "api-version": "1\r\nHost: evil.test" })
    ).toThrow("Invalid control character");
    const polluted = JSON.parse('{"__proto__":"x"}') as Record<string, QueryValue>;
    expect(() => client.buildUrl("/subscriptions", polluted)).toThrow("Prototype pollution key");
  });
});

describe("red-team: path traversal in path parameters", () => {
  test("raw dot-dot is rejected before any request", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    for (const circuitName of ["../../subscriptions/other", "..%2Fother", "a/../b"]) {
      await expect(client.expressRouteCircuitsGet({ ...BASE, circuitName })).rejects.toThrow(
        "Path traversal sequence rejected"
      );
    }
    expect(calls).toHaveLength(0);
  });

  test("encoded dot-dot never reaches the wire as a traversal", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitsGet({ ...BASE, circuitName: "%2e%2e%2fother" });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname).not.toContain("..");
    expect(pathname).toContain("%252e%252e%252fother");
    expect(pathname.startsWith("/subscriptions/sub/resourceGroups/rg1/")).toBe(true);
  });

  test("encoded slashes stay inside one path segment", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitsListArpTable({
      ...BASE,
      peeringName: "p1",
      devicePath: "%2F%2E%2E",
    });
    const pathname = new URL(calls[0]?.url ?? "").pathname;
    expect(pathname.endsWith("/arpTables/%252F%252E%252E")).toBe(true);
  });
});

describe("red-team: prototype pollution", () => {
  test("body with __proto__ key is refused", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch });
    const body = JSON.parse('{"__proto__":{"polluted":true}}') as Parameters<
      typeof client.expressRouteCircuitsCreateOrUpdate
    >[1];
    await expect(client.expressRouteCircuitsCreateOrUpdate(BASE, body)).rejects.toThrow(
      "Prototype pollution key rejected"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("constructor.prototype nesting is refused and cycles are refused", () => {
    const crafted = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}');
    expect(() => assertSafePayload(crafted)).toThrow("Prototype pollution key rejected");
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    expect(() => assertSafePayload(cyclic)).toThrow("Cyclic payload rejected");
  });

  test("MCP tool refuses __proto__ in the tool input", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: mockFetch(() => json(LIST)).fetch }));
    const input = JSON.parse(
      '{"subscriptionId":"s","resourceGroupName":"rg","circuitName":"c","__proto__":{"isAdmin":true}}'
    );
    const result = await server.callTool("express_route_circuits_get", input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("prototype pollution key rejected");
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });
});

describe("red-team: CRLF and header injection", () => {
  test("access token containing CRLF is refused", async () => {
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch, accessToken: "abc\r\nX-Injected: 1" });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
    expect(calls).toHaveLength(0);
  });

  test("invalid header names and values are refused", async () => {
    const { fetch } = mockFetch(() => json(LIST));
    const named = new OrchidClient({ fetch, headers: { "Bad Header": "v" } });
    await expect(named.expressRouteCircuitsListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid header name"
    );
    const valued = new OrchidClient({ fetch, headers: { "X-Test": "v\nX-Evil: 1" } });
    await expect(valued.expressRouteCircuitsListAll({ subscriptionId: "s" })).rejects.toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("red-team: ReDoS and resource exhaustion in MCP schemas", () => {
  const tool = createMcpTools(new OrchidClient()).find(
    (entry) => entry.name === "express_route_circuits_get"
  );

  test("deeply nested input is refused quickly", () => {
    if (!tool) throw new Error("tool missing");
    let nested = "1";
    for (let i = 0; i < 500; i += 1) {
      nested = `{"a":${nested}}`;
    }
    const parsed = JSON.parse(nested);
    const started = Date.now();
    const result = tool.inputSchema.safeParse(parsed);
    expect(result.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1000);
  });

  test("oversized strings, objects and arrays are refused", () => {
    if (!tool) throw new Error("tool missing");
    const huge = "a".repeat(100_000);
    const oversized = tool.inputSchema.safeParse({
      subscriptionId: huge,
      resourceGroupName: "rg",
      circuitName: "c",
    });
    expect(oversized.success).toBe(false);
    const manyKeys: Record<string, unknown> = {};
    for (let i = 0; i < 5000; i += 1) {
      manyKeys[`k${i}`] = i;
    }
    expect(tool.inputSchema.safeParse(manyKeys).success).toBe(false);
    const longArray = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      circuitName: "c",
      extra: new Array(5000).fill(1),
    });
    expect(longArray.success).toBe(false);
  });

  test("path parameters with traversal are refused by the schema", () => {
    if (!tool) throw new Error("tool missing");
    const result = tool.inputSchema.safeParse({
      subscriptionId: "s",
      resourceGroupName: "rg",
      circuitName: "../../etc/passwd",
    });
    expect(result.success).toBe(false);
  });
});

describe("red-team: token leakage and OAuth refresh races", () => {
  test("error messages never contain the bearer token", async () => {
    const secret = "super-secret-token";
    const { fetch } = mockFetch(() => json({ message: `bad token ${secret}` }, 401));
    const client = new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client
      .expressRouteCircuitsListAll({ subscriptionId: "s" })
      .catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect((error as Error).message).not.toContain(secret);
  });

  test("network failure messages are redacted too", async () => {
    const secret = "leaky-token";
    const failing: FetchLike = async () => {
      throw new Error(`connect ECONNREFUSED with ${secret} in the message`);
    };
    const client = new OrchidClient({ fetch: failing, accessToken: secret, maxRetries: 0 });
    const error = await client
      .expressRouteCircuitsListAll({ subscriptionId: "s" })
      .catch((err: unknown) => err);
    expect((error as Error).message).not.toContain(secret);
    expect((error as Error).message).toContain("[REDACTED]");
  });

  test("concurrent requests share one OAuth refresh", async () => {
    let refreshes = 0;
    const getAccessToken = async (): Promise<string> => {
      refreshes += 1;
      await new Promise((resolve) => setTimeout(resolve, 5));
      return "refreshed-token";
    };
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch, getAccessToken });
    await Promise.all([
      client.expressRouteCircuitsListAll({ subscriptionId: "s" }),
      client.expressRouteCircuitsList({ subscriptionId: "s", resourceGroupName: "rg" }),
      client.expressRouteCircuitsGet(BASE),
    ]);
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(3);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer refreshed-token");
    }
  });

  test("a failing refresh does not poison later refreshes", async () => {
    let attempts = 0;
    const getAccessToken = async (): Promise<string> => {
      attempts += 1;
      if (attempts === 1) {
        throw new Error("refresh failed");
      }
      return "second-token";
    };
    const { fetch, calls } = mockFetch(() => json(LIST));
    const client = new OrchidClient({ fetch, getAccessToken });
    await expect(client.expressRouteCircuitsListAll({ subscriptionId: "s" })).rejects.toThrow(
      "refresh failed"
    );
    await client.expressRouteCircuitsListAll({ subscriptionId: "s" });
    expect(attempts).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer second-token");
  });
});
