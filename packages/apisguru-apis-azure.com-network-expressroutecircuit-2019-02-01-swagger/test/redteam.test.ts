import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  assertSafeJson,
  redactSecrets,
  sanitizeHeaderValue,
  sanitizePathParam,
  type CircuitParams,
  type FetchLike,
} from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const SUB_ID = "613192d7-503f-477a-9cfe-4efc3ee2bd60";
const RG = "rg1";
const CIRCUIT_NAME = "circuitName";
const SECRET = "supersecret-token-value";

const CIRCUIT_TEMPLATE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Network/expressRouteCircuits/{circuitName}";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    calls.push({
      url: new URL(input instanceof Request ? input.url : String(input)),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    });
    return new Response(JSON.stringify({ value: [] }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  return { fetch: fetchImpl, calls };
}

const circuitParams: CircuitParams = { resourceGroupName: RG, circuitName: CIRCUIT_NAME };

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

describe("redteam: SSRF and origin override", () => {
  test("refuses protocol-relative and backslash-smuggled paths", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("\\\\evil.example.com/steal")).toThrow("SSRF blocked");
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "a\\b" })).toThrow(
      "Unsafe path parameter"
    );
  });

  test("pins every resolved URL to the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com/api", subscriptionId: SUB_ID });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", { subscriptionId: "evil.example.com" });
    expect(url.host).toBe("management.azure.com");
    expect(url.protocol).toBe("https:");
    expect(url.username).toBe("");
    expect(url.pathname.startsWith("/api/subscriptions/")).toBe(true);
    expect(() => client.buildUrl("/x?redirect=http://evil.example.com")).not.toThrow();
    expect(client.buildUrl("/x?redirect=http://evil.example.com").host).toBe("management.azure.com");
  });

  test("refuses non-http schemes and keeps query values from rewriting the host", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow("Unsupported protocol");
    const url = new OrchidClient({ subscriptionId: SUB_ID }).buildUrl("/x", {}, { "api-version": "https://evil.example.com" });
    expect(url.host).toBe("management.azure.com");
  });
});

