import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  createClient,
  type FetchLike,
  type ExpressRouteCircuit,
} from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";
import {
  MAX_JSON_DEPTH,
  assertSafeHeaderName,
  assertSafePathSegment,
  findUnsafeJson,
  redactSecrets,
  sanitizeJsonPayload,
} from "../src/security";

interface Recorded {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function mockFetch(handler: (url: URL, call: number) => Response): {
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
    return handler(url, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const CIRCUIT: ExpressRouteCircuit = {
  id: "/subscriptions/sub/resourceGroups/rg1/providers/Microsoft.Network/expressRouteCircuits/c",
  location: "westus",
  name: "c",
  properties: { provisioningState: "Succeeded" },
};

const PARAMS = { subscriptionId: "sub", resourceGroupName: "rg1", circuitName: "circuitName" };

describe("red-team: SSRF and origin override", () => {
  test("host overrides in path parameters stay inside the configured origin", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "http://evil.test/x",
      "//evil.test/x",
      "https://evil.test/",
      "evil.test:8443",
      "@169.254.169.254",
    ]) {
      const encoded = assertSafePathSegment(hostile, "subscriptionId");
      expect(encoded.includes("/")).toBe(false);
      expect(encoded.startsWith("//")).toBe(false);
      const url = new URL(client.buildUrl(`/subscriptions/${encoded}/providers/Microsoft.Network`));
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
      expect(url.pathname.startsWith("/subscriptions/")).toBe(true);
    }
  });

  test("absolute URLs and protocol-relative paths cannot retarget the request host", () => {
    const client = createClient({ baseUrl: "https://management.azure.com" });
    for (const hostilePath of [
      "http://169.254.169.254/latest/meta-data",
      "//evil.test/collect",
      "https://evil.test/collect",
      "///evil.test/collect",
    ]) {
      const url = client.buildUrl(hostilePath);
      expect(url.origin).toBe("https://management.azure.com");
      expect(url.host).toBe("management.azure.com");
      expect(url.hostname).not.toBe("evil.test");
    }
    expect(() => new OrchidClient({ baseUrl: "ftp://evil.test" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" }).buildUrl("/x")).toThrow(
      "Unsupported protocol"
    );
    expect(() => new OrchidClient({ baseUrl: "https://user:pass@evil.test" }).buildUrl("/x")).toThrow(
      "Credentials are not allowed in the base URL"
    );
  });
});

describe("red-team: path traversal", () => {
  test("rejects dot segments in raw, encoded and mixed forms", () => {
    const client = new OrchidClient();
    for (const hostile of [
      "..",
      ".",
      "../",
      "../../etc/passwd",
      "%2e%2e",
      "%2e%2e%2f",
      "%2E%2E%2F",
      "a/../../b",
      "a/./b",
      "..%5c..%5cwindows",
    ]) {
      expect(() => client.expressRouteCircuitsGet({ ...PARAMS, circuitName: hostile })).toThrow(
        "Invalid path parameter"
      );
    }
  });

  test("rejects encoded separators, control characters and over-long values", () => {
    const client = new OrchidClient();
    expect(() =>
      client.expressRouteCircuitPeeringsGet({ ...PARAMS, peeringName: "a%2Fb" })
    ).toThrow("encoded separator");
    expect(() => client.expressRouteCircuitsGet({ ...PARAMS, circuitName: "a\u0000b" })).toThrow(
      "Invalid control character"
    );
    expect(() => client.expressRouteCircuitsGet({ ...PARAMS, circuitName: "x".repeat(600) })).toThrow(
      "Path parameter too long"
    );
  });
});

describe("red-team: prototype pollution", () => {
  test("rejects __proto__ and constructor.prototype keys in request bodies", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"tags":{"__proto__":{"polluted":true}}}');
    await expect(
      client.expressRouteCircuitsCreateOrUpdate({ ...PARAMS, body: polluted })
    ).rejects.toThrow("forbidden key: __proto__");
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}');
    await expect(client.expressRouteCircuitsUpdateTags({ ...PARAMS, body: nested })).rejects.toThrow(
      "forbidden key: constructor"
    );
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("sanitizeJsonPayload drops polluting keys without mutating Object.prototype", () => {
    const source = JSON.parse('{"a":1,"__proto__":{"evil":true},"constructor":{"prototype":{}}}');
    const clean = sanitizeJsonPayload(source) as Record<string, unknown>;
    expect(Object.keys(clean)).toEqual(["a"]);
    expect(({} as Record<string, unknown>).evil).toBeUndefined();
    expect(findUnsafeJson(source)).toBe("payload contains a forbidden key: __proto__");
  });
});

describe("red-team: CRLF and header injection", () => {
  test("rejects CRLF and NUL in tokens and custom header values", async () => {
    const { fetch, calls } = mockFetch(() => json(CIRCUIT));
    const tokenClient = new OrchidClient({ fetch, accessToken: "abc\r\nX-Evil: 1" });
    await expect(tokenClient.expressRouteCircuitsGet(PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const headerClient = new OrchidClient({ fetch, headers: { "x-custom": "a\nb" } });
    await expect(headerClient.expressRouteCircuitsGet(PARAMS)).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
    const nulClient = new OrchidClient({ fetch, headers: { "x-custom": "a\u0000b" } });
    await expect(nulClient.expressRouteCircuitsGet(PARAMS)).rejects.toThrow(
      "Invalid control character in header value"
    );
    expect(calls).toHaveLength(0);
  });

  test("rejects malformed header names while accepting RFC 7230 tokens", () => {
    expect(() => assertSafeHeaderName("x-evil: injected")).toThrow("Invalid header name");
    expect(() => assertSafeHeaderName("bad header")).toThrow("Invalid header name");
    expect(assertSafeHeaderName("x-trace_id.v2")).toBe("x-trace_id.v2");
  });
});

describe("red-team: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects deeply nested bodies iteratively without a stack overflow", async () => {
    const { fetch } = mockFetch(() => json(CIRCUIT));
    const client = new OrchidClient({ fetch });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 50_000; i += 1) {
      deep = { nested: deep };
    }
    await expect(
      client.expressRouteCircuitsCreateOrUpdate({ ...PARAMS, body: deep })
    ).rejects.toThrow("maximum nesting depth");
    expect(findUnsafeJson({ ok: true })).toBeNull();
  });

  test("rejects oversized strings and node floods", () => {
    const oversized = { notes: "a".repeat(100_000) };
    expect(findUnsafeJson(oversized)).toBe("payload contains an oversized string");
    const flood = { items: Array.from({ length: 5000 }, () => ({ id: 1 })) };
    expect(findUnsafeJson(flood)).toBe("payload exceeds the maximum node count");
    expect(findUnsafeJson({ a: { b: { c: 1 } } })).toBeNull();
  });

  test("MCP schemas reject hostile input quickly (no catastrophic backtracking)", async () => {
    const { fetch } = mockFetch(() => json(CIRCUIT));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const hostileName = "a".repeat(400).concat("../".repeat(100));
    const started = Date.now();
    const traversal = await server.callTool("express_route_circuits_get", {
      ...PARAMS,
      circuitName: hostileName,
    });
    const deepBody = JSON.parse(
      `{"body":${'{"a":'.repeat(MAX_JSON_DEPTH + 5)}1${"}".repeat(MAX_JSON_DEPTH + 5)}}`
    );
    const nesting = await server.callTool("express_route_circuits_create_or_update", {
      ...PARAMS,
      ...deepBody,
    });
    const elapsed = Date.now() - started;
    expect(traversal.isError).toBe(true);
    expect(nesting.isError).toBe(true);
    expect(nesting.content[0]?.text).toContain("Unsafe body");
    expect(elapsed).toBeLessThan(1_000);
  });
});

