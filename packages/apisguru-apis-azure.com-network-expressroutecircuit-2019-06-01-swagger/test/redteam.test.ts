import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  createTokenProvider,
  type ExpressRouteCircuitStats,
  type FetchLike,
  type TokenProvider,
} from "../src/client";
import { createMcpTools } from "../src/mcp";

const SUB = "sub";
const RG = "rg1";
const CIRCUIT = "circuitName";
const SECRET = "super-secret-bearer-token";

const STATS: ExpressRouteCircuitStats = { primarybytesIn: 1, primarybytesOut: 2 };

function circuitParams(): { subscriptionId: string; resourceGroupName: string; circuitName: string } {
  return { subscriptionId: SUB, resourceGroupName: RG, circuitName: CIRCUIT };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

interface Recorded {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(
  handler: (url: URL, init: RequestInit | undefined, call: number) => Response | Promise<Response> = () => json(STATS)
): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    calls.push({ url: url.toString(), method: init?.method ?? "GET", headers: new Headers(init?.headers) });
    return handler(url, init, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

/** Deep nesting built without literals so the payload stays hostile. */
function deeplyNested(depth: number): unknown {
  let value: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    value = { nested: value };
  }
  return value;
}

describe("redteam: SSRF and origin override", () => {
  test("rejects an absolute URL smuggled in through a path parameter", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    expect(() =>
      client.expressRouteCircuitsGet({
        subscriptionId: SUB,
        resourceGroupName: RG,
        circuitName: "https://evil.test/steal",
      })
    ).toThrow("Invalid path separator or encoding in parameter");
    expect(calls).toHaveLength(0);
  });

  test("blocks a backslash authority override and keeps the URL on the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/sub\\@evil.test/providers")).toThrow(
      "Invalid path separator in request path"
    );
    expect(() => client.buildUrl("/subscriptions/../evil.test")).toThrow("Invalid path traversal segment");
    const url = client.buildUrl("/subscriptions/sub/providers/Microsoft.Network/expressRouteCircuits", {
      "api-version": "2019-06-01",
    });
    expect(url.origin).toBe("https://management.azure.com");
  });

  test("rejects unsupported protocols instead of fetching them", () => {
    const client = new OrchidClient({ baseUrl: "file:///etc" });
    expect(() => client.buildUrl("/passwd")).toThrow("Unsupported protocol");
  });
});

describe("redteam: path traversal in path parameters", () => {
  const attacks = ["../../etc/passwd", "..\\..\\windows", "%2e%2e%2fadmin", "a/b", "sub%00id"];
  for (const attack of attacks) {
    test(`refuses ${attack}`, async () => {
      const { fetch, calls } = mockFetch();
      const client = new OrchidClient({ fetch });
      expect(() =>
        client.expressRouteCircuitsList({ subscriptionId: attack, resourceGroupName: RG })
      ).toThrow();
      expect(calls).toHaveLength(0);
    });
  }

  test("refuses a CRLF-bearing api-version query parameter", () => {
    const { fetch } = mockFetch();
    const client = new OrchidClient({ fetch });
    expect(() => client.expressRouteCircuitsListAll({ subscriptionId: SUB, apiVersion: "2019-06-01\r\nX: 1" })).toThrow(
      "Invalid control character in parameter"
    );
    expect(() =>
      client.expressRouteCircuitsListAll({ subscriptionId: SUB, apiVersion: "2019-06-01/../../admin" })
    ).toThrow();
  });
});

