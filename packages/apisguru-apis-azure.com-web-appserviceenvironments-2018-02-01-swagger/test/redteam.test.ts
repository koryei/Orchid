import { describe, expect, test } from "bun:test";
import {
  MAX_INPUT_DEPTH,
  MCP_TOOLS,
  OrchidClient,
  SDK_ENDPOINTS,
  UnsafeInputError,
  createMcpServer,
  inspectToolInput,
  parseJsonSafely,
  redactSecret,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  type FetchLike,
} from "../src/index";

const SUB = "sub-123";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
}

function mockFetch(responder: (call: Recorded, index: number) => Response | Promise<Response>): {
  fetch: FetchLike;
  calls: Recorded[];
} {
  const calls: Recorded[] = [];
  const fetchFn: FetchLike = async (input, init) => {
    const url = input instanceof URL ? input : new URL(typeof input === "string" ? input : input.url);
    const recorded: Recorded = { url, method: init?.method ?? "GET", headers: new Headers(init?.headers) };
    calls.push(recorded);
    return responder(recorded, calls.length - 1);
  };
  return { fetch: fetchFn, calls };
}

function jsonResponse(payload: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

function deepnest(depth: number): unknown {
  let node: unknown = "leaf";
  for (let i = 0; i < depth; i += 1) {
    node = { nested: node };
  }
  return node;
}

function gate<T>(): { readonly promise: Promise<T>; readonly resolve: (value: T) => void } {
  let resolveFn: (value: T) => void = () => undefined;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

describe("redteam: SSRF and origin override", () => {
  test("rejects a protocol-relative base URL that would silently switch hosts", () => {
    const client = new OrchidClient({ subscriptionId: SUB, baseUrl: "//evil.example.com" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow();
  });

  test("rejects a base URL embedding credentials", () => {
    const client = new OrchidClient({ subscriptionId: SUB, baseUrl: "https://user:pass@management.azure.com" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow("must not embed credentials");
  });

  test("rejects a base URL carrying a query or fragment", () => {
    const client = new OrchidClient({ subscriptionId: SUB, baseUrl: "https://management.azure.com/?next=evil" });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x")).toThrow();
  });

  test("rejects an absolute URL smuggled through a path template", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("https://evil.example.com/steal")).toThrow(UnsafeInputError);
    expect(() => client.buildUrl("//evil.example.com/steal")).toThrow(UnsafeInputError);
  });

  test("keeps every built URL on the configured origin", () => {
    const client = new OrchidClient({ subscriptionId: SUB, baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}", {
      resourceGroupName: "rg-1",
    });
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("rejects a javascript: base URL before any request is sent", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, baseUrl: "javascript:alert(1)" });
    await expect(client.listEnvironments()).rejects.toThrow("Unsupported protocol");
    expect(calls.length).toBe(0);
  });
});

describe("redteam: path traversal in path parameters", () => {
  test("rejects raw, encoded, double-encoded and backslash traversal", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const hostile = ["../etc/passwd", "..%2f..%2fetc", "%2e%2e%2f", "%252e%252e%252f", "..\\..\\windows", "a/b"];
    for (const payload of hostile) {
      expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x/{name}", { name: payload })).toThrow(
        UnsafeInputError
      );
    }
  });

  test("rejects NUL bytes and CRLF sequences in path parameters", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x/{name}", { name: "a\u0000b" })).toThrow(
      UnsafeInputError
    );
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x/{name}", { name: "a\r\nX-Evil: 1" })).toThrow(
      UnsafeInputError
    );
  });

  test("rejects traversal arriving through a real SDK method", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB });
    await expect(
      client.getWorkerPool({ resourceGroupName: "rg-1", name: "..", workerPoolName: "wp-1" })
    ).rejects.toThrow(UnsafeInputError);
    expect(calls.length).toBe(0);
  });

  test("percent-encodes benign but unusual names instead of splitting the path", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x/{name}", { name: "a b&c=d" });
    expect(url.pathname.endsWith("/a%20b%26c%3Dd")).toBe(true);
  });

  test("leaves no traversal segment in any resolved endpoint", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    for (const endpoint of SDK_ENDPOINTS) {
      const url = client.buildUrl(endpoint.path, {
        resourceGroupName: "rg-1",
        name: "ase-1",
        workerPoolName: "wp-1",
        instance: "i-1",
        diagnosticsName: "d-1",
      });
      expect(url.pathname.includes("..")).toBe(false);
      expect(url.pathname.includes("\\")).toBe(false);
    }
  });
});

