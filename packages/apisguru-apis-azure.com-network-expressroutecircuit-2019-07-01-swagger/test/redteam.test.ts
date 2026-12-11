import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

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

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const BASE = { subscriptionId: "sub-id", resourceGroupName: "rg1", circuitName: "circuit" };
const PEER = { ...BASE, peeringName: "AzurePrivatePeering" };

describe("SSRF and origin override", () => {
  test("rejects protocol smuggling, credentials and cross-origin base overrides", () => {
    const client = new OrchidClient();
    expect(() => client.buildUrl("//attacker.test/steal")).toThrow("Protocol-relative path blocked");
    expect(() => client.buildUrl("/subscriptions/x")).not.toThrow();
    expect(() => client.buildUrl("https://attacker.test/subscriptions/x")).toThrow(
      "Endpoint path must be absolute"
    );
    expect(() => client.buildUrl("/sub/my%2f..%2f..%2fadmin")).toThrow("Path traversal blocked");
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@management.azure.com" })).toThrow(
      "Base URL must not contain credentials"
    );
    const relative = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(relative.buildUrl("/subscriptions/x").origin).toBe("https://management.azure.com");
  });
});

describe("path traversal in path parameters", () => {
  test("blocks ../, encoded dot segments and encoded slashes in every segment", () => {
    const client = new OrchidClient({ fetch: async () => json({}) });
    const cases = ["../../secrets", "..%2f..%2fsecrets", "%2e%2e%2fadmin", "a/b", "a\\b"];
    for (const hostile of cases) {
      expect(() => client.expressRouteCircuitsGet({ ...BASE, circuitName: hostile })).toThrow(
        "Unsafe value for path parameter: circuitName"
      );
    }
    expect(() =>
      client.expressRouteCircuitConnectionsGet({ ...PEER, connectionName: "..%252f..%252f" })
    ).toThrow("Unsafe value for path parameter: connectionName");
    expect(() =>
      client.expressRouteCircuitsListRoutesTableSummary({ ...PEER, devicePath: "https://evil.test" })
    ).toThrow("Unsafe value for path parameter: devicePath");
  });

  test("still encodes benign values with spaces and unicode", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    await client.expressRouteCircuitsGet({ ...BASE, circuitName: "héllo world" });
    expect(new URL(calls[0]?.url ?? "").pathname).toContain("h%C3%A9llo%20world");
  });
});

describe("prototype pollution", () => {
  test("strips __proto__ and constructor keys from serialized bodies", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    const hostile = JSON.parse('{"__proto__":{"polluted":true},"constructor":{"prototype":{"x":1}},"safe":"ok"}');
    await client.expressRouteCircuitsUpdateTags(BASE, hostile);
    const body = calls[0]?.body ?? "";
    expect(body).not.toContain("__proto__");
    expect(body).not.toContain("constructor");
    expect(body).toContain("\"safe\":\"ok\"");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("ignores polling keys in query parameters", () => {
    const client = new OrchidClient();
    const url = client.buildUrl("/subscriptions/x", {
      ["__proto__" as string]: "polluted",
      "api-version": "2019-07-01",
    });
    expect(url.searchParams.get("api-version")).toBe("2019-07-01");
    expect(url.search).not.toContain("polluted");
  });

  test("bounds deeply nested bodies instead of overflowing the stack", async () => {
    const { fetch } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch });
    let nested: Record<string, unknown> = { leaf: true };
    for (let level = 0; level < 400; level += 1) {
      nested = { child: nested };
    }
    await expect(client.expressRouteCircuitsUpdateTags(BASE, nested)).rejects.toThrow(
      "Request body exceeds maximum nesting depth"
    );
  });
});

describe("CRLF and header injection", () => {
  test("rejects CRLF in tokens, custom header values and header names", async () => {
    expect(() => new OrchidClient({ accessToken: "token\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF sequence in header value"
    );
    const { fetch } = mockFetch(() => json({}));
    const badValue = new OrchidClient({ fetch, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(badValue.expressRouteCircuitsGet(BASE)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const badName = new OrchidClient({ fetch, headers: { "X-Trace\r\nX-Evil": "1" } });
    await expect(badName.expressRouteCircuitsGet(BASE)).rejects.toThrow("Invalid header name");
    const client = new OrchidClient({ fetch });
    expect(() => client.buildUrl("/subscriptions/x", { "api-version": "1\r\nX-Evil: 1" })).toThrow(
      "Invalid control character in query parameter"
    );
  });

  test("keeps the Authorization header single-valued for hostile tokens", async () => {
    const { fetch, calls } = mockFetch(() => json({}));
    const client = new OrchidClient({ fetch, accessToken: "good-token" });
    await client.expressRouteCircuitsGet(BASE);
    const auth = calls[0]?.headers.get("Authorization");
    expect(auth).toBe("Bearer good-token");
    expect(calls[0]?.headers.get("X-Evil")).toBeNull();
  });
});

describe("ReDoS and oversized MCP payloads", () => {
  test("rejects oversized and deeply nested MCP input without throwing", async () => {
    const server = createMcpServer(new OrchidClient({ fetch: async () => json({}) }));
    const oversized = await server.callTool("express_route_circuits_get", {
      ...BASE,
      circuitName: "a".repeat(600),
    });
    expect(oversized.isError).toBe(true);
    let deep: Record<string, unknown> = { value: 1 };
    for (let level = 0; level < 200; level += 1) {
      deep = { child: deep };
    }
    const nested = await server.callTool("express_route_circuits_get", { ...BASE, extra: deep });
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text ?? "").toContain("Invalid input");
  });

  test("rejects pathological long and percent-laden strings in linear time", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: async () => json({}) }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) {
      throw new Error("express_route_circuits_get tool missing");
    }
    const started = Date.now();
    const tooLong = await tool.handler({ ...BASE, circuitName: "a".repeat(100_000) });
    expect(tooLong.isError).toBe(true);
    await tool.handler({ ...BASE, circuitName: "%".repeat(500) });
    await tool.handler({ ...BASE, circuitName: `${"a".repeat(500)}!` });
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("auth token leakage and refresh races", () => {
  test("never echoes the bearer token in error results", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ message: `invalid Bearer ${secret}` }, 401));
    const server = createMcpServer(new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 }));
    const result = await server.callTool("express_route_circuits_get", BASE);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(secret);
  });

  test("redacts credential fields returned in MCP error payloads", async () => {
    const { fetch } = mockFetch(() =>
      json({ message: "denied", authorizationKey: "leaked-authorization-key" }, 403)
    );
    const server = createMcpServer(new OrchidClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("express_route_circuit_authorizations_get", {
      ...BASE,
      authorizationName: "auth1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain("leaked-authorization-key");
  });

  test("concurrent requests do not cross-contaminate per-client tokens", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (_input, init) => {
      const headers = new Headers(init?.headers);
      seen.push(headers.get("Authorization") ?? "");
      await new Promise<void>((resolve) => setTimeout(resolve, 1));
      return json({});
    };
    const first = new OrchidClient({ fetch: fetchImpl, accessToken: "token-a" });
    const second = new OrchidClient({ fetch: fetchImpl, accessToken: "token-b" });
    await Promise.all([
      first.expressRouteCircuitsGet(BASE),
      second.expressRouteCircuitsGet(BASE),
      first.expressRouteCircuitsGet(BASE),
      second.expressRouteCircuitsGet(BASE),
    ]);
    expect(seen.filter((value) => value === "Bearer token-a")).toHaveLength(2);
    expect(seen.filter((value) => value === "Bearer token-b")).toHaveLength(2);
  });
});
