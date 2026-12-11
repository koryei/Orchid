import { describe, expect, test } from "bun:test";
import {
  OrchidClient,
  SecurityError,
  type FetchLike,
  type LoadBalancer,
  type TokenSource,
} from "../src/client";
import { createMcpServer } from "../src/mcp";

interface RecordedCall {
  readonly url: string;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(
  handler: (call: RecordedCall, index: number) => Response
): { fetch: FetchLike; calls: RecordedCall[] } {
  const calls: RecordedCall[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const call: RecordedCall = {
      url: url.toString(),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    return handler(call, calls.length);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function nest(depth: number): Record<string, unknown> {
  let node: Record<string, unknown> = { leaf: "value" };
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

const LB_OPTIONS = { resourceGroupName: "rg1", loadBalancerName: "lb" } as const;

describe("redteam: SSRF and origin override", () => {
  test("scheme-relative and userinfo paths cannot change the request origin", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    expect(() => client.buildUrl("//evil.test/steal")).toThrow(SecurityError);
    expect(() => client.buildUrl("/subscriptions/user@evil.test/loadBalancers")).toThrow(
      SecurityError
    );
    expect(
      client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/loadBalancers").origin
    ).toBe("https://management.azure.com");
  });

  test("base URLs with embedded credentials or query strings are rejected", () => {
    expect(() => new OrchidClient({ baseUrl: "https://user:pw@management.azure.com" })).toThrow(
      SecurityError
    );
    expect(() => new OrchidClient({ baseUrl: "https://management.azure.com/?next=evil" })).toThrow(
      "must not contain a query"
    );
    expect(() => new OrchidClient({ baseUrl: "file:///etc/passwd" })).toThrow(
      "Unsupported protocol"
    );
  });

  test("a hostile api version cannot inject a second origin", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    const url = client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/loadBalancers", {
      "api-version": "2017-08-01&next=https://evil.test",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.searchParams.get("next")).toBeNull();
  });
});

describe("redteam: path traversal", () => {
  test("dot-segment parameters are rejected before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    for (const hostile of ["..", ".", "%2e%2e", "%2E"]) {
      const error = await client
        .getLoadBalancer({ ...LB_OPTIONS, loadBalancerName: hostile })
        .catch((err: unknown) => err);
      expect(error instanceof SecurityError).toBe(true);
    }
    expect(calls).toHaveLength(0);
  });

  test("every hostile segment stays one fully-encoded path segment", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "probe1" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const hostiles = ["../../admin", "%2e%2e%2f%2e%2e", "..%2Fadmin", "....//"];
    for (const hostile of hostiles) {
      await client.getLoadBalancerProbe({ ...LB_OPTIONS, childResourceName: hostile });
    }
    expect(calls).toHaveLength(hostiles.length);
    for (let i = 0; i < calls.length; i += 1) {
      const segments = new URL(calls[i]?.url ?? "").pathname.split("/");
      const last = segments[segments.length - 1];
      expect(last).toBe(encodeURIComponent(hostiles[i] ?? ""));
      expect(last).not.toBe("..");
      expect(last).not.toBe(".");
    }
  });

  test("backslash traversal and control characters are rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(client.listLoadBalancers({ resourceGroupName: "..\\..\\admin" })).rejects.toThrow(
      SecurityError
    );
    await expect(client.listLoadBalancers({ resourceGroupName: "rg\u0000evil" })).rejects.toThrow(
      SecurityError
    );
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: prototype pollution", () => {
  test("polluting keys in a request body are rejected before any fetch", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const hostile = JSON.parse('{"__proto__":{"polluted":"yes"}}') as LoadBalancer;
    await expect(
      client.createOrUpdateLoadBalancer({ ...LB_OPTIONS, body: hostile })
    ).rejects.toThrow("Prototype pollution vector rejected");
    const constructorPayload = JSON.parse(
      '{"constructor":{"prototype":{"polluted":"yes"}}}'
    ) as LoadBalancer;
    await expect(
      client.createOrUpdateLoadBalancer({ ...LB_OPTIONS, body: constructorPayload })
    ).rejects.toThrow(SecurityError);
    expect(calls).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("polluting query keys are rejected", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    const query = JSON.parse('{"__proto__":"x"}') as Record<string, string>;
    expect(() =>
      client.buildUrl("/subscriptions/subid/providers/Microsoft.Network/loadBalancers", query)
    ).toThrow(SecurityError);
  });