describe("redteam: prototype pollution", () => {
  test("drops __proto__ from hostile JSON payloads", () => {
    const parsed = parseJsonSafely('{"__proto__": {"polluted": true}, "keep": 1}');
    expect(parsed.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    if (parsed.ok) {
      expect(Object.keys(parsed.value as Record<string, unknown>)).toEqual(["keep"]);
    }
  });

  test("drops constructor.prototype chains from hostile JSON payloads", () => {
    const parsed = parseJsonSafely('{"constructor": {"prototype": {"polluted": true}}}');
    expect(parsed.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("reports malformed JSON without throwing", () => {
    expect(parseJsonSafely("{not-json")).toEqual({ ok: false });
  });

  test("MCP rejects __proto__ keys before Zod runs", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const hostile = JSON.parse('{"subscriptionId":"sub-123","__proto__":{"polluted":true}}');
    const result = await server.callTool("app_service_environments_list", hostile);
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Forbidden input key");
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  test("inspectToolInput rejects constructor and prototype keys at any depth", () => {
    expect(() => inspectToolInput({ a: { constructor: { prototype: { x: 1 } } } })).toThrow(UnsafeInputError);
    expect(() => inspectToolInput([{ ok: 1 }, { prototype: 2 }])).toThrow(UnsafeInputError);
    expect(() => inspectToolInput({ safe: { nested: [1, 2, 3] } })).not.toThrow();
  });

  test("polluted Object.prototype does not leak into resolved SDK URLs", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const hostileQuery = JSON.parse('{"__proto__": {"api-version": "evil"}}');
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", {}, hostileQuery);
    expect(url.searchParams.get("api-version")).toBeNull();
  });
});

describe("redteam: CRLF and header injection", () => {
  test("rejects CRLF in custom header values", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Trace": "a\r\nX-Evil: 1" } });
    await expect(client.listEnvironments()).rejects.toThrow("Invalid CRLF sequence");
    expect(calls.length).toBe(0);
  });

  test("rejects control characters in header values", () => {
    expect(() => sanitizeHeaderValue("a\u0000b")).toThrow("control character");
    expect(() => sanitizeHeaderValue("ok-value")).not.toThrow();
  });

  test("rejects header names that are not RFC 7230 tokens", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, headers: { "X-Evil: injected": "1" } });
    await expect(client.listEnvironments()).rejects.toThrow("Invalid header name");
    expect(calls.length).toBe(0);
    expect(() => sanitizeHeaderName("X-Good_Name")).not.toThrow();
  });

  test("rejects a CRLF-bearing bearer token before it reaches the Authorization header", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "tok\r\nX-Evil: 1" });
    await expect(client.listEnvironments()).rejects.toThrow("Invalid access token format");
    expect(calls.length).toBe(0);
  });

  test("rejects CRLF in query parameter values", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    expect(() => client.buildUrl("/subscriptions/{subscriptionId}/x", {}, { $filter: "a\r\nX-Evil: 1" })).toThrow(
      "Invalid CRLF sequence"
    );
  });
});

