import { describe, expect, test } from "bun:test";
import {
  ExpressRouteCircuitClient,
  type FetchLike,
  type TagsObject,
} from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { assertPathSegment, assertSafeInput, redactSecret } from "../src/guards";
import {
  HardenedExpressRouteCircuitClient,
  TokenProvider,
  hardenMcpTool,
} from "../src/secure";

const CIRCUIT_REF = { subscriptionId: "sub", resourceGroupName: "rg", circuitName: "er1" };

function recordingFetch(): { fetch: FetchLike; calls: string[] } {
  const calls: string[] = [];
  const fetchImpl: FetchLike = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ id: "recorded", name: "er1" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

function deepObject(depth: number): unknown {
  let json = "1";
  for (let i = 0; i < depth; i += 1) {
    json = `{"a":${json}}`;
  }
  return JSON.parse(json);
}

describe("redteam: SSRF and origin override", () => {
  test("rejects credential-bearing, protocol and query-smuggled base URLs", () => {
    expect(() => new HardenedExpressRouteCircuitClient({ baseUrl: "https://user:pass@evil.test" })).toThrow(
      "credentials"
    );
    expect(() =>
      new HardenedExpressRouteCircuitClient({ baseUrl: "https://management.azure.com/?next=https://evil.test" })
    ).toThrow("query or fragment");
    expect(() => new HardenedExpressRouteCircuitClient({ baseUrl: "gopher://evil.test" })).toThrow(
      "Unsupported protocol"
    );
    expect(() => new HardenedExpressRouteCircuitClient({ baseUrl: "not a url" })).toThrow("Invalid base URL");
  });

  test("rejects protocol-relative and cross-origin request paths", () => {
    const client = new HardenedExpressRouteCircuitClient();
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("Protocol-relative path rejected");
    const url = client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/expressRouteCircuits");
    expect(url.origin).toBe("https://management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects raw, encoded and backslash traversal in path parameters", () => {
    expect(() => assertPathSegment("../../admin", "circuitName")).toThrow("Path traversal");
    expect(() => assertPathSegment("%2e%2e%2fadmin", "circuitName")).toThrow("Path traversal");
    expect(() => assertPathSegment("..%5cwindows", "circuitName")).toThrow("Path traversal");
    expect(() => assertPathSegment("..%252e%252e", "circuitName")).toThrow("Path traversal");
    expect(assertPathSegment("er1", "circuitName")).toBe("er1");
  });

  test("rejects traversal inside a request path on the hardened client", () => {
    const client = new HardenedExpressRouteCircuitClient();
    expect(() => client.buildUrl("/subscriptions/sub/../../admin")).toThrow("Path traversal sequence rejected");
    expect(() => client.buildUrl("/subscriptions/%2e%2e/admin")).toThrow("Path traversal sequence rejected");
    expect(() => client.buildUrl("/subscriptions/sub\r\nX-Injected: 1")).toThrow("Control character");
  });

  test("the base transport percent-encodes traversal so it cannot escape the path", async () => {
    const { fetch, calls } = recordingFetch();
    const client = new ExpressRouteCircuitClient({ fetch });
    await client.expressRouteCircuitsGet({ ...CIRCUIT_REF, circuitName: "../../admin" });
    const pathname = new URL(calls[0] ?? "").pathname;
    expect(pathname.startsWith("/subscriptions/sub/resourceGroups/rg/")).toBe(true);
    expect(pathname).not.toContain("/admin");
    expect(pathname).toContain("..%2F..%2Fadmin");
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys without polluting Object", async () => {
    const polluted = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    expect(() => assertSafeInput(polluted)).toThrow("Prototype pollution key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();

    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"polluted":true}}}}');
    expect(() => assertSafeInput(nested)).toThrow("Prototype pollution key rejected");

    const client = new HardenedExpressRouteCircuitClient({ fetch: recordingFetch().fetch, maxRetries: 0 });
    await expect(
      client.expressRouteCircuitsUpdateTags(CIRCUIT_REF, polluted as unknown as TagsObject)
    ).rejects.toThrow("Prototype pollution");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("rejects prototype keys smuggled through query parameters", () => {
    const client = new HardenedExpressRouteCircuitClient();
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() => client.buildUrl("/subscriptions/sub", query)).toThrow("Prototype pollution key rejected");
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in the bearer token", () => {
    expect(() => new HardenedExpressRouteCircuitClient({ accessToken: "abc\r\nX-Injected: 1" })).toThrow(
      "Invalid CRLF"
    );
  });

  test("rejects invalid header names and injected header values", () => {
    expect(() => new HardenedExpressRouteCircuitClient({ headers: { "X-Bad\r\nInjected": "1" } })).toThrow(
      "Invalid header name"
    );
    expect(() => new HardenedExpressRouteCircuitClient({ headers: { "X-Trace": "a\nb" } })).toThrow(
      "Invalid CRLF"
    );
  });
});

describe("redteam: ReDoS, oversized and deeply nested payloads", () => {
  test("rejects deep nesting, oversized strings and oversized collections", () => {
    expect(() => assertSafeInput(deepObject(64))).toThrow("nesting too deep");
    expect(() => assertSafeInput({ subscriptionId: "a".repeat(4096) })).toThrow("String value too long");
    const wide = JSON.parse(`[${Array.from({ length: 2048 }, () => "1").join(",")}]`);
    expect(() => assertSafeInput(wide)).toThrow("Collection too large");
    expect(assertSafeInput(deepObject(4))).toBeDefined();
  });

  test("rejects cyclic payloads", () => {
    const cyclic: Record<string, unknown> = { name: "cycle" };
    cyclic.self = cyclic;
    expect(() => assertSafeInput(cyclic)).toThrow("Cyclic payload rejected");
  });

  test("path validation stays linear on adversarial long input", () => {
    const adversarial = "a/".repeat(20000);
    const started = Date.now();
    expect(() => assertPathSegment(adversarial, "circuitName")).toThrow("too long");
    expect(Date.now() - started).toBeLessThan(2000);
  });

  test("hardened MCP tools refuse hostile input before Zod parsing", async () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "express_route_circuits_get");
    if (!tool) {
      throw new Error("express_route_circuits_get tool missing");
    }
    const guarded = hardenMcpTool(tool);
    const nested = await guarded.handler(deepObject(64));
    expect(nested.isError).toBe(true);
    expect(nested.content[0]?.text).toContain("nesting too deep");

    const polluted = await guarded.handler(JSON.parse('{"__proto__":{"admin":true}}'));
    expect(polluted.isError).toBe(true);
    expect(polluted.content[0]?.text).toContain("Prototype pollution");
  });

  test("MCP Zod schemas stay strict about unknown and polluted keys", () => {
    const tool = MCP_TOOLS[0];
    if (!tool) {
      throw new Error("first MCP tool missing");
    }
    expect(tool.inputSchema.safeParse({ subscriptionId: "sub" }).success).toBe(true);
    expect(tool.inputSchema.safeParse({ subscriptionId: "sub", extra: 1 }).success).toBe(false);
    expect(
      tool.inputSchema.safeParse(JSON.parse('{"subscriptionId":"sub","__proto__":{"admin":true}}')).success
    ).toBe(false);
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("never leaks the bearer token through error messages", async () => {
    const token = "super-secret-token-value";
    const failingFetch: FetchLike = async () => {
      throw new Error(`upstream rejected Bearer ${token}`);
    };
    const client = new HardenedExpressRouteCircuitClient({
      accessToken: token,
      fetch: failingFetch,
      maxRetries: 0,
    });
    const error = await client.expressRouteCircuitsListAll("sub").catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    const message = error instanceof Error ? error.message : "";
    expect(message).not.toContain(token);
    expect(message).toContain("redacted");
    expect(redactSecret(`token=${token}`, token)).not.toContain(token);
  });

  test("concurrent OAuth refreshes collapse into a single flight", async () => {
    let calls = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        calls += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${calls}`;
      },
    });
    const tokens = await Promise.all(Array.from({ length: 8 }, () => provider.getToken()));
    expect(new Set(tokens).size).toBe(1);
    expect(calls).toBe(1);
    expect(provider.refreshes).toBe(1);
    provider.invalidate();
    expect(await provider.getToken()).toBe("token-2");
  });

  test("a failed refresh does not poison the token cache", async () => {
    let attempts = 0;
    const provider = new TokenProvider({
      refresh: async () => {
        attempts += 1;
        if (attempts === 1) {
          throw new Error("refresh failed");
        }
        return "ok-token";
      },
    });
    await expect(provider.getToken()).rejects.toThrow("refresh failed");
    expect(await provider.getToken()).toBe("ok-token");
    expect(attempts).toBe(2);
  });
});
