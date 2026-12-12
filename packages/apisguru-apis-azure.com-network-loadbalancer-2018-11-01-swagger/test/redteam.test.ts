import { describe, expect, test } from "bun:test";
import {
  ApiError,
  OrchidClient,
  assertSafePayload,
  type FetchLike,
  type LoadBalancer,
} from "../src/client";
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

const SUB = "sub-1";
const RG = "rg1";
const LB = "lb1";
const SCOPE = { subscriptionId: SUB, resourceGroupName: RG, loadBalancerName: LB };
const BASE = "https://management.azure.com";

const LOAD_BALANCER: LoadBalancer = {
  id: `/subscriptions/${SUB}/resourceGroups/${RG}/providers/Microsoft.Network/loadBalancers/${LB}`,
  location: "westus",
  name: LB,
};

describe("redteam: SSRF and origin override", () => {
  test("host-injection in a path parameter cannot change the request origin", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch, baseUrl: BASE });
    for (const host of ["evil.example", "evil.example:8080", "@evil.example"]) {
      await client.loadBalancersGet({ ...SCOPE, loadBalancerName: `lb1-${host}` });
    }
    for (const call of calls) {
      expect(new URL(call.url).origin).toBe(BASE);
    }
    expect(calls).toHaveLength(3);
  });

  test("protocol smuggling via baseUrl is refused when a URL is built", () => {
    for (const baseUrl of ["ftp://management.azure.com", "file:///etc/passwd", "javascript:alert(1)"]) {
      const client = new OrchidClient({ baseUrl });
      expect(() => client.buildUrl("/subscriptions/s/providers/Microsoft.Network/loadBalancers")).toThrow(
        "Unsupported protocol"
      );
    }
  });

  test("absolute URL path override cannot escape the configured base", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    const url = client.buildUrl("//evil.example/steal");
    expect(url.origin).toBe(BASE);
    expect(url.host).toBe("management.azure.com");
    const normal = client.buildUrl("/subscriptions/s/providers/Microsoft.Network/loadBalancers");
    expect(normal.origin).toBe(BASE);
  });
});

describe("redteam: path traversal", () => {
  test("raw, encoded and double-encoded dot segments are rejected", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    const payloads = ["../secrets", "..%2fsecrets", "%2e%2e%2fsecrets", "%252e%252e%252fsecrets", "..\\secrets"];
    for (const payload of payloads) {
      expect(() => client.loadBalancersGet({ ...SCOPE, loadBalancerName: payload })).toThrow(
        /path parameter: loadBalancerName|Path traversal blocked in parameter: loadBalancerName/
      );
    }
  });

  test("encoded slashes in a nested resource name are rejected", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() =>
      client.probesGet({ ...SCOPE, probeName: "probe1%2f..%2f..%2fsubscriptions" })
    ).toThrow("Path traversal blocked in parameter: probeName");
    expect(() => client.inboundNatRulesDelete({ ...SCOPE, inboundNatRuleName: "nat/../../x" })).toThrow(
      "Invalid character in path parameter: inboundNatRuleName"
    );
  });

  test("legitimate names still encode to a single segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "probe 1" }));
    const client = new OrchidClient({ fetch });
    await client.probesGet({ ...SCOPE, probeName: "probe 1" });
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname.endsWith("/probes/probe%201")).toBe(true);
    expect(url.origin).toBe(BASE);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluted JSON bodies are refused before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"name":"lb","__proto__":{"isAdmin":true}}') as LoadBalancer;
    await expect(client.loadBalancersCreateOrUpdate(SCOPE, polluted)).rejects.toThrow(
      "Unsafe object key rejected: __proto__"
    );
    const nested = JSON.parse('{"properties":{"constructor":{"prototype":{"x":1}}}}') as LoadBalancer;
    await expect(client.loadBalancersCreateOrUpdate(SCOPE, nested)).rejects.toThrow(
      "Unsafe object key rejected: constructor"
    );
    expect(calls).toHaveLength(0);
  });

  test("Object.prototype is never mutated by a hostile payload", () => {
    const payload = JSON.parse('{"a":{"__proto__":{"polluted":"yes"}}}') as Record<string, unknown>;
    expect(() => assertSafePayload(payload)).toThrow("Unsafe object key rejected");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    assertSafePayload({ safe: [{ nested: "value" }] });
  });

  test("polluted response JSON is sanitised before it reaches the caller", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"value":[],"__proto__":{"polluted":"yes"}}', { status: 200 })
    );
    const client = new OrchidClient({ fetch });
    const result = (await client.loadBalancersListAll({ subscriptionId: SUB })) as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(result, "__proto__")).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: header injection", () => {
  test("CRLF in the bearer token is refused", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(client.loadBalancersGet(SCOPE)).rejects.toThrow("Invalid CRLF sequence");
    expect(calls).toHaveLength(0);
  });

  test("CRLF in custom headers is refused at construction", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "a\nb" } })).toThrow("Invalid CRLF sequence");
    expect(() => new OrchidClient({ headers: { "X Bad": "value" } })).toThrow("Invalid header name");
  });
});