describe("redteam: path traversal", () => {
  test("rejects dot segments, encoded traversal and encoded slashes", () => {
    const hostile = ["../other", "..", ".", "a/../b", "%2e%2e/secret", "..%2fsecret", "a%2Fb", "a%5Cb", "a/b", "a\\b"];
    for (const value of hostile) {
      expect(() => sanitizePathParam(value)).toThrow("Unsafe path parameter");
    }
  });

  test("rejects control characters and empty segments, accepts plain names", () => {
    expect(() => sanitizePathParam("a\nb")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("a\u0000b")).toThrow("Unsafe path parameter");
    expect(() => sanitizePathParam("")).toThrow("Unsafe path parameter");
    expect(sanitizePathParam("prefixV4")).toBe("prefixV4");
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    expect(() => client.buildUrl(CIRCUIT_TEMPLATE, { ...circuitParams, circuitName: "..%2f..%2fsecrets" })).toThrow(
      "Unsafe path parameter"
    );
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in JSON payloads", () => {
    const proto = JSON.parse('{"__proto__":{"admin":true}}') as Record<string, unknown>;
    expect(() => assertSafeJson(proto)).toThrow("Unsafe JSON key");
    const nested = JSON.parse('{"tags":{"constructor":{"prototype":{"admin":true}}}}') as Record<string, unknown>;
    expect(() => assertSafeJson(nested)).toThrow("Unsafe JSON key");
    expect(({} as Record<string, unknown>)["admin"]).toBeUndefined();
    expect(() => assertSafeJson({ tags: { a: "b" } })).not.toThrow();
  });

  test("rejects polluting query keys before they reach the URL", () => {
    const client = new OrchidClient({ subscriptionId: SUB_ID });
    const query = JSON.parse('{"__proto__":"1"}') as Record<string, string>;
    expect(() => client.buildUrl("/x", {}, query)).toThrow("Unsafe query parameter");
    const safe = client.buildUrl("/x", {}, { "api-version": "2019-02-01" });
    expect(safe.searchParams.get("api-version")).toBe("2019-02-01");
    expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  });

  test("refuses to send a polluting body through the SDK", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxRetries: 0 });
    const body = JSON.parse('{"__proto__":{"polluted":true}}') as Record<string, unknown>;
    const error = await client
      .createOrUpdateExpressRouteCircuit(circuitParams, body as unknown as { location?: string })
      .catch((err: unknown) => err);
    expect(messageOf(error)).toContain("Unsafe JSON key");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF sequences in header values", () => {
    expect(() => sanitizeHeaderValue("ok\r\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("ok\nX-Injected: 1")).toThrow("CRLF");
    expect(() => sanitizeHeaderValue("ok\u0000null")).toThrow("CRLF");
    expect(sanitizeHeaderValue("application/json")).toBe("application/json");
  });

  test("refuses injected custom headers and bearer tokens", async () => {
    const { fetch, calls } = mockFetch();
    const injectedHeader = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      headers: { "X-Trace": "ok\r\nX-Injected: 1" },
      maxRetries: 0,
    });
    await expect(injectedHeader.listAllExpressRouteCircuits()).rejects.toThrow("CRLF");

    const injectedToken = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: `abc\r\nX-Injected: ${SECRET}`,
      maxRetries: 0,
    });
    await expect(injectedToken.listAllExpressRouteCircuits()).rejects.toThrow("CRLF");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("MCP schemas reject oversized input in linear time", () => {
    const tool = MCP_TOOLS.find((entry) => entry.name === "express_route_circuits_list_all");
    if (!tool) {
      throw new Error("express_route_circuits_list_all tool missing");
    }
    const started = performance.now();
    const oversized = tool.inputSchema.safeParse({ subscriptionId: "a".repeat(200_000) });
    const punctuation = tool.inputSchema.safeParse({ subscriptionId: ".".repeat(200_000) });
    const elapsed = performance.now() - started;
    expect(oversized.success).toBe(false);
    expect(punctuation.success).toBe(false);
    expect(elapsed).toBeLessThan(1000);
  });

  test("rejects deep nesting and oversized request bodies", async () => {
    const deep: Record<string, unknown> = {};
    let cursor = deep;
    for (let i = 0; i < 64; i += 1) {
      const next: Record<string, unknown> = {};
      cursor["n"] = next;
      cursor = next;
    }
    expect(() => assertSafeJson(deep)).toThrow("nesting too deep");
    expect(() => assertSafeJson({ a: [1, 2, { b: "c" }] })).not.toThrow();

    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch, subscriptionId: SUB_ID, maxBodyBytes: 32, maxRetries: 0 });
    await expect(
      client.createOrUpdateExpressRouteCircuit(circuitParams, { location: "x".repeat(200) })
    ).rejects.toThrow("exceeds");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("redacts credentials from thrown errors and MCP tool results", async () => {
    expect(redactSecrets(`failed with Bearer ${SECRET}`)).not.toContain(SECRET);
    const failing: FetchLike = async () => {
      throw new Error(`connect failed with Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: failing, subscriptionId: SUB_ID, accessToken: SECRET, maxRetries: 0 });
    const error = await client.listAllExpressRouteCircuits().catch((err: unknown) => err);
    expect(messageOf(error)).not.toContain(SECRET);
    expect(messageOf(error)).toContain("[redacted]");

    const server = createMcpServer(client);
    const result = await server.callTool("express_route_circuits_list_all", { subscriptionId: SUB_ID });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text ?? "").not.toContain(SECRET);
  });

  test("collapses concurrent refreshes into a single token request", async () => {
    const { fetch, calls } = mockFetch();
    let refreshes = 0;
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB_ID,
      accessToken: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${refreshes}`;
      },
    });
    await Promise.all([1, 2, 3, 4, 5].map(() => client.listAllExpressRouteCircuits()));
    expect(refreshes).toBe(1);
    expect(calls).toHaveLength(5);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[4]?.headers.get("Authorization")).toBe("Bearer token-1");
  });
});