describe("redteam: prototype pollution", () => {
  test("rejects __proto__ keys in an outbound JSON body", async () => {
    const { fetch, calls } = mockFetch();
    const client = new OrchidClient({ fetch });
    const polluted = JSON.parse('{"__proto__":{"isAdmin":true}}') as Record<string, unknown>;
    await expect(
      client.expressRouteCircuitsCreateOrUpdate(circuitParams(), polluted as unknown as never)
    ).rejects.toThrow("Unsafe JSON key rejected: __proto__");
    expect(calls).toHaveLength(0);
  });

  test("rejects constructor.prototype keys in an MCP tool input", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_create_or_update");
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const input = JSON.parse(
      '{"subscriptionId":"sub","resourceGroupName":"rg1","circuitName":"c","body":{"constructor":{"prototype":{"x":1}}}}'
    ) as unknown;
    const result = await tool.handler(input);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Unsafe JSON key rejected");
  });

  test("does not pollute Object.prototype through a rejected payload", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_update_tags");
    if (!tool) {
      throw new Error("update_tags tool missing");
    }
    const payload = JSON.parse('{"__proto__":{"polluted":"yes"}}') as unknown;
    await tool.handler({ ...circuitParams(), body: payload });
    const probe = {} as Record<string, unknown>;
    expect(probe.polluted).toBeUndefined();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("refuses a CRLF bearer token", async () => {
    const client = new OrchidClient({ fetch: mockFetch().fetch, accessToken: "token\r\nX-Injected: 1" });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).rejects.toThrow("Invalid CRLF");
  });

  test("refuses a CRLF custom header value at construction", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace": "ok\r\nX-Injected: 1" } })).toThrow("Invalid CRLF");
  });

  test("refuses a header name carrying separators", () => {
    expect(() => new OrchidClient({ headers: { "X-Trace: injected": "value" } })).toThrow("Invalid header name");
  });

  test("keeps a NUL byte out of the Authorization header", async () => {
    const client = new OrchidClient({ fetch: mockFetch().fetch, accessToken: "token\u0000evil" });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).rejects.toThrow(
      "Invalid control character in header value"
    );
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("rejects a deeply nested MCP body without stack overflow", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_create_or_update");
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const result = await tool.handler({ ...circuitParams(), body: deeplyNested(200) });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("maximum nesting depth");
  });

  test("rejects an oversized path parameter in bounded time", async () => {
    const client = new OrchidClient({ fetch: mockFetch().fetch });
    const huge = "a".repeat(100_000);
    const started = Date.now();
    expect(() => client.expressRouteCircuitsList({ subscriptionId: huge, resourceGroupName: RG })).toThrow(
      "Parameter too long"
    );
    expect(Date.now() - started).toBeLessThan(500);
  });

  test("rejects a response body above the size ceiling", async () => {
    const { fetch } = mockFetch(() => new Response(`"${"x".repeat(9_000_000)}"`, { status: 200 }));
    const client = new OrchidClient({ fetch, maxRetries: 0 });
    await expect(client.expressRouteCircuitsGetStats(circuitParams())).rejects.toThrow("Response body too large");
  });

  test("MCP schema rejects a nested __proto__ payload quickly", async () => {
    const tools = createMcpTools(new OrchidClient({ fetch: mockFetch().fetch }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_create_or_update");
    if (!tool) {
      throw new Error("create_or_update tool missing");
    }
    const started = Date.now();
    const result = await tool.handler({ ...circuitParams(), body: JSON.parse('{"a":{"__proto__":{"b":1}}}') as unknown });
    expect(result.isError).toBe(true);
    expect(Date.now() - started).toBeLessThan(500);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("never echoes the bearer token in a transport error message", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`socket failed for Bearer ${SECRET}`);
    };
    const client = new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 });
    const error = await client.expressRouteCircuitsGetStats(circuitParams()).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
      expect(error.message).toContain("[redacted]");
    }
  });

  test("keeps the token out of MCP error results", async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error(`unauthorized credential ${SECRET}`);
    };
    const tools = createMcpTools(new OrchidClient({ fetch: fetchImpl, accessToken: SECRET, maxRetries: 0 }));
    const tool = tools.find((entry) => entry.name === "express_route_circuits_get_stats");
    if (!tool) {
      throw new Error("get_stats tool missing");
    }
    const result = await tool.handler(circuitParams());
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(SECRET);
  });

  test("collapses a concurrent refresh stampede into one token request", async () => {
    let tokenRequests = 0;
    const provider: TokenProvider = createTokenProvider({
      initialToken: "stale",
      fetchToken: () => {
        tokenRequests += 1;
        return new Promise<string>((resolve) => setTimeout(() => resolve("fresh"), 5));
      },
    });
    const results = await Promise.all([
      provider.refresh("stale"),
      provider.refresh("stale"),
      provider.refresh("stale"),
      provider.refresh("stale"),
      provider.refresh("stale"),
      provider.refresh("stale"),
    ]);
    expect(tokenRequests).toBe(1);
    expect(results.every((token) => token === "fresh")).toBe(true);
  });

  test("does not leak the stale token into a refresh error", async () => {
    const provider = createTokenProvider({
      initialToken: SECRET,
      fetchToken: () => Promise.reject(new Error("token endpoint refused")),
    });
    const error = await provider.refresh(SECRET).catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    if (error instanceof Error) {
      expect(error.message).not.toContain(SECRET);
    }
  });
});