describe("redteam: ReDoS, oversized payloads and deep nesting", () => {
  test("rejects nesting deeper than MAX_INPUT_DEPTH", () => {
    expect(() => inspectToolInput(deepnest(MAX_INPUT_DEPTH + 5))).toThrow("nesting depth exceeded");
    expect(() => inspectToolInput(deepnest(3))).not.toThrow();
  });

  test("rejects oversized string inputs", () => {
    expect(() => inspectToolInput({ filter: "x".repeat(20_000) })).toThrow("string length exceeded");
  });

  test("rejects oversized aggregate payloads", () => {
    const wide = Array.from({ length: 5_000 }, () => "y".repeat(200));
    expect(() => inspectToolInput({ items: wide })).toThrow("Input size exceeded");
  });

  test("MCP survives a deep-nesting DoS attempt without stack overflow", async () => {
    const server = createMcpServer(new OrchidClient({ subscriptionId: SUB }));
    const result = await server.callTool("app_service_environments_get", deepnest(200));
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("nesting depth exceeded");
  });

  test("long but benign filter strings are handled in linear time", () => {
    const client = new OrchidClient({ subscriptionId: SUB });
    const adversarial = `${"a ".repeat(2_000)}!`;
    const started = Date.now();
    const url = client.buildUrl("/subscriptions/{subscriptionId}/x", {}, { $filter: adversarial });
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(url.searchParams.get("$filter")).toBe(adversarial);
  });

  test("every MCP tool schema rejects unknown keys and bounds long strings", () => {
    for (const tool of MCP_TOOLS) {
      expect(tool.inputSchema.safeParse({ unexpected: true }).success).toBe(false);
      const oversized = tool.inputSchema.safeParse({
        subscriptionId: SUB,
        resourceGroupName: "rg-1",
        name: "n".repeat(500),
        filter: "f".repeat(50_000),
      });
      expect(oversized.success).toBe(false);
    }
  });
});

describe("redteam: token leakage and OAuth refresh races", () => {
  test("redacts bearer credentials from free-form text", () => {
    expect(redactSecret("failed with Bearer eyJhbGciOi.payload.sig", undefined)).toBe("failed with Bearer [redacted]");
    expect(redactSecret("token=secret-value", "secret-value")).toBe("token=[redacted]");
  });

  test("redacts the live token from transport errors", async () => {
    const fetch: FetchLike = async () => {
      throw new Error("upstream rejected Bearer tok-leaky-123");
    };
    const client = new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "tok-leaky-123", maxRetries: 0 });
    await expect(client.listEnvironments()).rejects.toThrow("Bearer [redacted]");
    try {
      await client.listEnvironments();
    } catch (error) {
      expect((error as Error).message.includes("tok-leaky-123")).toBe(false);
    }
  });

  test("MCP error results never echo the bearer token", async () => {
    const fetch: FetchLike = async () => {
      throw new Error("boom Bearer tok-mcp-secret");
    };
    const server = createMcpServer(
      new OrchidClient({ fetch, subscriptionId: SUB, accessToken: "tok-mcp-secret", maxRetries: 0 })
    );
    const result = await server.callTool("app_service_environments_get", {
      subscriptionId: SUB,
      resourceGroupName: "rg-1",
      name: "ase-1",
    });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.includes("tok-mcp-secret")).toBe(false);
  });

  test("single-flights a concurrent refresh race under load", async () => {
    const pendingToken = gate<string>();
    let providerCalls = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      accessToken: () => {
        providerCalls += 1;
        return pendingToken.promise;
      },
    });
    const racing = Array.from({ length: 32 }, () => client.listEnvironments());
    pendingToken.resolve("tok-race");
    await Promise.all(racing);
    expect(providerCalls).toBe(1);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer tok-race");
    }
  });

  test("a rejected refresh settles every racer and the next call recovers", async () => {
    let providerCalls = 0;
    const { fetch, calls } = mockFetch(() => jsonResponse({ value: [] }));
    const client = new OrchidClient({
      fetch,
      subscriptionId: SUB,
      accessToken: async () => {
        providerCalls += 1;
        if (providerCalls === 1) {
          throw new Error("refresh failed");
        }
        return "tok-recovered";
      },
    });
    const racing = Array.from({ length: 8 }, () => client.listEnvironments().catch((error: unknown) => error));
    const results = await Promise.all(racing);
    for (const result of results) {
      expect(result instanceof Error ? result.message : "unexpected success").toBe("refresh failed");
    }
    expect(providerCalls).toBe(1);
    expect(calls.length).toBe(0);
    await expect(client.listEnvironments()).resolves.toEqual({ value: [] });
    expect(providerCalls).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer tok-recovered");
  });
});