describe("red-team: auth token leakage and refresh races", () => {
  test("redacts bearer tokens and Azure keys from MCP error text", async () => {
    const leaky: FetchLike = async () =>
      json(
        {
          message:
            "denied for Authorization: Bearer super-secret-token; serviceKey: abc123; sharedKey=zzz",
        },
        401
      );
    const server = createMcpServer(new OrchidClient({ fetch: leaky, maxRetries: 0 }));
    const result = await server.callTool("express_route_circuits_get", PARAMS);
    const text = result.content[0]?.text ?? "";
    expect(result.isError).toBe(true);
    expect(text).toContain("401:");
    expect(text).not.toContain("super-secret-token");
    expect(text).not.toContain("abc123");
    expect(text).not.toContain("zzz");
    expect(redactSecrets("Bearer abc.def")).toBe("Bearer [REDACTED]");
  });

  test("ApiError messages never embed the access token", async () => {
    const failing: FetchLike = async () => json({ message: "boom" }, 500);
    const client = new OrchidClient({
      fetch: failing,
      accessToken: "token-should-not-leak",
      maxRetries: 0,
    });
    const error = await client.expressRouteCircuitsGet(PARAMS).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(String((error as ApiError).message)).not.toContain("token-should-not-leak");
  });

  test("concurrent calls never send a duplicated or malformed Authorization header", async () => {
    let refreshes = 0;
    let token = "token-0";
    const seen: string[] = [];
    const racing: FetchLike = async (_input, init) => {
      const auth = new Headers(init?.headers).get("Authorization") ?? "";
      seen.push(auth);
      if (auth !== `Bearer ${token}`) {
        return json({ message: "stale token" }, 401);
      }
      if (seen.length % 3 === 0) {
        refreshes += 1;
        token = `token-${refreshes}`;
      }
      return json(CIRCUIT);
    };
    const client = new OrchidClient({ fetch: racing, accessToken: token, maxRetries: 0 });
    const results = await Promise.allSettled([
      client.expressRouteCircuitsGet(PARAMS),
      client.expressRouteCircuitsGet(PARAMS),
      client.expressRouteCircuitsGet(PARAMS),
    ]);
    expect(results.filter((entry) => entry.status === "fulfilled").length).toBeGreaterThan(0);
    expect(seen.length).toBe(3);
    expect(
      seen.every((header) => header.startsWith("Bearer ") && header.trim().split(/\s+/).length === 2)
    ).toBe(true);
    expect(seen.every((header) => !header.includes("\n") && !header.includes("\r"))).toBe(true);
  });

  test("tool catalogue exposes no credentials in descriptions", () => {
    for (const tool of createMcpTools(new OrchidClient({ accessToken: "secret-token-value" }))) {
      expect(tool.description).not.toContain("secret-token-value");
      expect(tool.inputSchema.safeParse({}).success).toBe(false);
    }
  });
});