describe("redteam: ReDoS and denial of service", () => {
  test("MCP schemas reject oversized and control-character input quickly", () => {
    const tool = createMcpTools(new OrchidClient({ fetch: async () => json({}) })).find(
      (entry) => entry.name === "load_balancer_probes_get"
    );
    if (!tool) throw new Error("tool missing");
    const started = Date.now();
    const oversized = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: "a".repeat(100_000),
      probeName: "p",
    });
    const control = tool.inputSchema.safeParse({
      subscriptionId: SUB,
      resourceGroupName: RG,
      loadBalancerName: "lb\u0000name",
      probeName: "p",
    });
    expect(oversized.success).toBe(false);
    expect(control.success).toBe(false);
    expect(Date.now() - started).toBeLessThan(1_000);
  });

  test("deeply nested bodies are rejected by the payload guard", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({ fetch });
    let deep: Record<string, unknown> = { leaf: true };
    for (let i = 0; i < 64; i += 1) deep = { nested: deep };
    await expect(client.loadBalancersCreateOrUpdate(SCOPE, deep as unknown as LoadBalancer)).rejects.toThrow(
      "Payload nesting too deep"
    );
    expect(calls).toHaveLength(0);
  });

  test("oversized response bodies are refused", async () => {
    const { fetch } = mockFetch(() => new Response(`{"value":"${"x".repeat(4096)}"}`, { status: 200 }));
    const client = new OrchidClient({ fetch, maxResponseBytes: 1024 });
    await expect(client.loadBalancersListAll({ subscriptionId: SUB })).rejects.toThrow("Response body too large");
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("error messages never contain the access token", async () => {
    const secret = "super-secret-token-value";
    const { fetch } = mockFetch(() => json({ code: 401, message: "unauthorized" }, 401));
    const client = new OrchidClient({ fetch, accessToken: secret, maxRetries: 0 });
    const error = await client.loadBalancersGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).not.toContain(secret);
      expect(error.message).toContain("HTTP 401");
    }
  });

  test("concurrent calls share a single in-flight token refresh", async () => {
    let refreshes = 0;
    const { fetch } = mockFetch(() => json(LOAD_BALANCER));
    const client = new OrchidClient({
      fetch,
      accessTokenProvider: async () => {
        refreshes += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `rotated-${refreshes}`;
      },
    });
    await Promise.all([
      client.loadBalancersGet(SCOPE),
      client.loadBalancersGet(SCOPE),
      client.loadBalancersGet(SCOPE),
    ]);
    expect(refreshes).toBe(1);
  });
});

describe("redteam: MCP surface hardening", () => {
  test("polluted tool bodies are reported as invalid input, not executed", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const polluted = JSON.parse(
      '{"params":{"subscriptionId":"s","resourceGroupName":"r","loadBalancerName":"l"},"body":{"tags":{"__proto__":"x"}}}'
    );
    const result = await server.callTool("load_balancers_update_tags", polluted);
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: boundary inputs", () => {
  test("empty and oversized path parameters are refused", () => {
    const client = new OrchidClient({ baseUrl: BASE });
    expect(() => client.loadBalancersGet({ ...SCOPE, loadBalancerName: "" })).toThrow(
      "Missing required path parameter: loadBalancerName"
    );
    expect(() => client.loadBalancersGet({ ...SCOPE, loadBalancerName: "a".repeat(513) })).toThrow(
      "Path parameter too long: loadBalancerName"
    );
    expect(() => client.loadBalancersGet({ ...SCOPE, loadBalancerName: "lb\u0000name" })).toThrow(
      "Invalid character in path parameter: loadBalancerName"
    );
  });

  test("MCP tags schema rejects oversize maps and non-string values", async () => {
    const { fetch, calls } = mockFetch(() => json(LOAD_BALANCER));
    const server = createMcpServer(new OrchidClient({ fetch }));
    const manyTags: Record<string, string> = {};
    for (let i = 0; i < 65; i += 1) manyTags[`k${i}`] = "v";
    const tooMany = await server.callTool("load_balancers_update_tags", {
      params: SCOPE,
      body: { tags: manyTags },
    });
    expect(tooMany.isError).toBe(true);
    const badValue = await server.callTool("load_balancers_update_tags", {
      params: SCOPE,
      body: { tags: { env: 1 } },
    });
    expect(badValue.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("error bodies with hostile JSON are still surfaced without pollution", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"__proto__":{"polluted":"yes"},"message":"denied"}', { status: 400 })
    );
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    const error = await client.loadBalancersGet(SCOPE).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