  test("polluting keys in a response never reach Object.prototype", async () => {
    const { fetch } = mockFetch(
      () => new Response('{"__proto__":{"polluted":"yes"},"value":[]}', { status: 200 })
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    const result = await client.listAllLoadBalancers();
    expect(result).toEqual({ value: [] });
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe("redteam: header injection", () => {
  test("CRLF in a custom header name is rejected", async () => {
    const { fetch, calls } = mockFetch(() => json({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: "subid",
      headers: { "X-Trace\r\nInjected": "1" },
    });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("Invalid header name");
    expect(calls).toHaveLength(0);
  });

  test("CRLF smuggled through an OAuth refresh is rejected", async () => {
    const auth: TokenSource = {
      getToken: () => "stale-token-value",
      refresh: async () => "fresh-token-value\r\nX-Evil: 1",
    };
    const { fetch } = mockFetch(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", auth });
    await expect(client.listAllLoadBalancers()).rejects.toThrow("Invalid CRLF sequence");
  });
});

describe("redteam: ReDoS and oversized payloads", () => {
  test("a multi-hundred-kilobyte identifier is rejected in linear time", async () => {
    const { fetch } = mockFetch(() => json({ value: [] }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const started = performance.now();
    const result = await server.callTool("load_balancer_probes_get", {
      resourceGroupName: "a".repeat(200_000),
      loadBalancerName: "lb",
      probeName: "probe1",
    });
    const elapsed = performance.now() - started;
    expect(result.isError).toBe(true);
    expect(elapsed).toBeLessThan(1_000);
  });

  test("oversized arrays are rejected by the MCP schema", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }));
    const server = createMcpServer(new OrchidClient({ fetch, subscriptionId: "subid" }));
    const probes = Array.from({ length: 300 }, (_value, index) => ({ name: `probe-${index}` }));
    const result = await server.callTool("load_balancers_create_or_update", {
      ...LB_OPTIONS,
      body: { properties: { probes } },
    });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("deeply nested request bodies are rejected by the client", async () => {
    const { fetch, calls } = mockFetch(() => json({ name: "lb" }));
    const client = new OrchidClient({ fetch, subscriptionId: "subid" });
    await expect(
      client.createOrUpdateLoadBalancer({
        ...LB_OPTIONS,
        body: nest(200) as unknown as LoadBalancer,
      })
    ).rejects.toThrow("nesting is too deep");
    expect(calls).toHaveLength(0);
  });
});

describe("redteam: token leakage and refresh races", () => {
  test("refresh errors redact the stale bearer token", async () => {
    const token = "stale-token-value";
    const auth: TokenSource = {
      getToken: () => token,
      refresh: async (stale) => {
        throw new Error(`refresh rejected for ${stale}`);
      },
    };
    const { fetch } = mockFetch(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", auth });
    const error = await client.listAllLoadBalancers().catch((err: unknown) => err);
    expect(error instanceof SecurityError).toBe(true);
    if (error instanceof SecurityError) {
      expect(error.message).toContain("[REDACTED]");
      expect(error.message).not.toContain(token);
    }
  });

  test("a refresh that echoes the stale token is rejected exactly once", async () => {
    let refreshes = 0;
    const auth: TokenSource = {
      getToken: () => "stale-token-value",
      refresh: async () => {
        refreshes += 1;
        return "stale-token-value";
      },
    };
    const { fetch } = mockFetch(() => json({ message: "expired" }, 401));
    const client = new OrchidClient({ fetch, subscriptionId: "subid", auth });
    const results = await Promise.all([
      client.listAllLoadBalancers().catch((err: unknown) => err),
      client.listAllLoadBalancers().catch((err: unknown) => err),
      client.listAllLoadBalancers().catch((err: unknown) => err),
    ]);
    expect(refreshes).toBe(1);
    for (const result of results) {
      expect(result instanceof SecurityError).toBe(true);
    }
  });

  test("the refresh lock is released after a failure so the next call can recover", async () => {
    let token = "stale-token-value";
    let refreshes = 0;
    const auth: TokenSource = {
      getToken: () => token,
      refresh: async () => {
        refreshes += 1;
        if (refreshes > 1) {
          token = "fresh-token-value";
        }
        return token;
      },
    };
    const { fetch } = mockFetch((call) =>
      call.headers.get("Authorization") === "Bearer fresh-token-value"
        ? json({ value: [] })
        : json({ message: "expired" }, 401)
    );
    const client = new OrchidClient({ fetch, subscriptionId: "subid", auth });
    await expect(client.listAllLoadBalancers()).rejects.toThrow(SecurityError);
    expect(await client.listAllLoadBalancers()).toEqual({ value: [] });
    expect(refreshes).toBe(2);
  });
});
